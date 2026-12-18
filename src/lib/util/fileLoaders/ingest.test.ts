import { defaultState } from '#lib/constants.js';
import type { State } from '#lib/types.js';
import { describe, expect, it, vi } from 'vitest';
import { serializeState } from '../serde';
import { ingestHash, ingestHistoryFile, ingestLocation, type IngestAdapters } from './ingest';

const unsafeConfig = { securityLevel: 'loose', someOtherSetting: 'kept' };
const flowchart = 'flowchart TD\n A --> B';

const hashOf = (state: Partial<State>) => serializeState({ ...defaultState, ...state });

const adapters = (confirm: (message: string) => boolean = () => true) => {
  return {
    confirm: vi.fn(confirm)
  } satisfies IngestAdapters;
};

describe('ingestHash', () => {
  it('returns nothing for an empty hash, so the stored state is kept', () => {
    const fake = adapters();
    expect(ingestHash('', fake)).toBeUndefined();
    expect(fake.confirm).not.toHaveBeenCalled();
  });

  it('decodes a serialized state', () => {
    expect(ingestHash(hashOf({ code: flowchart }), adapters())?.code).toBe(flowchart);
  });

  it('strips unsafe config when the user confirms', () => {
    const fake = adapters();
    const state = ingestHash(hashOf({ mermaid: JSON.stringify(unsafeConfig) }), fake);
    expect(fake.confirm).toHaveBeenCalledOnce();
    expect(JSON.parse(state?.mermaid ?? '')).toEqual({ someOtherSetting: 'kept' });
  });

  it('accepts a config stored as an object, as older links have it', () => {
    const fake = adapters();
    const state = ingestHash(
      hashOf({ code: flowchart, mermaid: unsafeConfig as unknown as string }),
      fake
    );
    expect(state?.code).toBe(flowchart);
    expect(fake.confirm).toHaveBeenCalledOnce();
    expect(state?.mermaid).toBe(JSON.stringify({ someOtherSetting: 'kept' }, undefined, 2));
  });

  it('keeps unsafe config when the user trusts the source', () => {
    const state = ingestHash(
      hashOf({ mermaid: JSON.stringify(unsafeConfig) }),
      adapters(() => false)
    );
    expect(JSON.parse(state?.mermaid ?? '')).toEqual(unsafeConfig);
  });

  it('shows the troubleshooting diagram when the hash cannot be decoded', () => {
    const state = ingestHash('pako:not-valid', adapters());
    expect(state?.code).toContain('Loading URL failed');
    expect(state?.code).toContain('Workspace / History');
    expect(state?.mermaid).toBe(defaultState.mermaid);
  });
});

describe('ingestLocation', () => {
  it('loads the state from the local hash', async () => {
    const result = await ingestLocation(
      { hash: `#${hashOf({ code: flowchart })}`, search: '' },
      adapters()
    );
    expect(result.state?.code).toBe(flowchart);
    expect(result.revisions).toEqual([]);
  });

  it('ignores query parameters like ?code= and ?gist= and uses the hash instead', async () => {
    const result = await ingestLocation(
      {
        hash: `#${hashOf({ code: flowchart })}`,
        search: '?code=https://x.test/code.mmd&gist=https://gist.github.com/someone/abc'
      },
      adapters()
    );
    expect(result.state?.code).toBe(flowchart);
    expect(result.revisions).toEqual([]);
  });

  it('does not mutate the shared default state', async () => {
    const before = structuredClone(defaultState);
    await ingestLocation({ hash: '', search: '' }, adapters());
    expect(defaultState).toEqual(before);
  });
});

describe('ingestHistoryFile', () => {
  const entry = (mermaid: string) => ({
    id: crypto.randomUUID(),
    state: { ...defaultState, mermaid },
    time: 1,
    type: 'manual'
  });

  it('parses entries without prompting when every config is safe', () => {
    const fake = adapters();
    const entries = ingestHistoryFile(JSON.stringify([entry('{}')]), fake);
    expect(entries).toHaveLength(1);
    expect(fake.confirm).not.toHaveBeenCalled();
  });

  it('asks once and strips unsafe config from every entry', () => {
    const fake = adapters();
    const unsafe = JSON.stringify(unsafeConfig);
    const entries = ingestHistoryFile(JSON.stringify([entry(unsafe), entry(unsafe)]), fake);
    expect(fake.confirm).toHaveBeenCalledOnce();
    for (const { state } of entries) {
      expect(JSON.parse(state.mermaid)).toEqual({ someOtherSetting: 'kept' });
    }
  });

  it('keeps unsafe config when the user trusts the file', () => {
    const unsafe = JSON.stringify(unsafeConfig);
    const [{ state }] = ingestHistoryFile(
      JSON.stringify([entry(unsafe)]),
      adapters(() => false)
    );
    expect(JSON.parse(state.mermaid)).toEqual(unsafeConfig);
  });

  it('rejects files that are not a list of entries', () => {
    expect(() => ingestHistoryFile('{"not":"a list"}', adapters())).toThrow();
    expect(() => ingestHistoryFile('not json', adapters())).toThrow();
  });
});
