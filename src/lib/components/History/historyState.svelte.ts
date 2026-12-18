import type { HistoryEntry, HistoryType, Optional, State } from '#lib/types.js';
import { persisted, readJSON, writeJSON, type Persisted } from '#lib/util/persist.svelte.js';
import { inputState } from '#lib/util/state.svelte.js';
import { workspaceDb, type WorkspaceDatabase } from '#lib/util/workspaceDb.js';
import { generateSlug } from 'random-word-slugs';
import { v4 as uuidV4 } from 'uuid';

const AUTO_HISTORY_KEY = 'autoHistoryStore';
const MANUAL_HISTORY_KEY = 'manualHistoryStore';
const AUTO_SAVE_INTERVAL = 60_000;

const safeWriteJSON = (key: string, value: unknown): void => {
  try {
    writeJSON(key, value);
  } catch {
    // Ignore localStorage QuotaExceededError; IndexedDB holds full uncapped history.
  }
};

const createSyncedSlot = (key: string): Persisted<HistoryEntry[]> => {
  let value = $state.raw<HistoryEntry[]>(readJSON<HistoryEntry[]>(key, []));
  return {
    get value() {
      return value;
    },
    set value(next: HistoryEntry[]) {
      value = next;
      safeWriteJSON(key, next);
    }
  };
};

const auto = createSyncedSlot(AUTO_HISTORY_KEY);
const manual = createSyncedSlot(MANUAL_HISTORY_KEY);
const mode = persisted<HistoryType>('autoHistoryMode', 'manual');
let loader = $state<HistoryEntry[]>([]);

// Loader entries are in-memory, so a persisted 'loader' mode is empty after reload.
if (mode.value === 'loader') {
  mode.value = 'manual';
}

// Serialize IndexedDB mutations so rapid synchronous calls (e.g. add -> clear) execute in FIFO order.
let dbSyncQueue: Promise<void> = Promise.resolve();
let activeDb: WorkspaceDatabase = workspaceDb;

const enqueueDbSync = (task: (db: WorkspaceDatabase) => Promise<void>): void => {
  const targetDb = activeDb;
  dbSyncQueue = dbSyncQueue
    .then(() => task(targetDb))
    .catch((error) => {
      console.error('Failed to sync history to workspaceDb', error);
    });
};

/** Waits for all pending IndexedDB history writes to settle. */
export const flushHistorySync = (): Promise<void> => dbSyncQueue;

/** Allows tests to bind an isolated WorkspaceDatabase instance. */
export const setHistoryDatabase = (db: WorkspaceDatabase): void => {
  activeDb = db;
};

// The persisted slot backing a mode; loader is in-memory and has no slot.
const slotFor = (m: HistoryType): Persisted<HistoryEntry[]> | null => {
  switch (m) {
    case 'auto': {
      return auto;
    }
    case 'manual': {
      return manual;
    }
    default: {
      return null;
    }
  }
};

export const historyState = {
  get entries(): HistoryEntry[] {
    return slotFor(mode.value)?.value ?? loader;
  },
  get loaderEntries(): HistoryEntry[] {
    return loader;
  },
  get mode(): HistoryType {
    return mode.value;
  }
};

export const setMode = (next: HistoryType): void => {
  mode.value = next;
};

// Dedup key: only the fields that define the diagram, so view-only
// fields (pan/zoom, grid, …) don't count as a change.
export const stateKey = (state: State): string =>
  JSON.stringify({ code: state.code, mermaid: state.mermaid });

const createEntry = (state: State, type: 'auto' | 'manual'): HistoryEntry => ({
  id: uuidV4(),
  name: generateSlug(2),
  state,
  time: Date.now(),
  type
});

// Returns true if added, false if it duplicated the most recent entry.
// Auto and manual history are both uncapped in Kappa and synced to IndexedDB.
const addEntry = (
  slot: Persisted<HistoryEntry[]>,
  state: State,
  type: 'auto' | 'manual'
): boolean => {
  const entries = slot.value;
  if (entries.length > 0 && stateKey(entries[0].state) === stateKey(state)) {
    return false;
  }
  const entry = createEntry(state, type);
  slot.value = [entry, ...entries];
  enqueueDbSync(async (db) => {
    await db.putHistoryEntry(entry);
  });
  return true;
};

export const addManualEntry = (state: State): boolean => addEntry(manual, state, 'manual');

export const addAutoEntry = (state: State): boolean => addEntry(auto, state, 'auto');

// Replaces the in-memory revisions, assigning ids.
export const setLoaderEntries = (entries: Optional<HistoryEntry, 'id'>[]): void => {
  loader = entries.map((entry) =>
    entry.id ? (entry as HistoryEntry) : { ...entry, id: uuidV4() }
  );
};

export const removeEntry = (id: string): void => {
  const slot = slotFor(mode.value);
  if (!slot) {
    return;
  }
  slot.value = slot.value.filter((entry) => entry.id !== id);
  enqueueDbSync((db) => db.deleteHistoryEntry(id));
};

export const renameEntry = (id: string, name: string): void => {
  const trimmed = name.trim();
  const slot = slotFor(mode.value);
  if (!trimmed || !slot) {
    return;
  }
  let updatedEntry: HistoryEntry | undefined;
  slot.value = slot.value.map((entry) => {
    if (entry.id === id) {
      updatedEntry = { ...entry, name: trimmed };
      return updatedEntry;
    }
    return entry;
  });
  if (updatedEntry) {
    const toPersist = updatedEntry;
    enqueueDbSync(async (db) => {
      await db.putHistoryEntry(toPersist);
    });
  }
};

export const clearActive = (): void => {
  const activeMode = mode.value;
  const slot = slotFor(activeMode);
  if (!slot) {
    return;
  }
  slot.value = [];
  enqueueDbSync((db) => db.clearHistory(activeMode));
};

const validateEntry = (entry: HistoryEntry): boolean =>
  Boolean(entry && entry.type && entry.state) && Number.isFinite(entry.time);

export interface RestoreResult {
  duplicates: number;
  invalid: number;
  restored: number;
}

// Routes each uploaded entry to the store matching its own type, skipping ids
// that already exist.
export const restoreEntries = (data: HistoryEntry[]): RestoreResult => {
  const valid = data.filter((entry) => validateEntry(entry));
  const invalid = data.length - valid.length;
  let restored = 0;
  const allFresh: HistoryEntry[] = [];

  const slots: [HistoryType, Persisted<HistoryEntry[]>][] = [
    ['auto', auto],
    ['manual', manual]
  ];
  for (const [type, slot] of slots) {
    const incoming = valid.filter((entry) => entry.type === type);
    if (incoming.length === 0) {
      continue;
    }
    const existingIDs = Object.create(null) as Record<string, true>;
    for (const entry of slot.value) {
      existingIDs[entry.id] = true;
    }
    const fresh = incoming.filter(({ id }) => !existingIDs[id]);
    restored += fresh.length;
    allFresh.push(...fresh);
    slot.value = [...slot.value, ...fresh].sort((a, b) => b.time - a.time);
  }

  if (allFresh.length > 0) {
    enqueueDbSync((db) => db.putHistoryEntries(allFresh));
  }

  const duplicates = valid.length - restored;
  return { duplicates, invalid, restored };
};

const setIDs = (entries: HistoryEntry[], fallbackType?: 'auto' | 'manual'): HistoryEntry[] =>
  entries.map((entry) => ({
    ...entry,
    ...(fallbackType && !entry.type ? { type: fallbackType } : {}),
    id: entry.id || uuidV4()
  }));

// One-time migration: re-reads localStorage so entries written by an older
// version get ids, then persists and updates the reactive state + IndexedDB.
export const injectHistoryIDs = (): void => {
  const nextAuto = setIDs(readJSON<HistoryEntry[]>(AUTO_HISTORY_KEY, []), 'auto');
  const nextManual = setIDs(readJSON<HistoryEntry[]>(MANUAL_HISTORY_KEY, []), 'manual');
  auto.value = nextAuto;
  manual.value = nextManual;
  const combined = [...nextAuto, ...nextManual];
  if (combined.length > 0) {
    enqueueDbSync((db) => db.putHistoryEntries(combined));
  }
};

/**
 * Hydrates reactive history state from IndexedDB and idempotently migrates
 * any legacy `localStorage` entries (`autoHistoryStore` / `manualHistoryStore`)
 * into IndexedDB without duplicating existing IDs.
 */
export const initHistorySync = async (db: WorkspaceDatabase = activeDb): Promise<void> => {
  activeDb = db;
  await flushHistorySync();

  const dbEntries = await db.listHistory();
  const dbIds = Object.create(null) as Record<string, true>;
  for (const entry of dbEntries) {
    dbIds[entry.id] = true;
  }

  const legacyAuto = setIDs(readJSON<HistoryEntry[]>(AUTO_HISTORY_KEY, []), 'auto');
  const legacyManual = setIDs(readJSON<HistoryEntry[]>(MANUAL_HISTORY_KEY, []), 'manual');
  const missingFromDb = [...legacyAuto, ...legacyManual].filter(
    (entry) => validateEntry(entry) && !dbIds[entry.id]
  );

  if (missingFromDb.length > 0) {
    await db.putHistoryEntries(missingFromDb);
  }

  const merged = [...dbEntries, ...missingFromDb].sort((a, b) => b.time - a.time);
  const seenIds = Object.create(null) as Record<string, true>;
  const allEntries: HistoryEntry[] = [];
  for (const entry of merged) {
    if (!seenIds[entry.id]) {
      seenIds[entry.id] = true;
      allEntries.push(entry);
    }
  }
  auto.value = allEntries.filter((entry) => entry.type === 'auto');
  manual.value = allEntries.filter((entry) => entry.type === 'manual');
};

let autoSaveTimer: ReturnType<typeof setInterval> | undefined;

// Idempotent; returns the stop function for use as a lifecycle cleanup.
export const startAutoSave = (): (() => void) => {
  if (autoSaveTimer === undefined) {
    autoSaveTimer = setInterval(
      () => addAutoEntry($state.snapshot(inputState)),
      AUTO_SAVE_INTERVAL
    );
  }
  return stopAutoSave;
};

export const stopAutoSave = (): void => {
  if (autoSaveTimer !== undefined) {
    clearInterval(autoSaveTimer);
    autoSaveTimer = undefined;
  }
};
