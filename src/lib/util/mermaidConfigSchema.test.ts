import { CORE_DEFAULTS, KEY_TREE } from '@mermaid-js/core/config';
import { describe, expect, it } from 'vitest';
import {
  buildMermaidConfigSchema,
  getMermaidMonacoSchemas,
  MERMAID_CONFIG_SCHEMA_URI,
  mermaidConfigJsonSchema
} from './mermaidConfigSchema';

describe('mermaidConfigSchema', () => {
  it('builds a valid Draft-07 JSON Schema object with local URI', () => {
    expect(mermaidConfigJsonSchema.$schema).toBe('http://json-schema.org/draft-07/schema#');
    expect(mermaidConfigJsonSchema.$id).toBe(MERMAID_CONFIG_SCHEMA_URI);
    expect(mermaidConfigJsonSchema.type).toBe('object');
    expect(mermaidConfigJsonSchema.properties).toBeDefined();
  });

  it('includes core v13 fields, Kappa themes, layouts, and limits', () => {
    const props = mermaidConfigJsonSchema.properties ?? {};
    for (const key of [
      'theme',
      'look',
      'layout',
      'handDrawn',
      'fontFamily',
      'themeVariables',
      'themeCSS',
      'limits',
      'ascii',
      'flowchart',
      'sequence',
      'gantt',
      'er',
      'class',
      'state'
    ]) {
      expect(props[key], `missing schema property ${key}`).toBeDefined();
    }

    expect(props.theme?.enum).toContain('kappa');
    expect(props.theme?.enum).toContain('kappa-dark');
    expect(props.theme?.enum).toContain('redux-color');
    expect(props.theme?.default).toBe(CORE_DEFAULTS.theme);
    expect(props.fontFamily?.default).toBe(CORE_DEFAULTS.fontFamily);
    expect(props.maxTextSize?.default).toBe(CORE_DEFAULTS.maxTextSize);
    expect(props.limits?.properties?.maxSourceLength?.type).toBe('integer');
    expect(props.limits?.properties?.maxEdges?.type).toBe('integer');
    expect(props.limits?.properties?.maxNodes?.type).toBe('integer');
    expect(props.ascii?.properties?.charset?.enum).toEqual(['unicode', 'ascii']);
    expect(props.themeVariables?.properties?.primaryColor).toBeDefined();
  });

  it('covers every diagram section present in @mermaid-js/core KEY_TREE', () => {
    const props = mermaidConfigJsonSchema.properties ?? {};
    for (const [key, node] of Object.entries(KEY_TREE)) {
      if (typeof node === 'object' && node !== null) {
        expect(props[key], `missing KEY_TREE section ${key}`).toBeDefined();
        expect(props[key]?.type).toBe('object');
      }
    }
  });

  it('produces JSON-serializable Monaco schema registration entries', () => {
    const schemas = getMermaidMonacoSchemas();
    expect(schemas).toHaveLength(1);
    expect(schemas[0].uri).toBe(MERMAID_CONFIG_SCHEMA_URI);
    expect(schemas[0].fileMatch).toContain('internal://config.json');
    expect(() => JSON.stringify(buildMermaidConfigSchema())).not.toThrow();
  });
});
