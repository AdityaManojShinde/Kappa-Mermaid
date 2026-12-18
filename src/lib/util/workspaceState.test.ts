import {
  flushHistorySync,
  historyState,
  setHistoryDatabase,
  setMode
} from '#lib/components/History/historyState.svelte.js';
import { defaultState } from '#lib/constants.js';
import { inputState } from '#lib/util/state.svelte.js';
import { createWorkspaceDb, type WorkspaceDatabase } from '#lib/util/workspaceDb.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearWorkspaceFilters,
  createDiagram,
  createFolder,
  deleteDiagram,
  deleteFolder,
  duplicateDiagram,
  exportWorkspaceJson,
  flushScheduledDiagramSync,
  importWorkspaceJson,
  initWorkspace,
  moveToFolder,
  openDiagram,
  renameDiagram,
  renameFolder,
  resetWorkspaceState,
  scheduleActiveDiagramSync,
  setFolderFilter,
  setSearchQuery,
  setTypeFilter,
  setWorkspaceDatabase,
  syncActiveDiagramFromState,
  updateDiagramMeta,
  workspaceState
} from './workspaceState.svelte';

let testDb: WorkspaceDatabase;

describe('workspaceState', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    testDb = createWorkspaceDb({ indexedDB: null });
    setWorkspaceDatabase(testDb);
    setHistoryDatabase(testDb);
    resetWorkspaceState();
    await flushHistorySync();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('initializes workspace, creates starter diagram on first boot, and migrates legacy localStorage history', async () => {
    window.localStorage.setItem(
      'manualHistoryStore',
      JSON.stringify([
        {
          name: 'legacy-manual',
          state: { ...defaultState, code: 'graph TD\n Legacy-->Saved' },
          time: 100,
          type: 'manual'
        }
      ])
    );
    window.localStorage.setItem(
      'autoHistoryStore',
      JSON.stringify([
        {
          name: 'legacy-auto',
          state: { ...defaultState, code: 'pie\n "A": 1' },
          time: 200,
          type: 'auto'
        }
      ])
    );

    await initWorkspace();

    expect(workspaceState.isLoaded).toBe(true);
    expect(workspaceState.diagrams).toHaveLength(1);
    expect(workspaceState.diagrams[0].title).toBe('Starter Diagram');
    expect(workspaceState.activeDiagramId).toBe(workspaceState.diagrams[0].id);

    setMode('manual');
    expect(historyState.entries).toHaveLength(1);
    expect(historyState.entries[0].id).toBeTruthy();
    expect(historyState.entries[0].state.code).toBe('graph TD\n Legacy-->Saved');

    setMode('auto');
    expect(historyState.entries).toHaveLength(1);
    expect(historyState.entries[0].state.code).toBe('pie\n "A": 1');
    expect(await testDb.listHistory()).toHaveLength(2);
  });

  it('performs full diagram CRUD and updates activeDiagramId safely', async () => {
    await initWorkspace({ migrateCurrentState: false, syncHistory: false });

    const d1 = await createDiagram({
      code: 'flowchart TD\n  A --> B',
      diagramType: 'flowchart',
      syncEditor: false,
      tags: ['core'],
      title: 'Auth Flow'
    });
    expect(workspaceState.diagrams).toHaveLength(1);
    expect(workspaceState.activeDiagramId).toBe(d1.id);

    const dup = await duplicateDiagram(d1.id, { syncEditor: false });
    expect(dup?.title).toBe('Auth Flow (Copy)');
    expect(dup?.code).toBe(d1.code);
    expect(workspaceState.activeDiagramId).toBe(dup?.id);

    await renameDiagram(d1.id, 'Authentication v2');
    expect(workspaceState.diagrams.find((d) => d.id === d1.id)?.title).toBe('Authentication v2');
    expect(await renameDiagram(d1.id, '   ')).toBeNull();

    await updateDiagramMeta(d1.id, { fileName: 'auth.mmd', tags: ['core', 'security'] });
    expect(workspaceState.diagrams.find((d) => d.id === d1.id)?.tags).toEqual(['core', 'security']);

    expect(await deleteDiagram(dup?.id ?? '', { syncEditor: false })).toBe(true);
    expect(workspaceState.diagrams).toHaveLength(1);
    expect(workspaceState.activeDiagramId).toBe(d1.id);
    expect(await deleteDiagram('nonexistent')).toBe(false);
  });

  it('manages folders, moveToFolder, and unfiles diagrams when a folder is deleted', async () => {
    await initWorkspace({ migrateCurrentState: false, syncHistory: false });

    const folder = await createFolder('Backend');
    expect(folder).not.toBeNull();
    expect(await createFolder('   ')).toBeNull();

    const diagram = await createDiagram({ syncEditor: false, title: 'API Gateway' });
    await moveToFolder(diagram.id, folder?.id ?? null);
    expect(workspaceState.diagrams[0].folder).toBe(folder?.id);

    await renameFolder(folder?.id ?? '', 'Platform');
    expect(workspaceState.folders[0].name).toBe('Platform');

    setFolderFilter(folder?.id);
    expect(workspaceState.filteredDiagrams).toHaveLength(1);

    await deleteFolder(folder?.id ?? '');
    expect(workspaceState.folders).toHaveLength(0);
    expect(workspaceState.folderFilter).toBe('all');
    expect(workspaceState.diagrams[0].folder).toBeNull();
  });

  it('filters diagrams by folder, diagramType, and searchQuery across title/code/tags/folder', async () => {
    await initWorkspace({ migrateCurrentState: false, syncHistory: false });

    const fArch = await createFolder('Architecture');
    await createDiagram({
      code: 'flowchart TD\n  Client --> Edge',
      diagramType: 'flowchart',
      folder: fArch?.id,
      syncEditor: false,
      tags: ['network'],
      title: 'CDN Edge'
    });
    await createDiagram({
      code: 'sequenceDiagram\n  User->>API: Login',
      diagramType: 'sequence',
      folder: null,
      syncEditor: false,
      tags: ['auth'],
      title: 'Login Sequence'
    });

    expect(workspaceState.availableDiagramTypes).toEqual(['flowchart', 'sequence']);
    expect(workspaceState.filteredDiagrams).toHaveLength(2);

    setFolderFilter('unfiled');
    expect(workspaceState.filteredDiagrams.map((d) => d.title)).toEqual(['Login Sequence']);

    setFolderFilter('all');
    setTypeFilter('flowchart');
    expect(workspaceState.filteredDiagrams.map((d) => d.title)).toEqual(['CDN Edge']);

    setTypeFilter('all');
    setSearchQuery('architecture');
    expect(workspaceState.filteredDiagrams.map((d) => d.title)).toEqual(['CDN Edge']);

    setSearchQuery('User->>API');
    expect(workspaceState.filteredDiagrams.map((d) => d.title)).toEqual(['Login Sequence']);

    clearWorkspaceFilters();
    expect(workspaceState.filteredDiagrams).toHaveLength(2);
  });

  it('opens diagrams into inputState and runs debounced sync safely across diagram switches', async () => {
    vi.useFakeTimers();
    await initWorkspace({ migrateCurrentState: false, syncHistory: false });

    const d1 = await createDiagram({
      code: 'flowchart TD\n  D1 --> Initial',
      syncEditor: false,
      title: 'First'
    });
    const d2 = await createDiagram({
      code: 'flowchart TD\n  D2 --> Initial',
      syncEditor: false,
      title: 'Second'
    });

    openDiagram(d1.id);
    expect(workspaceState.activeDiagramId).toBe(d1.id);
    expect(inputState.code).toBe('flowchart TD\n  D1 --> Initial');

    // Schedule a debounced edit for d1, then immediately switch to d2 before debounce fires.
    scheduleActiveDiagramSync(
      { ...defaultState, code: 'flowchart TD\n  D1 --> Edited' },
      'flowchart',
      300
    );
    openDiagram(d2.id);

    await vi.advanceTimersByTimeAsync(350);

    expect((await testDb.getDiagram(d1.id))?.code).toBe('flowchart TD\n  D1 --> Edited');
    expect((await testDb.getDiagram(d2.id))?.code).toBe('flowchart TD\n  D2 --> Initial');

    await syncActiveDiagramFromState({ ...defaultState, code: 'flowchart TD\n  D2 --> Immediate' });
    expect((await testDb.getDiagram(d2.id))?.code).toBe('flowchart TD\n  D2 --> Immediate');

    scheduleActiveDiagramSync(
      { ...defaultState, code: 'flowchart TD\n  D2 --> Flushed' },
      'flowchart'
    );
    await flushScheduledDiagramSync();
    expect((await testDb.getDiagram(d2.id))?.code).toBe('flowchart TD\n  D2 --> Flushed');
  });

  it('exports and imports .kappa.json workspace backups cleanly', async () => {
    await initWorkspace({ migrateCurrentState: false, syncHistory: false });
    const folder = await createFolder('Imported');
    await createDiagram({ folder: folder?.id, syncEditor: false, title: 'Saved Graph' });

    const json = await exportWorkspaceJson();

    const freshDb = createWorkspaceDb({ indexedDB: null });
    setWorkspaceDatabase(freshDb);
    setHistoryDatabase(freshDb);
    resetWorkspaceState();
    await initWorkspace({ migrateCurrentState: false, syncHistory: false });
    expect(workspaceState.diagrams).toHaveLength(0);

    const summary = await importWorkspaceJson(json, 'replace');
    expect(summary.diagrams).toBe(1);
    expect(summary.folders).toBe(1);
    expect(workspaceState.diagrams[0].title).toBe('Saved Graph');
    expect(workspaceState.folders[0].name).toBe('Imported');
  });
});
