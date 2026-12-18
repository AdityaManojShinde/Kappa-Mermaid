import { initHistorySync } from '#lib/components/History/historyState.svelte.js';
import { defaultState } from '#lib/constants.js';
import type { State } from '#lib/types.js';
import { readJSON, writeJSON } from '#lib/util/persist.svelte.js';
import { inputState, replaceInputState, validatedState } from '#lib/util/state.svelte.js';
import {
  workspaceDb,
  type KappaWorkspaceBackup,
  type WorkspaceDatabase,
  type WorkspaceDiagram,
  type WorkspaceFolder,
  type WorkspaceImportResult,
  type WorkspaceValidationResult
} from '#lib/util/workspaceDb.js';
import { v4 as uuidV4 } from 'uuid';

export type {
  KappaWorkspaceBackup,
  WorkspaceDiagram,
  WorkspaceFolder,
  WorkspaceImportResult,
  WorkspaceValidationResult
};

const ACTIVE_DIAGRAM_KEY = 'kappa-active-diagram-id';
const DEFAULT_SYNC_DEBOUNCE_MS = 400;

export interface CreateDiagramInput {
  activate?: boolean;
  code?: string;
  diagramType?: string;
  fileName?: string;
  folder?: string | null;
  grid?: boolean;
  mermaid?: string;
  pan?: { x: number; y: number };
  rough?: boolean;
  syncEditor?: boolean;
  tags?: string[];
  title?: string;
  zoom?: number;
}

let activeDb: WorkspaceDatabase = workspaceDb;

let diagrams = $state.raw<WorkspaceDiagram[]>([]);
let folders = $state.raw<WorkspaceFolder[]>([]);
let activeDiagramId = $state<string | null>(readJSON<string | null>(ACTIVE_DIAGRAM_KEY, null));
let searchQuery = $state('');
let folderFilter = $state<string>('all');
let typeFilter = $state<string>('all');
let isLoaded = $state(false);
let isSyncing = $state(false);

const setActiveDiagramIdInternal = (id: string | null): void => {
  activeDiagramId = id;
  try {
    writeJSON(ACTIVE_DIAGRAM_KEY, id);
  } catch {
    // Ignore localStorage failures in restricted environments.
  }
};

const activeDiagram = $derived.by(
  () => diagrams.find((diagram) => diagram.id === activeDiagramId) ?? null
);

const availableDiagramTypes = $derived.by(() => {
  const types: string[] = [];
  for (const diagram of diagrams) {
    const type = diagram.diagramType?.trim();
    if (type && !types.includes(type)) {
      types.push(type);
    }
  }
  return types.sort((a, b) => a.localeCompare(b));
});

const filteredDiagrams = $derived.by(() => {
  const folderNames = new Map(folders.map((folder) => [folder.id, folder.name.toLowerCase()]));
  const query = searchQuery.trim().toLowerCase();
  const normalizedType = typeFilter.trim().toLowerCase();

  return diagrams
    .filter((diagram) => {
      if (folderFilter === 'unfiled') {
        if (diagram.folder !== null) return false;
      } else if (folderFilter !== 'all' && diagram.folder !== folderFilter) {
        return false;
      }

      if (normalizedType !== 'all') {
        if ((diagram.diagramType ?? '').toLowerCase() !== normalizedType) {
          return false;
        }
      }

      if (query.length > 0) {
        const folderName = diagram.folder ? (folderNames.get(diagram.folder) ?? '') : '';
        const haystack = [
          diagram.title,
          diagram.code,
          diagram.diagramType ?? '',
          diagram.fileName ?? '',
          folderName,
          ...diagram.tags
        ]
          .join('\n')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }

      return true;
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
});

export const workspaceState = {
  get activeDiagram(): WorkspaceDiagram | null {
    return activeDiagram;
  },
  get activeDiagramId(): string | null {
    return activeDiagramId;
  },
  get availableDiagramTypes(): string[] {
    return availableDiagramTypes;
  },
  get diagrams(): WorkspaceDiagram[] {
    return diagrams;
  },
  get filteredDiagrams(): WorkspaceDiagram[] {
    return filteredDiagrams;
  },
  get folderFilter(): string {
    return folderFilter;
  },
  get folders(): WorkspaceFolder[] {
    return folders;
  },
  get isLoaded(): boolean {
    return isLoaded;
  },
  get isSyncing(): boolean {
    return isSyncing;
  },
  get searchQuery(): string {
    return searchQuery;
  },
  get typeFilter(): string {
    return typeFilter;
  }
};

export const setSearchQuery = (query: string): void => {
  searchQuery = query;
};

export const setFolderFilter = (filter: string | null | undefined): void => {
  folderFilter = filter && filter.trim().length > 0 ? filter : 'all';
};

export const setTypeFilter = (diagramType: string | null | undefined): void => {
  typeFilter = diagramType && diagramType.trim().length > 0 ? diagramType : 'all';
};

export const clearWorkspaceFilters = (): void => {
  searchQuery = '';
  folderFilter = 'all';
  typeFilter = 'all';
};

export const setWorkspaceDatabase = (db: WorkspaceDatabase): void => {
  activeDb = db;
};

export const diagramToState = (diagram: WorkspaceDiagram): State => ({
  code: diagram.code,
  grid: diagram.grid,
  mermaid: diagram.mermaid,
  panZoom: true,
  rough: diagram.rough,
  ...(diagram.pan !== undefined ? { pan: { ...diagram.pan } } : {}),
  ...(diagram.zoom !== undefined ? { zoom: diagram.zoom } : {})
});

const sortDiagramsDesc = (items: WorkspaceDiagram[]): WorkspaceDiagram[] =>
  [...items].sort((a, b) => b.updatedAt - a.updatedAt);

/** Migrates legacy `localStorage` history entries into IndexedDB cleanly. */
export const migrateLegacyHistory = (): Promise<void> => initHistorySync(activeDb);

/**
 * Initializes the IndexedDB workspace, migrates legacy `localStorage` history,
 * loads folders and diagrams, and seeds a starter diagram on first launch.
 */
export const initWorkspace = async (
  options: { migrateCurrentState?: boolean; syncHistory?: boolean } = {}
): Promise<void> => {
  await activeDb.init();
  if (options.syncHistory !== false) {
    await initHistorySync(activeDb);
  }

  const [loadedFolders, loadedDiagrams] = await Promise.all([
    activeDb.listFolders(),
    activeDb.listDiagrams()
  ]);

  folders = loadedFolders;
  diagrams = sortDiagramsDesc(loadedDiagrams);

  if (diagrams.length === 0 && options.migrateCurrentState !== false) {
    const snapshot = $state.snapshot(inputState);
    const now = Date.now();
    const starter: WorkspaceDiagram = {
      code: snapshot.code,
      createdAt: now,
      diagramType: validatedState.current.diagramType,
      folder: null,
      grid: snapshot.grid ?? true,
      id: uuidV4(),
      mermaid: snapshot.mermaid,
      pan: snapshot.pan ? { ...snapshot.pan } : undefined,
      rough: snapshot.rough,
      tags: [],
      title: 'Starter Diagram',
      updatedAt: now,
      zoom: snapshot.zoom
    };
    await activeDb.putDiagram(starter);
    diagrams = [starter];
    setActiveDiagramIdInternal(starter.id);
  } else if (!activeDiagramId || !diagrams.some((d) => d.id === activeDiagramId)) {
    setActiveDiagramIdInternal(diagrams[0]?.id ?? null);
  }

  isLoaded = true;
};

/** Selects a diagram as active and optionally loads it into the editor state. */
export const openDiagram = (
  id: string,
  options: { syncEditor?: boolean } = {}
): WorkspaceDiagram | null => {
  const target = diagrams.find((diagram) => diagram.id === id);
  if (!target) {
    return null;
  }
  setActiveDiagramIdInternal(target.id);
  if (options.syncEditor !== false) {
    replaceInputState(diagramToState(target));
  }
  return target;
};

export const createDiagram = async (input: CreateDiagramInput = {}): Promise<WorkspaceDiagram> => {
  const now = Date.now();
  const diagram: WorkspaceDiagram = {
    code: input.code ?? defaultState.code,
    createdAt: now,
    ...(input.diagramType !== undefined ? { diagramType: input.diagramType } : {}),
    ...(input.fileName !== undefined ? { fileName: input.fileName } : {}),
    folder: input.folder && input.folder.trim().length > 0 ? input.folder : null,
    grid: input.grid ?? defaultState.grid ?? true,
    id: uuidV4(),
    mermaid: input.mermaid ?? defaultState.mermaid,
    ...(input.pan !== undefined ? { pan: { ...input.pan } } : {}),
    rough: input.rough ?? defaultState.rough,
    tags: input.tags ? [...input.tags] : [],
    title: input.title?.trim() || 'Untitled Diagram',
    updatedAt: now,
    ...(input.zoom !== undefined ? { zoom: input.zoom } : {})
  };

  diagrams = sortDiagramsDesc([diagram, ...diagrams]);
  if (input.activate !== false) {
    setActiveDiagramIdInternal(diagram.id);
    if (input.syncEditor !== false) {
      replaceInputState(diagramToState(diagram));
    }
  }
  await activeDb.putDiagram(diagram);
  return diagram;
};

export const duplicateDiagram = async (
  id: string,
  options: { activate?: boolean; syncEditor?: boolean; title?: string } = {}
): Promise<WorkspaceDiagram | null> => {
  const source = diagrams.find((diagram) => diagram.id === id);
  if (!source) {
    return null;
  }
  return createDiagram({
    activate: options.activate,
    code: source.code,
    diagramType: source.diagramType,
    folder: source.folder,
    grid: source.grid,
    mermaid: source.mermaid,
    pan: source.pan,
    rough: source.rough,
    syncEditor: options.syncEditor,
    tags: [...source.tags],
    title: options.title?.trim() || `${source.title} (Copy)`,
    zoom: source.zoom
  });
};

export const renameDiagram = async (
  id: string,
  title: string
): Promise<WorkspaceDiagram | null> => {
  const trimmed = title.trim();
  if (!trimmed) {
    return null;
  }
  let updated: WorkspaceDiagram | null = null;
  const nextDiagrams = diagrams.map((diagram) => {
    if (diagram.id === id) {
      updated = { ...diagram, title: trimmed, updatedAt: Date.now() };
      return updated;
    }
    return diagram;
  });
  if (!updated) {
    return null;
  }
  diagrams = sortDiagramsDesc(nextDiagrams);
  await activeDb.putDiagram(updated);
  return updated;
};

export const moveToFolder = async (
  id: string,
  folderId: string | null
): Promise<WorkspaceDiagram | null> => {
  const normalizedFolder = folderId && folderId.trim().length > 0 ? folderId : null;
  let updated: WorkspaceDiagram | null = null;
  const nextDiagrams = diagrams.map((diagram) => {
    if (diagram.id === id) {
      updated = { ...diagram, folder: normalizedFolder, updatedAt: Date.now() };
      return updated;
    }
    return diagram;
  });
  if (!updated) {
    return null;
  }
  diagrams = sortDiagramsDesc(nextDiagrams);
  await activeDb.putDiagram(updated);
  return updated;
};

export const updateDiagramMeta = async (
  id: string,
  patch: Partial<Pick<WorkspaceDiagram, 'diagramType' | 'fileName' | 'folder' | 'tags' | 'title'>>
): Promise<WorkspaceDiagram | null> => {
  let updated: WorkspaceDiagram | null = null;
  const nextDiagrams = diagrams.map((diagram) => {
    if (diagram.id === id) {
      updated = {
        ...diagram,
        ...patch,
        ...(patch.tags !== undefined ? { tags: [...patch.tags] } : {}),
        updatedAt: Date.now()
      };
      return updated;
    }
    return diagram;
  });
  if (!updated) {
    return null;
  }
  diagrams = sortDiagramsDesc(nextDiagrams);
  await activeDb.putDiagram(updated);
  return updated;
};

export const deleteDiagram = async (
  id: string,
  options: { syncEditor?: boolean } = {}
): Promise<boolean> => {
  const exists = diagrams.some((diagram) => diagram.id === id);
  if (!exists) {
    return false;
  }
  if (pendingSync?.diagramId === id) {
    cancelScheduledDiagramSync();
  }

  diagrams = diagrams.filter((diagram) => diagram.id !== id);
  if (activeDiagramId === id) {
    const next = diagrams[0] ?? null;
    setActiveDiagramIdInternal(next?.id ?? null);
    if (next && options.syncEditor !== false) {
      replaceInputState(diagramToState(next));
    }
  }
  await activeDb.deleteDiagram(id);
  return true;
};

export const createFolder = async (name: string): Promise<WorkspaceFolder | null> => {
  const trimmed = name.trim();
  if (!trimmed) {
    return null;
  }
  const folder: WorkspaceFolder = {
    createdAt: Date.now(),
    id: uuidV4(),
    name: trimmed
  };
  folders = [...folders, folder].sort(
    (a, b) => a.createdAt - b.createdAt || a.name.localeCompare(b.name)
  );
  await activeDb.putFolder(folder);
  return folder;
};

export const renameFolder = async (id: string, name: string): Promise<WorkspaceFolder | null> => {
  const trimmed = name.trim();
  if (!trimmed) {
    return null;
  }
  let updated: WorkspaceFolder | null = null;
  folders = folders.map((folder) => {
    if (folder.id === id) {
      updated = { ...folder, name: trimmed };
      return updated;
    }
    return folder;
  });
  if (!updated) {
    return null;
  }
  await activeDb.putFolder(updated);
  return updated;
};

export const deleteFolder = async (id: string): Promise<boolean> => {
  if (!folders.some((folder) => folder.id === id)) {
    return false;
  }
  folders = folders.filter((folder) => folder.id !== id);
  if (folderFilter === id) {
    folderFilter = 'all';
  }

  const affected: WorkspaceDiagram[] = [];
  const now = Date.now();
  diagrams = sortDiagramsDesc(
    diagrams.map((diagram) => {
      if (diagram.folder === id) {
        const next = { ...diagram, folder: null, updatedAt: now };
        affected.push(next);
        return next;
      }
      return diagram;
    })
  );

  await Promise.all([
    activeDb.deleteFolder(id),
    affected.length > 0 ? activeDb.putDiagrams(affected) : Promise.resolve()
  ]);
  return true;
};

const syncDiagramById = async (
  diagramId: string,
  state: State,
  diagramType?: string
): Promise<WorkspaceDiagram | null> => {
  let updated: WorkspaceDiagram | null = null;
  const now = Date.now();
  const nextDiagrams = diagrams.map((diagram) => {
    if (diagram.id === diagramId) {
      updated = {
        ...diagram,
        code: state.code,
        ...(diagramType !== undefined ? { diagramType } : {}),
        grid: state.grid ?? diagram.grid,
        mermaid: state.mermaid,
        pan: state.pan ? { ...state.pan } : undefined,
        rough: state.rough,
        updatedAt: now,
        zoom: state.zoom
      };
      return updated;
    }
    return diagram;
  });
  if (!updated) {
    return null;
  }
  diagrams = sortDiagramsDesc(nextDiagrams);
  isSyncing = true;
  try {
    await activeDb.putDiagram(updated);
  } finally {
    isSyncing = false;
  }
  return updated;
};

/** Immediately persists editor state changes onto the active workspace diagram. */
export const syncActiveDiagramFromState = (
  state: State,
  diagramType?: string
): Promise<WorkspaceDiagram | null> => {
  if (!activeDiagramId) {
    return Promise.resolve(null);
  }
  return syncDiagramById(activeDiagramId, state, diagramType);
};

interface PendingSync {
  diagramId: string;
  diagramType?: string;
  state: State;
  timer: ReturnType<typeof setTimeout>;
}

let pendingSync: PendingSync | null = null;

/** Cancels any pending debounced diagram sync without persisting it. */
export const cancelScheduledDiagramSync = (): void => {
  if (pendingSync) {
    clearTimeout(pendingSync.timer);
    pendingSync = null;
  }
};

/**
 * Schedules a debounced sync of `state` onto the currently active diagram.
 * Captures `activeDiagramId` at call time so switching diagrams mid-debounce
 * never overwrites the newly selected diagram.
 */
export const scheduleActiveDiagramSync = (
  state: State,
  diagramType?: string,
  delayMs = DEFAULT_SYNC_DEBOUNCE_MS
): void => {
  if (!activeDiagramId) {
    return;
  }
  const targetId = activeDiagramId;
  const snapshot = JSON.parse(JSON.stringify(state)) as State;
  cancelScheduledDiagramSync();

  const timer = setTimeout(() => {
    const task = pendingSync;
    pendingSync = null;
    if (task) {
      void syncDiagramById(task.diagramId, task.state, task.diagramType);
    }
  }, delayMs);

  pendingSync = {
    diagramId: targetId,
    diagramType,
    state: snapshot,
    timer
  };
};

/** Flushes any pending debounced sync immediately and awaits completion. */
export const flushScheduledDiagramSync = async (): Promise<WorkspaceDiagram | null> => {
  if (!pendingSync) {
    return null;
  }
  const task = pendingSync;
  clearTimeout(task.timer);
  pendingSync = null;
  return syncDiagramById(task.diagramId, task.state, task.diagramType);
};

export const exportWorkspaceJson = async (): Promise<string> => {
  await flushScheduledDiagramSync();
  const backup = await activeDb.exportWorkspace();
  return JSON.stringify(backup, undefined, 2);
};

export const importWorkspaceJson = async (
  raw: string | unknown,
  mode: 'merge' | 'replace' = 'merge'
): Promise<WorkspaceImportResult> => {
  cancelScheduledDiagramSync();
  const result = await activeDb.importWorkspace(raw, { mode });
  const [loadedFolders, loadedDiagrams] = await Promise.all([
    activeDb.listFolders(),
    activeDb.listDiagrams()
  ]);
  folders = loadedFolders;
  diagrams = sortDiagramsDesc(loadedDiagrams);
  await initHistorySync(activeDb);

  if (!activeDiagramId || !diagrams.some((d) => d.id === activeDiagramId)) {
    setActiveDiagramIdInternal(diagrams[0]?.id ?? null);
  }
  return result;
};

/** Resets reactive workspace state (intended for unit test isolation). */
export const resetWorkspaceState = (): void => {
  cancelScheduledDiagramSync();
  diagrams = [];
  folders = [];
  setActiveDiagramIdInternal(null);
  clearWorkspaceFilters();
  isLoaded = false;
  isSyncing = false;
};
