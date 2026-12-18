import type { HistoryEntry, HistoryType, State } from '#lib/types.js';

export const WORKSPACE_DB_NAME = 'kappa-workspace-v1';
export const WORKSPACE_DB_VERSION = 1;

export const WORKSPACE_STORES = {
  diagrams: 'diagrams',
  folders: 'folders',
  history: 'history'
} as const;

export const KAPPA_WORKSPACE_FORMAT = 'kappa-workspace';
export const KAPPA_WORKSPACE_SCHEMA_VERSION = 1;

export interface WorkspaceDiagram {
  id: string;
  title: string;
  folder: string | null;
  tags: string[];
  code: string;
  mermaid: string;
  rough: boolean;
  grid: boolean;
  pan?: { x: number; y: number };
  zoom?: number;
  diagramType?: string;
  fileName?: string;
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface KappaWorkspaceBackup {
  app: 'kappa';
  diagrams: WorkspaceDiagram[];
  exportedAt: number;
  folders: WorkspaceFolder[];
  format: typeof KAPPA_WORKSPACE_FORMAT;
  history: HistoryEntry[];
  schemaVersion: number;
}

export interface WorkspaceValidationResult {
  data?: KappaWorkspaceBackup;
  errors: string[];
  valid: boolean;
}

export interface WorkspaceImportResult {
  diagrams: number;
  folders: number;
  history: number;
}

export interface WorkspaceDbOptions {
  dbName?: string;
  indexedDB?: IDBFactory | null;
}

type DbMode = 'indexeddb' | 'memory';

const VALID_HISTORY_TYPES = new Set<HistoryType>(['auto', 'manual', 'loader']);
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Strips Svelte 5 `$state` proxies and ensures values are structured-clone-safe
 * before writing into IndexedDB or returning from the in-memory fallback.
 */
const clonePlain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const hasDangerousKey = (obj: Record<string, unknown>): boolean =>
  Object.keys(obj).some((key) => DANGEROUS_KEYS.has(key));

const validatePan = (pan: unknown): { x: number; y: number } | undefined => {
  if (pan === undefined) {
    return undefined;
  }
  if (!isPlainObject(pan) || !isFiniteNumber(pan.x) || !isFiniteNumber(pan.y)) {
    throw new TypeError('pan must be an object with finite numeric x and y');
  }
  return { x: pan.x, y: pan.y };
};

const validateStateObject = (raw: unknown, path: string): State => {
  if (!isPlainObject(raw) || hasDangerousKey(raw)) {
    throw new TypeError(`${path} must be a valid state object`);
  }
  if (typeof raw.code !== 'string') {
    throw new TypeError(`${path}.code must be a string`);
  }
  if (typeof raw.mermaid !== 'string') {
    throw new TypeError(`${path}.mermaid must be a string`);
  }
  if (typeof raw.rough !== 'boolean') {
    throw new TypeError(`${path}.rough must be a boolean`);
  }
  if (raw.grid !== undefined && typeof raw.grid !== 'boolean') {
    throw new TypeError(`${path}.grid must be a boolean when provided`);
  }
  if (raw.panZoom !== undefined && typeof raw.panZoom !== 'boolean') {
    throw new TypeError(`${path}.panZoom must be a boolean when provided`);
  }
  if (raw.zoom !== undefined && !isFiniteNumber(raw.zoom)) {
    throw new TypeError(`${path}.zoom must be a finite number when provided`);
  }
  const pan = validatePan(raw.pan);

  const sanitized: State = {
    code: raw.code,
    mermaid: raw.mermaid,
    rough: raw.rough
  };
  if (raw.grid !== undefined) sanitized.grid = raw.grid;
  if (raw.panZoom !== undefined) sanitized.panZoom = raw.panZoom;
  if (raw.editorMode === 'code' || raw.editorMode === 'config') {
    sanitized.editorMode = raw.editorMode;
  }
  if (pan !== undefined) sanitized.pan = pan;
  if (raw.zoom !== undefined) sanitized.zoom = raw.zoom;
  return sanitized;
};

const validateDiagram = (raw: unknown, index: number): WorkspaceDiagram => {
  const path = `diagrams[${index}]`;
  if (!isPlainObject(raw) || hasDangerousKey(raw)) {
    throw new TypeError(`${path} must be an object`);
  }
  if (typeof raw.id !== 'string' || raw.id.trim().length === 0) {
    throw new TypeError(`${path}.id must be a non-empty string`);
  }
  if (typeof raw.title !== 'string') {
    throw new TypeError(`${path}.title must be a string`);
  }
  if (raw.folder !== undefined && raw.folder !== null && typeof raw.folder !== 'string') {
    throw new TypeError(`${path}.folder must be a string or null`);
  }
  if (!Array.isArray(raw.tags) || raw.tags.some((tag) => typeof tag !== 'string')) {
    throw new TypeError(`${path}.tags must be an array of strings`);
  }
  if (typeof raw.code !== 'string') {
    throw new TypeError(`${path}.code must be a string`);
  }
  if (typeof raw.mermaid !== 'string') {
    throw new TypeError(`${path}.mermaid must be a string`);
  }
  if (typeof raw.rough !== 'boolean') {
    throw new TypeError(`${path}.rough must be a boolean`);
  }
  if (typeof raw.grid !== 'boolean') {
    throw new TypeError(`${path}.grid must be a boolean`);
  }
  if (raw.zoom !== undefined && !isFiniteNumber(raw.zoom)) {
    throw new TypeError(`${path}.zoom must be a finite number`);
  }
  if (raw.diagramType !== undefined && typeof raw.diagramType !== 'string') {
    throw new TypeError(`${path}.diagramType must be a string`);
  }
  if (raw.fileName !== undefined && typeof raw.fileName !== 'string') {
    throw new TypeError(`${path}.fileName must be a string`);
  }
  if (!isFiniteNumber(raw.createdAt)) {
    throw new TypeError(`${path}.createdAt must be a finite number`);
  }
  if (!isFiniteNumber(raw.updatedAt)) {
    throw new TypeError(`${path}.updatedAt must be a finite number`);
  }

  const pan = validatePan(raw.pan);
  const diagram: WorkspaceDiagram = {
    code: raw.code,
    createdAt: raw.createdAt,
    folder: typeof raw.folder === 'string' && raw.folder.length > 0 ? raw.folder : null,
    grid: raw.grid,
    id: raw.id,
    mermaid: raw.mermaid,
    rough: raw.rough,
    tags: [...raw.tags],
    title: raw.title,
    updatedAt: raw.updatedAt
  };
  if (pan !== undefined) diagram.pan = pan;
  if (raw.zoom !== undefined) diagram.zoom = raw.zoom;
  if (raw.diagramType !== undefined) diagram.diagramType = raw.diagramType;
  if (raw.fileName !== undefined) diagram.fileName = raw.fileName;
  return diagram;
};

const validateFolder = (raw: unknown, index: number): WorkspaceFolder => {
  const path = `folders[${index}]`;
  if (!isPlainObject(raw) || hasDangerousKey(raw)) {
    throw new TypeError(`${path} must be an object`);
  }
  if (typeof raw.id !== 'string' || raw.id.trim().length === 0) {
    throw new TypeError(`${path}.id must be a non-empty string`);
  }
  if (typeof raw.name !== 'string' || raw.name.trim().length === 0) {
    throw new TypeError(`${path}.name must be a non-empty string`);
  }
  if (!isFiniteNumber(raw.createdAt)) {
    throw new TypeError(`${path}.createdAt must be a finite number`);
  }
  return {
    createdAt: raw.createdAt,
    id: raw.id,
    name: raw.name
  };
};

const validateHistoryEntry = (raw: unknown, index: number): HistoryEntry => {
  const path = `history[${index}]`;
  if (!isPlainObject(raw) || hasDangerousKey(raw)) {
    throw new TypeError(`${path} must be an object`);
  }
  if (typeof raw.id !== 'string' || raw.id.trim().length === 0) {
    throw new TypeError(`${path}.id must be a non-empty string`);
  }
  if (typeof raw.type !== 'string' || !VALID_HISTORY_TYPES.has(raw.type as HistoryType)) {
    throw new TypeError(`${path}.type must be 'auto', 'manual', or 'loader'`);
  }
  if (raw.name !== undefined && typeof raw.name !== 'string') {
    throw new TypeError(`${path}.name must be a string`);
  }
  if (raw.type === 'loader' && (typeof raw.name !== 'string' || raw.name.length === 0)) {
    throw new TypeError(`${path}.name is required for loader history entries`);
  }
  if (!isFiniteNumber(raw.time)) {
    throw new TypeError(`${path}.time must be a finite number`);
  }
  if (raw.url !== undefined && typeof raw.url !== 'string') {
    throw new TypeError(`${path}.url must be a string`);
  }
  const state = validateStateObject(raw.state, `${path}.state`);
  const entry: HistoryEntry = {
    id: raw.id,
    state,
    time: raw.time,
    type: raw.type as HistoryType
  };
  if (raw.name !== undefined) entry.name = raw.name;
  if (raw.url !== undefined) entry.url = raw.url;
  return entry;
};

/**
 * Validates a `.kappa.json` workspace export payload without throwing.
 */
export const validateWorkspaceBackup = (raw: unknown): WorkspaceValidationResult => {
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch (error) {
      return {
        errors: [`Invalid JSON: ${(error as Error).message}`],
        valid: false
      };
    }
  }

  if (!isPlainObject(parsed) || hasDangerousKey(parsed)) {
    return { errors: ['Workspace backup must be a JSON object'], valid: false };
  }

  const errors: string[] = [];
  if (parsed.format !== KAPPA_WORKSPACE_FORMAT) {
    errors.push(`Unsupported workspace format: expected "${KAPPA_WORKSPACE_FORMAT}"`);
  }
  if (
    !isFiniteNumber(parsed.schemaVersion) ||
    !Number.isInteger(parsed.schemaVersion) ||
    parsed.schemaVersion < 1 ||
    parsed.schemaVersion > KAPPA_WORKSPACE_SCHEMA_VERSION
  ) {
    errors.push(`Unsupported schemaVersion: expected integer 1..${KAPPA_WORKSPACE_SCHEMA_VERSION}`);
  }
  if (!Array.isArray(parsed.diagrams)) {
    errors.push('diagrams must be an array');
  }
  if (!Array.isArray(parsed.folders)) {
    errors.push('folders must be an array');
  }
  if (!Array.isArray(parsed.history)) {
    errors.push('history must be an array');
  }

  if (errors.length > 0) {
    return { errors, valid: false };
  }

  const diagrams: WorkspaceDiagram[] = [];
  const folders: WorkspaceFolder[] = [];
  const history: HistoryEntry[] = [];

  for (const [index, item] of (parsed.diagrams as unknown[]).entries()) {
    try {
      diagrams.push(validateDiagram(item, index));
    } catch (error) {
      errors.push((error as Error).message);
    }
  }
  for (const [index, item] of (parsed.folders as unknown[]).entries()) {
    try {
      folders.push(validateFolder(item, index));
    } catch (error) {
      errors.push((error as Error).message);
    }
  }
  for (const [index, item] of (parsed.history as unknown[]).entries()) {
    try {
      history.push(validateHistoryEntry(item, index));
    } catch (error) {
      errors.push((error as Error).message);
    }
  }

  if (errors.length > 0) {
    return { errors, valid: false };
  }

  return {
    data: {
      app: 'kappa',
      diagrams,
      exportedAt: isFiniteNumber(parsed.exportedAt) ? parsed.exportedAt : Date.now(),
      folders,
      format: KAPPA_WORKSPACE_FORMAT,
      history,
      schemaVersion: parsed.schemaVersion as number
    },
    errors: [],
    valid: true
  };
};

/**
 * Parses and validates a `.kappa.json` workspace payload, throwing on schema errors.
 */
export const parseWorkspaceBackup = (input: string | unknown): KappaWorkspaceBackup => {
  const result = validateWorkspaceBackup(input);
  if (!result.valid || !result.data) {
    throw new Error(`Invalid Kappa workspace file: ${result.errors.join('; ')}`);
  }
  return result.data;
};

const requestToPromise = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });

const transactionToPromise = (tx: IDBTransaction): Promise<void> =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
  });

/**
 * Zero-dependency Promise wrapper around IndexedDB (`kappa-workspace-v1`) with
 * automatic in-memory fallback when `indexedDB` is unavailable or blocked.
 */
export class WorkspaceDatabase {
  private readonly dbName: string;
  private readonly customIdb: IDBFactory | null | undefined;
  private db: IDBDatabase | null = null;
  private initPromise: Promise<void> | null = null;
  private currentMode: DbMode = 'memory';

  private memDiagrams = new Map<string, WorkspaceDiagram>();
  private memFolders = new Map<string, WorkspaceFolder>();
  private memHistory = new Map<string, HistoryEntry>();

  constructor(options: WorkspaceDbOptions = {}) {
    this.dbName = options.dbName ?? WORKSPACE_DB_NAME;
    this.customIdb = options.indexedDB;
  }

  get mode(): DbMode {
    return this.currentMode;
  }

  isUsingIndexedDB(): boolean {
    return this.currentMode === 'indexeddb';
  }

  private resolveIdbFactory(): IDBFactory | null {
    if (this.customIdb !== undefined) {
      return this.customIdb;
    }
    if (typeof globalThis !== 'undefined' && 'indexedDB' in globalThis && globalThis.indexedDB) {
      return globalThis.indexedDB;
    }
    return null;
  }

  async init(): Promise<void> {
    if (this.db) {
      return;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this.openDatabase();
    try {
      await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  private async openDatabase(): Promise<void> {
    const idb = this.resolveIdbFactory();
    if (!idb) {
      this.currentMode = 'memory';
      return;
    }

    try {
      const opened = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = idb.open(this.dbName, WORKSPACE_DB_VERSION);
        request.onupgradeneeded = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains(WORKSPACE_STORES.diagrams)) {
            const diagramsStore = database.createObjectStore(WORKSPACE_STORES.diagrams, {
              keyPath: 'id'
            });
            diagramsStore.createIndex('updatedAt', 'updatedAt', { unique: false });
            diagramsStore.createIndex('folder', 'folder', { unique: false });
            diagramsStore.createIndex('diagramType', 'diagramType', { unique: false });
          }
          if (!database.objectStoreNames.contains(WORKSPACE_STORES.folders)) {
            const foldersStore = database.createObjectStore(WORKSPACE_STORES.folders, {
              keyPath: 'id'
            });
            foldersStore.createIndex('name', 'name', { unique: false });
          }
          if (!database.objectStoreNames.contains(WORKSPACE_STORES.history)) {
            const historyStore = database.createObjectStore(WORKSPACE_STORES.history, {
              keyPath: 'id'
            });
            historyStore.createIndex('time', 'time', { unique: false });
            historyStore.createIndex('type', 'type', { unique: false });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
        request.onblocked = () => reject(new Error('IndexedDB open request blocked'));
      });

      opened.onversionchange = () => {
        opened.close();
        this.db = null;
      };
      this.db = opened;
      this.currentMode = 'indexeddb';
    } catch {
      // Fall back to in-memory storage if IndexedDB fails (e.g. private browsing restrictions).
      this.db = null;
      this.currentMode = 'memory';
    }
  }

  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
    this.currentMode = 'memory';
  }

  resetMemory(): void {
    this.memDiagrams.clear();
    this.memFolders.clear();
    this.memHistory.clear();
  }

  private async ensureDb(): Promise<IDBDatabase | null> {
    await this.init();
    return this.db;
  }

  private async getAllFromStore<T>(storeName: string, memMap: Map<string, T>): Promise<T[]> {
    const db = await this.ensureDb();
    if (!db) {
      return [...memMap.values()].map((item) => clonePlain(item));
    }
    const tx = db.transaction(storeName, 'readonly');
    const txDone = transactionToPromise(tx);
    const store = tx.objectStore(storeName);
    const [items] = await Promise.all([
      requestToPromise(store.getAll() as IDBRequest<T[]>),
      txDone
    ]);
    return items.map((item) => clonePlain(item));
  }

  private async getOneFromStore<T>(
    storeName: string,
    key: string,
    memMap: Map<string, T>
  ): Promise<T | undefined> {
    const db = await this.ensureDb();
    if (!db) {
      const value = memMap.get(key);
      return value === undefined ? undefined : clonePlain(value);
    }
    const tx = db.transaction(storeName, 'readonly');
    const txDone = transactionToPromise(tx);
    const store = tx.objectStore(storeName);
    const [value] = await Promise.all([
      requestToPromise(store.get(key) as IDBRequest<T | undefined>),
      txDone
    ]);
    return value === undefined ? undefined : clonePlain(value);
  }

  private async putOneInStore<T extends { id: string }>(
    storeName: string,
    item: T,
    memMap: Map<string, T>
  ): Promise<T> {
    const plain = clonePlain(item);
    const db = await this.ensureDb();
    if (!db) {
      memMap.set(plain.id, plain);
      return clonePlain(plain);
    }
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(plain);
    await transactionToPromise(tx);
    return clonePlain(plain);
  }

  private async putManyInStore<T extends { id: string }>(
    storeName: string,
    items: T[],
    memMap: Map<string, T>
  ): Promise<void> {
    if (items.length === 0) {
      return;
    }
    const plainItems = items.map((item) => clonePlain(item));
    const db = await this.ensureDb();
    if (!db) {
      for (const item of plainItems) {
        memMap.set(item.id, item);
      }
      return;
    }
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const item of plainItems) {
      store.put(item);
    }
    await transactionToPromise(tx);
  }

  private async deleteFromStore<T>(
    storeName: string,
    key: string,
    memMap: Map<string, T>
  ): Promise<void> {
    const db = await this.ensureDb();
    if (!db) {
      memMap.delete(key);
      return;
    }
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    await transactionToPromise(tx);
  }

  private async clearStore<T>(storeName: string, memMap: Map<string, T>): Promise<void> {
    const db = await this.ensureDb();
    if (!db) {
      memMap.clear();
      return;
    }
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    await transactionToPromise(tx);
  }

  async listDiagrams(): Promise<WorkspaceDiagram[]> {
    const items = await this.getAllFromStore(WORKSPACE_STORES.diagrams, this.memDiagrams);
    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  getDiagram(id: string): Promise<WorkspaceDiagram | undefined> {
    return this.getOneFromStore(WORKSPACE_STORES.diagrams, id, this.memDiagrams);
  }

  putDiagram(diagram: WorkspaceDiagram): Promise<WorkspaceDiagram> {
    return this.putOneInStore(WORKSPACE_STORES.diagrams, diagram, this.memDiagrams);
  }

  putDiagrams(diagrams: WorkspaceDiagram[]): Promise<void> {
    return this.putManyInStore(WORKSPACE_STORES.diagrams, diagrams, this.memDiagrams);
  }

  deleteDiagram(id: string): Promise<void> {
    return this.deleteFromStore(WORKSPACE_STORES.diagrams, id, this.memDiagrams);
  }

  clearDiagrams(): Promise<void> {
    return this.clearStore(WORKSPACE_STORES.diagrams, this.memDiagrams);
  }

  async listFolders(): Promise<WorkspaceFolder[]> {
    const items = await this.getAllFromStore(WORKSPACE_STORES.folders, this.memFolders);
    return items.sort((a, b) => a.createdAt - b.createdAt || a.name.localeCompare(b.name));
  }

  getFolder(id: string): Promise<WorkspaceFolder | undefined> {
    return this.getOneFromStore(WORKSPACE_STORES.folders, id, this.memFolders);
  }

  putFolder(folder: WorkspaceFolder): Promise<WorkspaceFolder> {
    return this.putOneInStore(WORKSPACE_STORES.folders, folder, this.memFolders);
  }

  putFolders(folders: WorkspaceFolder[]): Promise<void> {
    return this.putManyInStore(WORKSPACE_STORES.folders, folders, this.memFolders);
  }

  deleteFolder(id: string): Promise<void> {
    return this.deleteFromStore(WORKSPACE_STORES.folders, id, this.memFolders);
  }

  clearFolders(): Promise<void> {
    return this.clearStore(WORKSPACE_STORES.folders, this.memFolders);
  }

  async listHistory(type?: HistoryType): Promise<HistoryEntry[]> {
    const items = await this.getAllFromStore(WORKSPACE_STORES.history, this.memHistory);
    const filtered = type ? items.filter((entry) => entry.type === type) : items;
    return filtered.sort((a, b) => b.time - a.time);
  }

  getHistoryEntry(id: string): Promise<HistoryEntry | undefined> {
    return this.getOneFromStore(WORKSPACE_STORES.history, id, this.memHistory);
  }

  putHistoryEntry(entry: HistoryEntry): Promise<HistoryEntry> {
    return this.putOneInStore(WORKSPACE_STORES.history, entry, this.memHistory);
  }

  putHistoryEntries(entries: HistoryEntry[]): Promise<void> {
    return this.putManyInStore(WORKSPACE_STORES.history, entries, this.memHistory);
  }

  deleteHistoryEntry(id: string): Promise<void> {
    return this.deleteFromStore(WORKSPACE_STORES.history, id, this.memHistory);
  }

  async clearHistory(type?: HistoryType): Promise<void> {
    if (!type) {
      await this.clearStore(WORKSPACE_STORES.history, this.memHistory);
      return;
    }

    const db = await this.ensureDb();
    if (!db) {
      for (const [id, entry] of this.memHistory.entries()) {
        if (entry.type === type) {
          this.memHistory.delete(id);
        }
      }
      return;
    }

    const entries = await this.listHistory(type);
    if (entries.length === 0) {
      return;
    }
    const tx = db.transaction(WORKSPACE_STORES.history, 'readwrite');
    const store = tx.objectStore(WORKSPACE_STORES.history);
    for (const entry of entries) {
      store.delete(entry.id);
    }
    await transactionToPromise(tx);
  }

  async exportWorkspace(): Promise<KappaWorkspaceBackup> {
    const [diagrams, folders, history] = await Promise.all([
      this.listDiagrams(),
      this.listFolders(),
      this.listHistory()
    ]);

    return {
      app: 'kappa',
      diagrams,
      exportedAt: Date.now(),
      folders,
      format: KAPPA_WORKSPACE_FORMAT,
      history,
      schemaVersion: KAPPA_WORKSPACE_SCHEMA_VERSION
    };
  }

  async importWorkspace(
    raw: string | unknown,
    options: { mode?: 'merge' | 'replace' } = {}
  ): Promise<WorkspaceImportResult> {
    const backup = parseWorkspaceBackup(raw);
    const mode = options.mode ?? 'merge';

    if (mode === 'replace') {
      await Promise.all([this.clearDiagrams(), this.clearFolders(), this.clearHistory()]);
    }

    await Promise.all([
      this.putDiagrams(backup.diagrams),
      this.putFolders(backup.folders),
      this.putHistoryEntries(backup.history)
    ]);

    return {
      diagrams: backup.diagrams.length,
      folders: backup.folders.length,
      history: backup.history.length
    };
  }
}

export const createWorkspaceDb = (options?: WorkspaceDbOptions): WorkspaceDatabase =>
  new WorkspaceDatabase(options);

export const workspaceDb = new WorkspaceDatabase();
