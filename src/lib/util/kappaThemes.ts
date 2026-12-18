import type { MermaidConfig } from 'mermaid';

export const KAPPA_THEME_NAMES = ['kappa', 'kappa-dark'] as const;

export type KappaThemeName = (typeof KAPPA_THEME_NAMES)[number];

/**
 * Mermaid v13 live CSS custom properties (`--mermaid-*`) exposed for Theme Tuner
 * previews and runtime diagram restyling.
 */
export const KAPPA_CSS_VARIABLE_KEYS = [
  '--mermaid-primaryColor',
  '--mermaid-secondaryColor',
  '--mermaid-tertiaryColor',
  '--mermaid-background',
  '--mermaid-primaryTextColor',
  '--mermaid-secondaryTextColor',
  '--mermaid-tertiaryTextColor',
  '--mermaid-textColor',
  '--mermaid-lineColor',
  '--mermaid-arrowheadColor',
  '--mermaid-primaryBorderColor',
  '--mermaid-secondaryBorderColor',
  '--mermaid-tertiaryBorderColor',
  '--mermaid-mainBkg',
  '--mermaid-nodeBorder',
  '--mermaid-nodeTextColor',
  '--mermaid-clusterBkg',
  '--mermaid-clusterBorder',
  '--mermaid-titleColor',
  '--mermaid-edgeLabelBackground',
  '--mermaid-actorBkg',
  '--mermaid-actorBorder',
  '--mermaid-noteBkgColor',
  '--mermaid-noteTextColor',
  '--mermaid-noteBorderColor',
  '--mermaid-errorBkgColor',
  '--mermaid-errorTextColor',
  '--mermaid-fontFamily',
  '--mermaid-fontSize'
] as const;

export type KappaCssVariableKey = (typeof KAPPA_CSS_VARIABLE_KEYS)[number];

const KAPPA_FONT_FAMILY = "'Recursive Variable', ui-sans-serif, system-ui, sans-serif";

export const KAPPA_LIGHT_THEME_CONFIG: Readonly<MermaidConfig> = {
  theme: 'base',
  themeVariables: {
    actorBkg: '#dcf2e4',
    actorBorder: '#059669',
    arrowheadColor: '#059669',
    background: '#f7fbf8',
    clusterBkg: '#ebf4ee',
    clusterBorder: '#6ee7b7',
    darkMode: false,
    edgeLabelBackground: '#f7fbf8',
    errorBkgColor: '#fee2e2',
    errorTextColor: '#991b1b',
    fontFamily: KAPPA_FONT_FAMILY,
    fontSize: '15px',
    lineColor: '#047857',
    mainBkg: '#dcf2e4',
    nodeBorder: '#059669',
    nodeTextColor: '#064e3b',
    noteBkgColor: '#fef3c7',
    noteBorderColor: '#d97706',
    noteTextColor: '#78350f',
    primaryBorderColor: '#059669',
    primaryColor: '#dcf2e4',
    primaryTextColor: '#064e3b',
    secondaryBorderColor: '#10b981',
    secondaryColor: '#e6f4ec',
    secondaryTextColor: '#0a1f15',
    tertiaryBorderColor: '#34d399',
    tertiaryColor: '#f0f9f4',
    tertiaryTextColor: '#14532d',
    textColor: '#0a1f15',
    titleColor: '#064e3b'
  }
};

export const KAPPA_DARK_THEME_CONFIG: Readonly<MermaidConfig> = {
  theme: 'base',
  themeVariables: {
    actorBkg: '#132e23',
    actorBorder: '#10b981',
    arrowheadColor: '#34d399',
    background: '#0b1410',
    clusterBkg: '#101d17',
    clusterBorder: '#2c5241',
    darkMode: true,
    edgeLabelBackground: '#0b1410',
    errorBkgColor: '#451212',
    errorTextColor: '#fecaca',
    fontFamily: KAPPA_FONT_FAMILY,
    fontSize: '15px',
    lineColor: '#34d399',
    mainBkg: '#132e23',
    nodeBorder: '#10b981',
    nodeTextColor: '#ecfdf5',
    noteBkgColor: '#29200e',
    noteBorderColor: '#f59e0b',
    noteTextColor: '#fef3c7',
    primaryBorderColor: '#10b981',
    primaryColor: '#132e23',
    primaryTextColor: '#ecfdf5',
    secondaryBorderColor: '#34d399',
    secondaryColor: '#152820',
    secondaryTextColor: '#d1fae5',
    tertiaryBorderColor: '#059669',
    tertiaryColor: '#101d17',
    tertiaryTextColor: '#a7f3d0',
    textColor: '#ecfdf5',
    titleColor: '#ecfdf5'
  }
};

export const isKappaThemeName = (theme: unknown): theme is KappaThemeName =>
  theme === 'kappa' || theme === 'kappa-dark';

export const kappaVariantForMode = (dark: boolean): KappaThemeName =>
  dark ? 'kappa-dark' : 'kappa';

export const resolveKappaThemeConfig = (themeName: unknown): MermaidConfig | undefined => {
  if (themeName === 'kappa') {
    return {
      theme: KAPPA_LIGHT_THEME_CONFIG.theme,
      themeVariables: { ...KAPPA_LIGHT_THEME_CONFIG.themeVariables }
    };
  }
  if (themeName === 'kappa-dark') {
    return {
      theme: KAPPA_DARK_THEME_CONFIG.theme,
      themeVariables: { ...KAPPA_DARK_THEME_CONFIG.themeVariables }
    };
  }
  return undefined;
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Expands a Kappa theme preset (`kappa` / `kappa-dark`) into Mermaid's `base` theme
 * while keeping any explicit user `themeVariables` overrides intact.
 */
export const applyKappaThemeConfig = (config: MermaidConfig): MermaidConfig => {
  const preset = resolveKappaThemeConfig((config as { theme?: unknown }).theme);
  if (!preset) {
    return config;
  }
  const userVariables = isPlainObject(config.themeVariables) ? config.themeVariables : {};
  return {
    ...config,
    theme: preset.theme,
    themeVariables: {
      ...preset.themeVariables,
      ...userVariables
    }
  };
};
