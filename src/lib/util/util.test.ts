import { defaultState } from '#lib/constants.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { serializeState } from './serde';
import { inputState, updateCode } from './state.svelte';
import { loadHashChange, loadTrustedState } from './util';

describe('loadHashChange and loadTrustedState', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
    vi.restoreAllMocks();
  });

  it('loads diagram state from window.location.hash', () => {
    const serialized = serializeState({ ...defaultState, code: 'flowchart LR\n  Hash --> Loaded' });
    window.history.replaceState(null, '', `#${serialized}`);
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    loadHashChange();
    expect(inputState.code).toBe('flowchart LR\n  Hash --> Loaded');
  });

  it('loads a trusted serialized state without prompting', () => {
    const confirmSpy = vi.spyOn(window, 'confirm');
    const serialized = serializeState({
      ...defaultState,
      code: 'flowchart TD\n  Trusted --> State',
      mermaid: JSON.stringify({ securityLevel: 'loose' })
    });

    loadTrustedState(serialized);
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(inputState.code).toBe('flowchart TD\n  Trusted --> State');
  });

  it('ignores malformed serialized state in loadTrustedState', () => {
    updateCode('flowchart TD\n  Keep --> Me');
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    loadTrustedState('pako:invalid-data');
    expect(errorSpy).toHaveBeenCalledOnce();
    expect(inputState.code).toBe('flowchart TD\n  Keep --> Me');
  });
});
