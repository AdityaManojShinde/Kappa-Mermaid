import { setLoaderEntries } from '#lib/components/History/historyState.svelte.js';
import type { State } from '#lib/types.js';
import { ingestHash, ingestLocation, type IngestAdapters } from './fileLoaders/ingest';
import { initLoading } from './loading.svelte';
import { applyMigrations } from './migrations.svelte';
import { deserializeState, formatJSON } from './serde';
import { initURLSubscription, updateCodeStore, verifyState } from './state.svelte';

export const browserIngestAdapters: IngestAdapters = {
  confirm: (message) => window.confirm(message)
};

const applyIncoming = (state: Partial<State> | undefined): void => {
  updateCodeStore(state ?? {});
};

/** Loads the diagram in the URL hash, e.g. after the user edits or pastes a new link. */
export const loadHashChange = (): void => {
  const state = ingestHash(window.location.hash, browserIngestAdapters);
  if (state) {
    applyIncoming(state);
  }
};

/**
 * Loads a serialized state from a trusted same-origin source (the live preview
 * channel) without the unsafe-config prompt: the editor already sanitized it.
 */
export const loadTrustedState = (serialized: string): void => {
  try {
    applyIncoming(deserializeState(serialized));
  } catch (error) {
    console.error('Live preview state could not be decoded', error);
  }
};

export const initHandler = async (): Promise<void> => {
  applyMigrations();
  const { state, revisions } = await initLoading(
    'Loading diagram...',
    ingestLocation(window.location, browserIngestAdapters)
  );
  setLoaderEntries(revisions);
  applyIncoming(state);
  initURLSubscription();
  verifyState();
};

export { formatJSON };

export const copyToClipboard = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    fallbackCopyToClipboard(text);
  }
};

function fallbackCopyToClipboard(text: string) {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  // Make the textarea out of viewport
  textArea.style.position = 'fixed';
  textArea.style.left = '-999999px';
  textArea.style.top = '-999999px';
  document.body.append(textArea);

  textArea.focus();
  textArea.select();

  try {
    // The deprecated but widely supported method
    document.execCommand('copy');
  } catch (error) {
    console.error('Failed to copy:', error);
    throw error;
  } finally {
    textArea.remove();
  }
}
