import type { MermaidConfig } from 'mermaid';
import { describe, expect, it } from 'vitest';
import {
  findUnsafeConfigPaths,
  sanitizeLocalConfig,
  silentlySanitizeConfig,
  stripConfigPaths,
  stripUnsafeLocalConfig
} from './sanitize';

describe('findUnsafeConfigPaths', () => {
  it('should flag secure keys that differ from the mermaid default', () => {
    expect(findUnsafeConfigPaths({ securityLevel: 'loose' })).toEqual([['securityLevel']]);
  });

  it('should not flag secure keys equal to mermaid or plugin safe defaults', () => {
    expect(
      findUnsafeConfigPaths({
        class: { htmlLabels: false },
        flowchart: { htmlLabels: false },
        html: { labels: false },
        htmlLabels: false,
        interactions: { foldToggle: true },
        securityLevel: 'strict'
      } as MermaidConfig)
    ).toEqual([]);
  });

  it('should flag prototype pollution keys', () => {
    const config = JSON.parse('{"__proto__": {"polluted": true}}') as MermaidConfig;
    expect(findUnsafeConfigPaths(config)).toEqual([['__proto__']]);
  });

  it('should flag nested string values containing XSS vectors', () => {
    const config = {
      themeVariables: { nodeBorder: '1px solid<script>alert(1)</script>' }
    } as MermaidConfig;
    expect(findUnsafeConfigPaths(config)).toEqual([['themeVariables', 'nodeBorder']]);
  });

  it('should return no paths for a harmless config', () => {
    expect(findUnsafeConfigPaths({ theme: 'forest' })).toEqual([]);
  });

  it('flags limits in shared URLs but allows them in local edit mode', () => {
    const config = {
      limits: { maxEdges: 100_000, maxNodes: 100_000, maxSourceLength: 10_000_000 },
      maxEdges: 100_000,
      maxTextSize: 10_000_000,
      themeVariables: { primaryColor: '#10b981' }
    } as MermaidConfig;

    expect(findUnsafeConfigPaths(config)).toEqual([
      ['maxTextSize'],
      ['maxEdges'],
      ['limits'],
      ['limits', 'maxEdges']
    ]);
    expect(findUnsafeConfigPaths(config, { local: true })).toEqual([]);
  });
});

describe('stripConfigPaths', () => {
  it('should delete the given paths in place', () => {
    const config = {
      securityLevel: 'loose',
      theme: 'dark',
      themeVariables: { nodeBorder: '<b>' }
    } as MermaidConfig;
    stripConfigPaths(config, [['securityLevel'], ['themeVariables', 'nodeBorder']]);
    expect(config).toEqual({ theme: 'dark', themeVariables: {} });
  });
});

describe('silentlySanitizeConfig', () => {
  it('should parse a JSON string and strip unsafe settings', () => {
    const result = silentlySanitizeConfig(
      JSON.stringify({ securityLevel: 'loose', theme: 'dark' })
    );
    expect(result).toEqual({ theme: 'dark' });
  });

  it('strips v13 integrator, HTML labels and interactions plugin settings from shared config', () => {
    const config = {
      html: { labels: true },
      htmlLabels: true,
      imageLabels: true,
      interactions: { foldToggle: false },
      linkSchemes: ['custom'],
      theme: 'forest'
    };
    expect(silentlySanitizeConfig(JSON.stringify(config))).toEqual({ theme: 'forest' });
  });

  it('should accept a config object', () => {
    expect(silentlySanitizeConfig({ theme: 'forest' })).toEqual({ theme: 'forest' });
  });

  it('should return an empty config for invalid JSON', () => {
    expect(silentlySanitizeConfig('not json')).toEqual({});
  });

  it('should return an empty config for undefined', () => {
    expect(silentlySanitizeConfig(undefined)).toEqual({});
  });
});

describe('sanitizeLocalConfig', () => {
  it('allows local limits and themeVariables while stripping XSS and prototype pollution', () => {
    const raw = JSON.stringify({
      __proto__: { polluted: true },
      limits: { maxEdges: 100_000, maxNodes: 100_000, maxSourceLength: 10_000_000 },
      maxTextSize: 10_000_000,
      securityLevel: 'loose',
      theme: 'kappa',
      themeVariables: {
        badVar: '<img src=x onerror=alert(1)>',
        fontFamily: '"Recursive Variable", sans-serif',
        lineColor: '#059669',
        primaryColor: '#dcf2e4'
      }
    });

    const sanitized = sanitizeLocalConfig(raw) as Record<string, unknown>;
    expect(sanitized).toEqual({
      limits: { maxEdges: 100_000, maxNodes: 100_000, maxSourceLength: 10_000_000 },
      maxTextSize: 10_000_000,
      theme: 'kappa',
      themeVariables: {
        fontFamily: '"Recursive Variable", sans-serif',
        lineColor: '#059669',
        primaryColor: '#dcf2e4'
      }
    });
    expect(Object.hasOwn(sanitized, '__proto__')).toBe(false);
    expect(JSON.parse(stripUnsafeLocalConfig(raw))).toEqual(sanitized);
  });
});
