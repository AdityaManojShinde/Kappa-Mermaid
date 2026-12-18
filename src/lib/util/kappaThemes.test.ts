import mermaid from '@mermaid-js/mermaid-max';
import { describe, expect, it } from 'vitest';
import {
  applyKappaThemeConfig,
  isKappaThemeName,
  KAPPA_CSS_VARIABLE_KEYS,
  KAPPA_DARK_THEME_CONFIG,
  KAPPA_LIGHT_THEME_CONFIG,
  KAPPA_THEME_NAMES,
  kappaVariantForMode,
  resolveKappaThemeConfig
} from './kappaThemes';

describe('KAPPA_THEME_NAMES', () => {
  it('defines kappa and kappa-dark presets', () => {
    expect(KAPPA_THEME_NAMES).toEqual(['kappa', 'kappa-dark']);
    expect(isKappaThemeName('kappa')).toBe(true);
    expect(isKappaThemeName('kappa-dark')).toBe(true);
    expect(isKappaThemeName('forest')).toBe(false);
    expect(isKappaThemeName(undefined)).toBe(false);
  });

  it('maps UI dark mode to matching Kappa theme variant', () => {
    expect(kappaVariantForMode(false)).toBe('kappa');
    expect(kappaVariantForMode(true)).toBe('kappa-dark');
  });
});

describe('KAPPA_CSS_VARIABLE_KEYS', () => {
  it('covers core --mermaid-* live theme variables', () => {
    expect(KAPPA_CSS_VARIABLE_KEYS.length).toBeGreaterThan(10);
    for (const key of KAPPA_CSS_VARIABLE_KEYS) {
      expect(key.startsWith('--mermaid-')).toBe(true);
    }
    expect(KAPPA_CSS_VARIABLE_KEYS).toContain('--mermaid-primaryColor');
    expect(KAPPA_CSS_VARIABLE_KEYS).toContain('--mermaid-primaryTextColor');
    expect(KAPPA_CSS_VARIABLE_KEYS).toContain('--mermaid-primaryBorderColor');
    expect(KAPPA_CSS_VARIABLE_KEYS).toContain('--mermaid-lineColor');
    expect(KAPPA_CSS_VARIABLE_KEYS).toContain('--mermaid-background');
    expect(KAPPA_CSS_VARIABLE_KEYS).toContain('--mermaid-fontFamily');
    expect(KAPPA_CSS_VARIABLE_KEYS).toContain('--mermaid-fontSize');
  });
});

describe('resolveKappaThemeConfig', () => {
  it('returns Mermaid base theme and light emerald themeVariables for kappa', () => {
    const resolved = resolveKappaThemeConfig('kappa');
    expect(resolved).toEqual(KAPPA_LIGHT_THEME_CONFIG);
    expect(resolved?.theme).toBe('base');
    expect(resolved?.themeVariables?.darkMode).toBe(false);
    expect(resolved?.themeVariables?.primaryBorderColor).toBe('#059669');
    expect(resolved).not.toBe(KAPPA_LIGHT_THEME_CONFIG);
  });

  it('returns Mermaid base theme and dark spruce themeVariables for kappa-dark', () => {
    const resolved = resolveKappaThemeConfig('kappa-dark');
    expect(resolved).toEqual(KAPPA_DARK_THEME_CONFIG);
    expect(resolved?.theme).toBe('base');
    expect(resolved?.themeVariables?.darkMode).toBe(true);
    expect(resolved?.themeVariables?.background).toBe('#0b1410');
    expect(resolved?.themeVariables?.primaryBorderColor).toBe('#10b981');
    expect(resolved).not.toBe(KAPPA_DARK_THEME_CONFIG);
  });

  it('returns undefined for built-in Mermaid themes and unknown values', () => {
    expect(resolveKappaThemeConfig('default')).toBeUndefined();
    expect(resolveKappaThemeConfig('forest')).toBeUndefined();
    expect(resolveKappaThemeConfig(undefined)).toBeUndefined();
  });
});

describe('applyKappaThemeConfig', () => {
  it('expands kappa theme while preserving explicit user themeVariables overrides', () => {
    const merged = applyKappaThemeConfig({
      flowchart: { curve: 'linear' },
      theme: 'kappa' as never,
      themeVariables: {
        fontSize: '18px',
        primaryColor: '#a7f3d0'
      }
    });

    expect(merged.theme).toBe('base');
    expect(merged.flowchart).toEqual({ curve: 'linear' });
    expect(merged.themeVariables).toMatchObject({
      darkMode: false,
      fontSize: '18px',
      lineColor: '#047857',
      primaryColor: '#a7f3d0'
    });
  });

  it('passes non-Kappa configs through unchanged', () => {
    const config = { theme: 'forest' as const };
    expect(applyKappaThemeConfig(config)).toBe(config);
  });

  it.each(KAPPA_THEME_NAMES)(
    'renders %s cleanly in Mermaid v13 without theme warnings',
    async (themeName) => {
      const config = resolveKappaThemeConfig(themeName);
      const { svg, warnings } = await mermaid.render(
        `kappa-render-${themeName}`,
        'flowchart TD\n  A[Start] --> B[End]',
        { config }
      );
      expect(warnings).toEqual([]);
      expect(svg).toContain('<svg');
    },
    15_000
  );
});
