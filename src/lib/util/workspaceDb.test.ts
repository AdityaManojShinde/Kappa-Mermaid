import type { HistoryEntry } from '#lib/types.js';
import { defaultState } from '#lib/constants.js';
import { describe, expect, it } from 'vitest';
import {
  createWorkspaceDb,
  KAPPA_WORKSPACE_FORMAT,
  KAPPA_WORKSPACE_SCHEMA_VERSION,
  parseWorkspaceBackup,
  validateWorkspaceBackup,
  WORKSPACE_DB_NAME,
  WORKSPACE_STORES,
  type WorkspaceDiagram,
  type WorkspaceFolder
} from './workspaceDb';

const sampleDiagram = (overrides: Partial<WorkspaceDiagram> = {}): WorkspaceDiagram => ({
  code: 'flowchart TD\n  A --> B',
  createdAt: 1000,
  diagramType: 'flowchart',
  fileName: 'flow.mmd',
  folder: null,
  grid: true,
  id: 'diag-1',
  mermaid: '{}',
  rough: false,
  tags: ['arch'],
  title: 'Sample Diagram',
  updatedAt: 2000,
  ...overrides
});

const sampleFolder = (overrides: Partial<WorkspaceFolder> = {}): WorkspaceFolder => ({
  createdAt: 500,
  id: 'folder-1',
  name: 'Architecture',
  ...overrides
});

const sampleHistory = (overrides: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id: 'hist-1',
  name: 'snap-1',
  state: { ...defaultState },
  time: 3000,
  type: 'manual',
  ...overrides
});

/** Minimal in-memory mock implementing IDBFactory enough to exercise the IndexedDB branch. */
const createFakeIndexedDB = () => {
  const stores = new Map<string, Map<string, unknown>>();
  const createdIndexes = new Map<string, string[]>();
  let openedName = '';
  let openedVersion = 0;

  const fireAsync = (fn: () => void) => {
    queueMicrotask(fn);
  };

  const makeRequest = <T>(exec: () => T): IDBRequest<T> => {
    const req: Record<string, unknown> = {
      error: null,
      onerror: null,
      onsuccess: null,
      result: undefined
    };
    fireAsync(() => {
      try {
        req.result = exec();
        if (typeof req.onsuccess === 'function') {
          (req.onsuccess as () => void)();
        }
      } catch (error) {
        req.error = error;
        if (typeof req.onerror === 'function') {
          (req.onerror as () => void)();
        }
      }
    });
    return req as unknown as IDBRequest<T>;
  };

  const fakeDb = {
    close: () => undefined,
    createObjectStore: (name: string) => {
      if (!stores.has(name)) {
        stores.set(name, new Map());
        createdIndexes.set(name, []);
      }
      return {
        createIndex: (indexName: string) => {
          createdIndexes.get(name)?.push(indexName);
        }
      };
    },
    objectStoreNames: {
      contains: (name: string) => stores.has(name)
    },
    onversionchange: null,
    transaction: (storeName: string) => {
      const tx: Record<string, unknown> = {
        error: null,
        objectStore: (name: string) => {
          const map = stores.get(name) ?? new Map<string, unknown>();
          return {
            clear: () => makeRequest(() => map.clear()),
            delete: (key: string) => makeRequest(() => map.delete(key)),
            get: (key: string) => makeRequest(() => map.get(key)),
            getAll: () => makeRequest(() => [...map.values()]),
            put: (value: { id: string }) =>
              makeRequest(() => {
                map.set(value.id, structuredClone(value));
                return value.id;
              })
          };
        },
        onabort: null,
        oncomplete: null,
        onerror: null
      };
      void storeName;
      fireAsync(() => {
        fireAsync(() => {
          if (typeof tx.oncomplete === 'function') {
            (tx.oncomplete as () => void)();
          }
        });
      });
      return tx as unknown as IDBTransaction;
    }
  };

  const idbFactory = {
    open: (name: string, version?: number) => {
      openedName = name;
      openedVersion = version ?? 1;
      const req: Record<string, unknown> = {
        error: null,
        onblocked: null,
        onerror: null,
        onsuccess: null,
        onupgradeneeded: null,
        result: fakeDb
      };
      fireAsync(() => {
        if (typeof req.onupgradeneeded === 'function') {
          (req.onupgradeneeded as () => void)();
        }
        if (typeof req.onsuccess === 'function') {
          (req.onsuccess as () => void)();
        }
      });
      return req as unknown as IDBOpenDBRequest;
    }
  } as unknown as IDBFactory;

  return {
    createdIndexes,
    getOpened: () => ({ name: openedName, version: openedVersion }),
    idbFactory,
    stores
  };
};

describe('WorkspaceDatabase (in-memory fallback)', () => {
  it('automatically falls back to memory when indexedDB is unavailable', async () => {
    const db = createWorkspaceDb({ indexedDB: null });
    await db.init();
    expect(db.mode).toBe('memory');
    expect(db.isUsingIndexedDB()).toBe(false);
  });

  it('falls back to memory when indexedDB.open throws', async () => {
    const brokenIdb = {
      open: () => {
        throw new Error('SecurityError');
      }
    } as unknown as IDBFactory;
    const db = createWorkspaceDb({ indexedDB: brokenIdb });
    await db.init();
    expect(db.mode).toBe('memory');
  });

  it('supports full diagram CRUD and sorts by updatedAt descending', async () => {
    const db = createWorkspaceDb({ indexedDB: null });
    await db.putDiagram(sampleDiagram({ id: 'old', title: 'Old', updatedAt: 100 }));
    await db.putDiagram(sampleDiagram({ id: 'new', title: 'New', updatedAt: 300 }));
    await db.putDiagram(sampleDiagram({ id: 'mid', title: 'Mid', updatedAt: 200 }));

    const list = await db.listDiagrams();
    expect(list.map((d) => d.id)).toEqual(['new', 'mid', 'old']);
    expect((await db.getDiagram('mid'))?.title).toBe('Mid');

    await db.deleteDiagram('mid');
    expect(await db.getDiagram('mid')).toBeUndefined();
    expect((await db.listDiagrams()).map((d) => d.id)).toEqual(['new', 'old']);

    await db.clearDiagrams();
    expect(await db.listDiagrams()).toEqual([]);
  });

  it('supports folder and typed history CRUD', async () => {
    const db = createWorkspaceDb({ indexedDB: null });
    await db.putFolder(sampleFolder({ id: 'f1', name: 'Systems' }));
    expect((await db.listFolders()).map((f) => f.name)).toEqual(['Systems']);

    await db.putHistoryEntries([
      sampleHistory({ id: 'a1', time: 10, type: 'auto' }),
      sampleHistory({ id: 'm1', time: 20, type: 'manual' }),
      sampleHistory({ id: 'a2', time: 30, type: 'auto' })
    ]);

    expect((await db.listHistory()).map((h) => h.id)).toEqual(['a2', 'm1', 'a1']);
    expect((await db.listHistory('auto')).map((h) => h.id)).toEqual(['a2', 'a1']);
    expect((await db.listHistory('manual')).map((h) => h.id)).toEqual(['m1']);

    await db.clearHistory('auto');
    expect(await db.listHistory('auto')).toEqual([]);
    expect((await db.listHistory('manual')).map((h) => h.id)).toEqual(['m1']);
  });
});

describe('WorkspaceDatabase (IndexedDB mode)', () => {
  it('opens kappa-workspace-v1 with diagrams, folders, and history stores', async () => {
    const fake = createFakeIndexedDB();
    const db = createWorkspaceDb({ indexedDB: fake.idbFactory });
    await db.init();

    expect(db.mode).toBe('indexeddb');
    expect(db.isUsingIndexedDB()).toBe(true);
    expect(fake.getOpened()).toEqual({ name: WORKSPACE_DB_NAME, version: 1 });
    expect([...fake.stores.keys()].sort()).toEqual([
      WORKSPACE_STORES.diagrams,
      WORKSPACE_STORES.folders,
      WORKSPACE_STORES.history
    ]);
    expect(fake.createdIndexes.get('diagrams')).toEqual(['updatedAt', 'folder', 'diagramType']);
    expect(fake.createdIndexes.get('folders')).toEqual(['name']);
    expect(fake.createdIndexes.get('history')).toEqual(['time', 'type']);

    await db.putDiagram(sampleDiagram({ id: 'idb-1', pan: { x: 10, y: 20 }, zoom: 1.5 }));
    await db.putFolder(sampleFolder({ id: 'f-idb' }));
    await db.putHistoryEntry(sampleHistory({ id: 'h-idb' }));

    expect((await db.getDiagram('idb-1'))?.pan).toEqual({ x: 10, y: 20 });
    expect(await db.listFolders()).toHaveLength(1);
    expect(await db.listHistory()).toHaveLength(1);

    db.close();
  });
});

describe('.kappa.json workspace export/import & schema validation', () => {
  it('exports and re-imports workspace in merge and replace modes', async () => {
    const sourceDb = createWorkspaceDb({ indexedDB: null });
    await sourceDb.putFolder(sampleFolder({ id: 'f1', name: 'Work' }));
    await sourceDb.putDiagram(sampleDiagram({ folder: 'f1', id: 'd1', title: 'One' }));
    await sourceDb.putHistoryEntry(sampleHistory({ id: 'h1' }));

    const backup = await sourceDb.exportWorkspace();
    expect(backup.app).toBe('kappa');
    expect(backup.format).toBe(KAPPA_WORKSPACE_FORMAT);
    expect(backup.schemaVersion).toBe(KAPPA_WORKSPACE_SCHEMA_VERSION);
    expect(backup.diagrams).toHaveLength(1);
    expect(backup.folders).toHaveLength(1);
    expect(backup.history).toHaveLength(1);

    const targetDb = createWorkspaceDb({ indexedDB: null });
    await targetDb.putDiagram(sampleDiagram({ id: 'existing', title: 'Existing' }));

    const mergeRes = await targetDb.importWorkspace(JSON.stringify(backup), { mode: 'merge' });
    expect(mergeRes).toEqual({ diagrams: 1, folders: 1, history: 1 });
    expect(await targetDb.listDiagrams()).toHaveLength(2);

    const replaceRes = await targetDb.importWorkspace(backup, { mode: 'replace' });
    expect(replaceRes).toEqual({ diagrams: 1, folders: 1, history: 1 });
    expect((await targetDb.listDiagrams()).map((d) => d.id)).toEqual(['d1']);
  });

  it('rejects malformed JSON and invalid workspace schemas', () => {
    expect(validateWorkspaceBackup('{not-json').valid).toBe(false);
    expect(validateWorkspaceBackup(null).valid).toBe(false);
    expect(
      validateWorkspaceBackup({
        diagrams: [],
        folders: [],
        format: 'wrong-format',
        history: [],
        schemaVersion: 1
      }).valid
    ).toBe(false);
    expect(
      validateWorkspaceBackup({
        diagrams: [],
        folders: [],
        format: KAPPA_WORKSPACE_FORMAT,
        history: [],
        schemaVersion: 999
      }).valid
    ).toBe(false);
    expect(
      validateWorkspaceBackup({
        diagrams: [{ id: '', title: 'Bad' }],
        folders: [],
        format: KAPPA_WORKSPACE_FORMAT,
        history: [],
        schemaVersion: 1
      }).valid
    ).toBe(false);

    // Prototype pollution guard
    const malicious =
      '{"format":"kappa-workspace","schemaVersion":1,"diagrams":[{"__proto__":{"polluted":true},"id":"x","title":"t","folder":null,"tags":[],"code":"a","mermaid":"{}","rough":false,"grid":true,"createdAt":1,"updatedAt":1}],"folders":[],"history":[]}';
    expect(validateWorkspaceBackup(malicious).valid).toBe(false);
    expect(() => parseWorkspaceBackup(malicious)).toThrow(/Invalid Kappa workspace file/);
  });
});
