import { readJSON, writeJSON } from './persist.svelte';

export type AsciiCharset = 'unicode' | 'ascii';
export type AsciiPadding = 'compact' | 'roomy';

export interface EngineSettings {
  asciiCharset: AsciiCharset;
  asciiMaxWidth: number;
  asciiPadding: AsciiPadding;
  maxEdges: number;
  maxNodes: number;
  maxSourceLength: number;
  uncapped: boolean;
}

export const ENGINE_SETTINGS_STORAGE_KEY = 'kappaEngineSettings';

export const STANDARD_MERMAID_LIMITS = {
  maxEdges: 5_000,
  maxNodes: 10_000,
  maxSourceLength: 50_000
} as const;

export const DEFAULT_ENGINE_SETTINGS: EngineSettings = {
  asciiCharset: 'unicode',
  asciiMaxWidth: 0,
  asciiPadding: 'compact',
  maxEdges: 100_000,
  maxNodes: 100_000,
  maxSourceLength: 10_000_000,
  uncapped: true
};

const toPositiveInt = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 1 ? Math.floor(value) : fallback;

const toNonNegativeInt = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;

export const normalizeEngineSettings = (
  raw: Partial<EngineSettings> | null | undefined
): EngineSettings => ({
  asciiCharset: raw?.asciiCharset === 'ascii' ? 'ascii' : 'unicode',
  asciiMaxWidth: toNonNegativeInt(raw?.asciiMaxWidth, DEFAULT_ENGINE_SETTINGS.asciiMaxWidth),
  asciiPadding: raw?.asciiPadding === 'roomy' ? 'roomy' : 'compact',
  maxEdges: toPositiveInt(raw?.maxEdges, DEFAULT_ENGINE_SETTINGS.maxEdges),
  maxNodes: toPositiveInt(raw?.maxNodes, DEFAULT_ENGINE_SETTINGS.maxNodes),
  maxSourceLength: toPositiveInt(raw?.maxSourceLength, DEFAULT_ENGINE_SETTINGS.maxSourceLength),
  uncapped: typeof raw?.uncapped === 'boolean' ? raw.uncapped : DEFAULT_ENGINE_SETTINGS.uncapped
});

const state = $state<EngineSettings>(
  normalizeEngineSettings(
    readJSON<Partial<EngineSettings>>(ENGINE_SETTINGS_STORAGE_KEY, DEFAULT_ENGINE_SETTINGS)
  )
);

export const engineSettings: Readonly<EngineSettings> = state;

export const updateEngineSettings = (patch: Partial<EngineSettings>): EngineSettings => {
  const next = normalizeEngineSettings({
    ...state,
    ...patch
  });
  Object.assign(state, next);
  writeJSON(ENGINE_SETTINGS_STORAGE_KEY, next);
  return next;
};

export const resetEngineSettings = (): EngineSettings => {
  const next = { ...DEFAULT_ENGINE_SETTINGS };
  Object.assign(state, next);
  writeJSON(ENGINE_SETTINGS_STORAGE_KEY, next);
  return next;
};

export const reloadEngineSettings = (): EngineSettings => {
  const next = normalizeEngineSettings(
    readJSON<Partial<EngineSettings>>(ENGINE_SETTINGS_STORAGE_KEY, DEFAULT_ENGINE_SETTINGS)
  );
  Object.assign(state, next);
  return next;
};

export const getEffectiveEngineLimits = (
  settings: EngineSettings = state
): { maxEdges: number; maxNodes: number; maxSourceLength: number } => {
  if (!settings.uncapped) {
    return { ...STANDARD_MERMAID_LIMITS };
  }
  return {
    maxEdges: settings.maxEdges,
    maxNodes: settings.maxNodes,
    maxSourceLength: settings.maxSourceLength
  };
};

export const getDefaultAsciiOptions = (
  settings: EngineSettings = state
): { charset: AsciiCharset; maxWidth?: number; padding: AsciiPadding } => ({
  charset: settings.asciiCharset,
  ...(settings.asciiMaxWidth > 0 ? { maxWidth: settings.asciiMaxWidth } : {}),
  padding: settings.asciiPadding
});
