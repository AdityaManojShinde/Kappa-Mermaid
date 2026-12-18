/**
 * Turns local diagrams arriving from outside the app (the URL hash and uploaded
 * History files) into states that are safe to apply. Every source goes through
 * the same sanitize policy here; callers only apply the result.
 */
import { defaultState } from '#lib/constants.js';
import type { HistoryEntry, State } from '#lib/types.js';
import { hasUnsafeConfig, sanitizeConfig, stripUnsafeConfig, type Confirm } from '../sanitize';
import { deserializeState } from '../serde';

export interface IngestAdapters {
  /** Asks the user whether to strip unsafe config; true strips it. */
  confirm: Confirm;
}

const urlParseFailedState = `flowchart TD
    A[Loading URL failed. We can try to figure out why.] -->|Decode JSON| B(Please check the console to see the JSON and error details.)
    B --> C{Is the JSON correct?}
    C -->|Yes| D(Check the URL hash or open your local Workspace / History.)
    C -->|No| E{Did someone <br/>send you this link?}
    E -->|Yes| F[Ask them to send <br/>you the complete link]
    E -->|No| G{Did you copy <br/> the complete URL?}
    G -->|Yes| D
    G -->|"No :("| H(Try using the Timeline tab in History <br/>from the same browser you used to create the diagram.)`;

/**
 * Decodes a serialized state from the URL hash (a leading `#` is ignored).
 *
 * @returns The sanitized state, the troubleshooting diagram if the hash
 * cannot be decoded, or undefined for an empty hash.
 */
export const ingestHash = (
  hash: string,
  { confirm }: Pick<IngestAdapters, 'confirm'>
): Partial<State> | undefined => {
  const serialized = hash.replace(/^#/, '');
  if (!serialized) {
    return undefined;
  }
  try {
    const state = deserializeState(serialized);
    state.mermaid = sanitizeConfig(state.mermaid, confirm);
    return state;
  } catch (error) {
    console.error('Init error', error);
    return { code: urlParseFailedState, mermaid: defaultState.mermaid };
  }
};

/**
 * Resolves the state the app should start from, given the page location.
 * Air-gapped: only reads the local URL hash (no remote `?code=` or `?gist=` fetches).
 *
 * @returns The state to apply (undefined keeps the stored one) and an empty revisions list.
 */
export const ingestLocation = (
  { hash }: { hash: string; search?: string },
  adapters: IngestAdapters
): Promise<{ revisions: HistoryEntry[]; state: Partial<State> | undefined }> => {
  return Promise.resolve({ revisions: [], state: ingestHash(hash, adapters) });
};

/**
 * Parses an uploaded History file and sanitizes every entry's config behind a
 * single confirmation.
 *
 * @throws If the file is not JSON or not a list of entries.
 */
export const ingestHistoryFile = (
  text: string,
  { confirm }: Pick<IngestAdapters, 'confirm'>
): HistoryEntry[] => {
  const data: unknown = JSON.parse(text);
  if (!Array.isArray(data)) {
    throw new TypeError('History file must contain a list of entries');
  }
  const entries = data as HistoryEntry[];
  const unsafe = new Set(
    entries.filter((entry) => entry?.state && hasUnsafeConfig(entry.state.mermaid))
  );
  if (
    unsafe.size === 0 ||
    !confirm(
      `Removing unsafe settings from ${unsafe.size} of ${entries.length} history entries for safety.\nClick Cancel if you trust the source of these Diagrams.`
    )
  ) {
    return entries;
  }
  return entries.map((entry) =>
    unsafe.has(entry)
      ? { ...entry, state: { ...entry.state, mermaid: stripUnsafeConfig(entry.state.mermaid) } }
      : entry
  );
};
