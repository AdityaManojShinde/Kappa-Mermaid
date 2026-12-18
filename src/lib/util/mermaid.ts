import { MERMAID_LAYOUTS, MERMAID_THEMES } from '#lib/constants.js';
import { CORE_DEFAULTS } from '@mermaid-js/core/config';
import type { Limits } from '@mermaid-js/core/limits';
import { diagramData } from '@mermaid-js/examples';
import mermaid, { type MaxInitializeConfig } from '@mermaid-js/mermaid-max';
import type { MermaidConfig, RenderResult, TextRenderOptions, TextRenderResult } from 'mermaid';
import { getDefaultAsciiOptions, getEffectiveEngineLimits } from './engineSettings.svelte';

export { MERMAID_LAYOUTS };

// v13 embeds icons in the SVG, including exports. Load only the packs used by the diagram.
const solid = async () => (await import('@iconify-json/fa7-solid')).icons;
mermaid.registerIconPacks([
  { name: 'logos', loader: async () => (await import('@iconify-json/logos')).icons },
  {
    loader: async () => (await import('@iconify-json/material-icon-theme')).icons,
    name: 'material-icon-theme'
  },
  { loader: solid, name: 'fa' },
  { loader: solid, name: 'fas' },
  { loader: async () => (await import('@iconify-json/fa7-regular')).icons, name: 'far' },
  { loader: async () => (await import('@iconify-json/fa7-brands')).icons, name: 'fab' }
]);

export type CustomThemeResolver = (themeName: string) => MermaidConfig | undefined;

const customThemeResolvers = new Map<string, CustomThemeResolver>();

/**
 * Registers a custom Mermaid theme preset (such as `kappa` / `kappa-dark`) without creating
 * module import cycles between `mermaid.ts` and theme definition modules.
 */
export const registerCustomThemePreset = (name: string, resolver: CustomThemeResolver): void => {
  customThemeResolvers.set(name, resolver);
};

export const getRegisteredCustomThemeNames = (): string[] => [...customThemeResolvers.keys()];

export const getAvailableLayouts = (): readonly string[] => MERMAID_LAYOUTS;

export const getSupportedThemes = (): string[] => [
  ...new Set([...customThemeResolvers.keys(), ...MERMAID_THEMES])
];

export const resolveThemeConfig = (config: MermaidConfig = {}): MermaidConfig => {
  if (typeof config.theme !== 'string') {
    return config;
  }
  const resolver = customThemeResolvers.get(config.theme);
  if (!resolver) {
    return config;
  }
  const preset = resolver(config.theme);
  if (!preset) {
    return config;
  }
  const presetVars =
    typeof preset.themeVariables === 'object' && preset.themeVariables !== null
      ? (preset.themeVariables as Record<string, unknown>)
      : undefined;
  const userVars =
    typeof config.themeVariables === 'object' && config.themeVariables !== null
      ? (config.themeVariables as Record<string, unknown>)
      : undefined;
  return {
    ...config,
    ...preset,
    ...(presetVars || userVars ? { themeVariables: { ...presetVars, ...userVars } } : {})
  };
};

const buildLimitsConfig = (config?: MermaidConfig): MaxInitializeConfig => {
  const engineLimits = getEffectiveEngineLimits();
  const rawLimits = (config as { limits?: Partial<Limits> } | undefined)?.limits;
  const maxSourceLength =
    rawLimits?.maxSourceLength ?? config?.maxTextSize ?? engineLimits.maxSourceLength;
  const maxEdges = rawLimits?.maxEdges ?? config?.maxEdges ?? engineLimits.maxEdges;
  const maxNodes = rawLimits?.maxNodes ?? engineLimits.maxNodes;

  return {
    limits: {
      ...rawLimits,
      maxEdges,
      maxNodes,
      maxSourceLength
    },
    maxEdges,
    maxTextSize: maxSourceLength
  };
};

let lastLimitsKey = '';

const ensureInitializedLimits = (config?: MermaidConfig): MaxInitializeConfig => {
  const limitsConfig = buildLimitsConfig(config);
  const key = JSON.stringify(limitsConfig);
  if (key !== lastLimitsKey) {
    lastLimitsKey = key;
    mermaid.initialize(limitsConfig as MermaidConfig);
  }
  return limitsConfig;
};

const buildRenderConfig = (config: MermaidConfig = {}): MaxInitializeConfig => {
  const resolved = resolveThemeConfig(config);
  const { layout, ...rest } = resolved;
  const limitsConfig = ensureInitializedLimits(config);
  return {
    ...rest,
    ...(layout && layout !== 'default' ? { layout } : {}),
    ...limitsConfig
  };
};

export type AsciiRenderOptions = TextRenderOptions['ascii'];

export const render = (config: MermaidConfig, code: string, id: string): Promise<RenderResult> =>
  mermaid.render(id, code, { config: buildRenderConfig(config) });

export const renderText = (
  config: MermaidConfig,
  code: string,
  id: string,
  asciiOptions?: AsciiRenderOptions
): Promise<TextRenderResult> => {
  const defaults = getDefaultAsciiOptions();
  const rawMaxWidth = asciiOptions?.maxWidth ?? defaults.maxWidth;
  const normalizedMaxWidth =
    typeof rawMaxWidth === 'number' && rawMaxWidth >= 1 ? Math.floor(rawMaxWidth) : undefined;
  const mergedAscii: NonNullable<AsciiRenderOptions> = {
    charset: asciiOptions?.charset ?? defaults.charset,
    padding: asciiOptions?.padding ?? defaults.padding,
    ...(normalizedMaxWidth !== undefined ? { maxWidth: normalizedMaxWidth } : {})
  };
  return mermaid.render(id, code, {
    ascii: mergedAscii,
    config: buildRenderConfig(config),
    format: 'ascii',
    styled: false
  });
};

export const parse = (code: string, config?: MermaidConfig) => {
  ensureInitializedLimits(config);
  return mermaid.parse(code);
};

/** Warm mermaid's lazy-loaded chunk for this code's diagram type; result ignored. */
export const prefetchDiagram = async (code: string): Promise<void> => {
  ensureInitializedLimits();
  await mermaid.parse(code, { suppressErrors: true });
};

export const defaultTheme = CORE_DEFAULTS.theme ?? 'default';

/** Dark counterpart of a default theme: kappa/redux themes have -dark variants, anything else uses `dark`. */
export const darkVariantOf = (theme: string): string => {
  if (theme.includes('dark')) {
    return theme;
  }
  if (theme === 'kappa') {
    return 'kappa-dark';
  }
  return theme.startsWith('redux') ? theme.replace('redux', 'redux-dark') : 'dark';
};

const managedThemes = new Set([defaultTheme, darkVariantOf(defaultTheme)]);

/** Whether the editor may replace this theme (a missing theme counts as managed). */
export const isManagedTheme = (theme: unknown): boolean =>
  theme === undefined || (typeof theme === 'string' && managedThemes.has(theme));

type DiagramDefinition = (typeof diagramData)[number];

export type SampleExample = DiagramDefinition['examples'][number];

const isValidDiagram = (diagram: DiagramDefinition): diagram is Required<DiagramDefinition> => {
  return Boolean(diagram.name && diagram.examples && diagram.examples.length > 0);
};

export const getSampleDiagrams = (): Record<string, SampleExample[]> => {
  const samples: Record<string, SampleExample[]> = {};
  for (const diagram of diagramData.filter((d) => isValidDiagram(d))) {
    // The default example comes first, so it is loaded when clicking the
    // diagram name and shown at the top of the example dropdown.
    samples[diagram.name.replace(/ (Diagram|Chart|Graph)/, '')] = [...diagram.examples].sort(
      (a, b) => Number(b.isDefault ?? false) - Number(a.isDefault ?? false)
    );
  }
  // @mermaid-js/examples 13.0.0 omits Swimlane; ??= yields once a newer catalog ships it.
  samples.Swimlane ??= [
    {
      code: `swimlane-beta LR
  subgraph Customer
    Order[Place order]
    Receive[Receive parcel]
  end
  subgraph Warehouse
    Pack[Pack items]
    Ship[Ship parcel]
  end
  Order --> Pack --> Ship --> Receive`,
      isDefault: true,
      title: 'Order fulfillment'
    }
  ];
  return samples;
};
