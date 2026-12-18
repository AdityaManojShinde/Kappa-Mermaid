import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_ENGINE_SETTINGS,
  ENGINE_SETTINGS_STORAGE_KEY,
  engineSettings,
  getDefaultAsciiOptions,
  getEffectiveEngineLimits,
  normalizeEngineSettings,
  reloadEngineSettings,
  resetEngineSettings,
  STANDARD_MERMAID_LIMITS,
  updateEngineSettings
} from './engineSettings.svelte';

describe('engineSettings', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetEngineSettings();
  });

  it('initializes with uncapped Mermaid v13 defaults', () => {
    expect(engineSettings).toEqual({
      asciiCharset: 'unicode',
      asciiMaxWidth: 0,
      asciiPadding: 'compact',
      maxEdges: 100_000,
      maxNodes: 100_000,
      maxSourceLength: 10_000_000,
      uncapped: true
    });
    expect(getEffectiveEngineLimits()).toEqual({
      maxEdges: 100_000,
      maxNodes: 100_000,
      maxSourceLength: 10_000_000
    });
  });

  it('persists updates to localStorage and reloads them cleanly', () => {
    updateEngineSettings({
      asciiCharset: 'ascii',
      asciiMaxWidth: 96,
      asciiPadding: 'roomy',
      maxEdges: 250_000,
      maxSourceLength: 20_000_000
    });

    const stored = JSON.parse(
      window.localStorage.getItem(ENGINE_SETTINGS_STORAGE_KEY) ?? '{}'
    ) as Record<string, unknown>;
    expect(stored).toMatchObject({
      asciiCharset: 'ascii',
      asciiMaxWidth: 96,
      asciiPadding: 'roomy',
      maxEdges: 250_000,
      maxSourceLength: 20_000_000,
      uncapped: true
    });

    window.localStorage.setItem(
      ENGINE_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        asciiCharset: 'unicode',
        maxNodes: 42_000,
        uncapped: true
      })
    );
    const reloaded = reloadEngineSettings();
    expect(reloaded.maxNodes).toBe(42_000);
    expect(reloaded.maxSourceLength).toBe(DEFAULT_ENGINE_SETTINGS.maxSourceLength);
  });

  it('falls back to standard Mermaid v13 limits when uncapped is disabled', () => {
    updateEngineSettings({ uncapped: false });
    expect(getEffectiveEngineLimits()).toEqual(STANDARD_MERMAID_LIMITS);
  });

  it('sanitizes invalid or negative numeric values cleanly', () => {
    const normalized = normalizeEngineSettings({
      asciiCharset: 'invalid' as 'unicode',
      asciiMaxWidth: -10,
      asciiPadding: 'invalid' as 'compact',
      maxEdges: 0,
      maxNodes: Number.NaN,
      maxSourceLength: -5,
      uncapped: 'yes' as unknown as boolean
    });
    expect(normalized).toEqual(DEFAULT_ENGINE_SETTINGS);
  });

  it('formats default ASCII render options omitting zero maxWidth', () => {
    expect(getDefaultAsciiOptions()).toEqual({
      charset: 'unicode',
      padding: 'compact'
    });

    updateEngineSettings({ asciiCharset: 'ascii', asciiMaxWidth: 80, asciiPadding: 'roomy' });
    expect(getDefaultAsciiOptions()).toEqual({
      charset: 'ascii',
      maxWidth: 80,
      padding: 'roomy'
    });
  });
});
