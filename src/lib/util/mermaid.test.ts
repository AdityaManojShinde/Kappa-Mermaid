import { beforeEach, describe, expect, it } from 'vitest';
import { resetEngineSettings, updateEngineSettings } from './engineSettings.svelte';
import {
  darkVariantOf,
  defaultTheme,
  getAvailableLayouts,
  getSampleDiagrams,
  getSupportedThemes,
  isManagedTheme,
  MERMAID_LAYOUTS,
  parse,
  registerCustomThemePreset,
  render,
  renderText,
  resolveThemeConfig
} from './mermaid';

describe('defaultTheme', () => {
  it("is mermaid's global default theme", () => {
    expect(defaultTheme).toBe('default');
  });
});

describe('darkVariantOf', () => {
  it.each([
    ['kappa', 'kappa-dark'],
    ['kappa-dark', 'kappa-dark'],
    ['redux-color', 'redux-dark-color'],
    ['redux', 'redux-dark'],
    ['redux-dark-color', 'redux-dark-color'],
    ['default', 'dark'],
    ['forest', 'dark']
  ])('%s → %s', (theme, dark) => {
    expect(darkVariantOf(theme)).toBe(dark);
  });
});

describe('isManagedTheme', () => {
  it('treats a missing theme and mermaid’s light/dark defaults as editor-managed', () => {
    for (const theme of [undefined, 'default', 'dark']) {
      expect(isManagedTheme(theme), String(theme)).toBe(true);
    }
  });

  it('treats any other theme (including redux-color) as the user’s choice', () => {
    for (const theme of [
      'forest',
      'neutral',
      'neo',
      'base',
      'redux',
      'redux-color',
      'redux-dark-color',
      42
    ]) {
      expect(isManagedTheme(theme), String(theme)).toBe(false);
    }
  });
});

describe('getSampleDiagrams', () => {
  const samples = getSampleDiagrams();

  it('should return at least one example per diagram', () => {
    expect(Object.keys(samples).length).toBeGreaterThan(0);
    for (const [name, examples] of Object.entries(samples)) {
      expect(examples.length, `${name} should have at least one example`).toBeGreaterThan(0);
      for (const example of examples) {
        expect(example.title, `${name} has an example without a title`).toBeTruthy();
        expect(example.code, `${name} example "${example.title}" has no code`).toBeTruthy();
      }
    }
  });

  it('should list the default example first', () => {
    for (const [name, examples] of Object.entries(samples)) {
      expect(examples[0].isDefault, `${name} should have its default example first`).toBe(true);
    }
  });

  it('includes a Swimlane sample', () => {
    expect(samples.Swimlane?.length).toBeGreaterThan(0);
  });
});

describe('parse and uncapped limits', () => {
  beforeEach(() => {
    resetEngineSettings();
  });

  it('honors per-diagram config limits such as maxTextSize', async () => {
    const code = 'flowchart TD\n  A --> B';
    await expect(parse(code, { maxTextSize: 5 })).rejects.toThrow(/maxTextSize/);
    await expect(parse(code, { maxTextSize: 100 })).resolves.toMatchObject({
      diagramType: 'flowchart-v2'
    });
  });

  it('parses diagrams exceeding Mermaid default 50,000 char cap when uncapped', async () => {
    const largeCode = [
      'flowchart TD',
      ...Array.from(
        { length: 1200 },
        (_, i) => `  N${i}[Node ${i} with extended label text for size] --> N${i + 1}`
      )
    ].join('\n');
    expect(largeCode.length).toBeGreaterThan(60_000);

    await expect(parse(largeCode)).resolves.toMatchObject({
      diagramType: 'flowchart-v2'
    });

    updateEngineSettings({ uncapped: false });
    await expect(parse(largeCode)).rejects.toThrow(/maxTextSize/);
  });
});

describe('render', () => {
  it.each(['elk', 'tidy-tree'])('loads %s and embeds label icons', async (layout) => {
    const { svg, warnings } = await render(
      { layout },
      'flowchart TD\nA[fa:fa-car Car] --> B',
      'test'
    );
    expect(warnings).toEqual([]);
    expect(svg).toContain('<svg');
    expect(svg).not.toContain('fa:fa-car');
  });

  it('treats layout: "default" without LAYOUT_UNKNOWN warnings', async () => {
    const { svg, warnings } = await render(
      { layout: 'default' },
      'flowchart TD\nA --> B',
      'test-default-layout'
    );
    expect(warnings).toEqual([]);
    expect(svg).toContain('<svg');
  });
});

describe('renderText', () => {
  it('renders Unicode and pure ASCII text diagrams via Mermaid v13', async () => {
    const unicode = await renderText({}, 'flowchart TD\nA[Start] --> B[End]', 'ascii-uni', {
      charset: 'unicode',
      padding: 'compact'
    });
    expect(unicode.format).toBe('ascii');
    expect(unicode.columns).toBeGreaterThan(0);
    expect(unicode.rows).toBeGreaterThan(0);
    expect(unicode.text).toContain('Start');
    expect(unicode.text).toContain('┌');

    const ascii = await renderText({}, 'flowchart TD\nA[Start] --> B[End]', 'ascii-plain', {
      charset: 'ascii',
      padding: 'roomy'
    });
    expect(ascii.text).toContain('+');
    expect(ascii.text).not.toContain('┌');
    expect(ascii.rows).toBeGreaterThan(unicode.rows);
  });
});

describe('layouts and custom theme preset hook', () => {
  it('exports Mermaid v13 layouts', () => {
    expect(MERMAID_LAYOUTS).toEqual(['default', 'layered', 'elk', 'tidy-tree', 'grid']);
    expect(getAvailableLayouts()).toEqual(MERMAID_LAYOUTS);
  });

  it('resolves custom theme presets while preserving user themeVariables overrides', async () => {
    registerCustomThemePreset('kappa-test', () => ({
      theme: 'base',
      themeVariables: {
        lineColor: '#059669',
        primaryColor: '#dcf2e4',
        primaryTextColor: '#064e3b'
      }
    }));

    expect(getSupportedThemes()).toContain('kappa-test');

    const resolved = resolveThemeConfig({
      theme: 'kappa-test',
      themeVariables: { primaryColor: '#10b981' }
    } as Record<string, unknown>);

    expect(resolved).toMatchObject({
      theme: 'base',
      themeVariables: {
        lineColor: '#059669',
        primaryColor: '#10b981',
        primaryTextColor: '#064e3b'
      }
    });

    const rendered = await render(
      { theme: 'kappa-test' } as Record<string, unknown>,
      'flowchart TD\nA --> B',
      'custom-theme-test'
    );
    expect(rendered.svg).toContain('<svg');
  });
});
