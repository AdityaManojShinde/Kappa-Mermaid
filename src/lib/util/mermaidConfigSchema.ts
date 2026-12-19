import { KAPPA_THEMES, MERMAID_LAYOUTS, MERMAID_LOOKS, MERMAID_THEMES } from '#lib/constants.js';
import { CORE_DEFAULTS, KEY_TREE, type KeyTree } from '@mermaid-js/core/config';
import { THEME_VARIABLE_TABLE } from '@mermaid-js/core/theme';

export const MERMAID_CONFIG_SCHEMA_URI = 'kappa://schemas/mermaid-config.json';

export interface JsonSchemaObject {
  $id?: string;
  $schema?: string;
  additionalProperties?: boolean | JsonSchemaObject;
  anyOf?: JsonSchemaObject[];
  default?: unknown;
  description?: string;
  enum?: readonly unknown[];
  items?: JsonSchemaObject;
  minimum?: number;
  oneOf?: JsonSchemaObject[];
  properties?: Record<string, JsonSchemaObject>;
  title?: string;
  type?: string | readonly string[];
}

const ALL_THEME_ENUM = [
  ...KAPPA_THEMES,
  ...MERMAID_THEMES,
  'base',
  'classic',
  'classic-dark',
  'auto',
  'null'
] as const;

const DIAGRAM_THEME_ENUM = [...KAPPA_THEMES, ...MERMAID_THEMES, 'base', 'null'] as const;

const CURVE_ENUM = [
  'basis',
  'bumpX',
  'bumpY',
  'cardinal',
  'catmullRom',
  'linear',
  'monotoneX',
  'monotoneY',
  'natural',
  'step',
  'stepAfter',
  'stepBefore',
  'rounded'
] as const;

const GROUP_TITLE_POSITIONS = [
  'top-left',
  'top-center',
  'top-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
  'auto'
] as const;

const LAYOUT_SUGGESTIONS = [
  ...MERMAID_LAYOUTS,
  'dagre',
  'elk.layered',
  'elk.mrtree',
  'elk.stress',
  'elk.force',
  'swimlane',
  'tree'
] as const;

const KNOWN_SCALAR_PROPERTIES: Record<string, JsonSchemaObject> = {
  activationWidth: { minimum: 0, type: 'number' },
  actorFontFamily: { type: 'string' },
  actorFontSize: { type: ['string', 'number'] },
  actorFontWeight: { type: ['string', 'number'] },
  actorMargin: { minimum: 0, type: 'number' },
  arrowMarkerAbsolute: { type: 'boolean' },
  automaticLaneOrdering: { type: 'boolean' },
  axisFormat: { type: 'string' },
  barGap: { minimum: 0, type: 'number' },
  barHeight: { minimum: 0, type: 'number' },
  bitOrder: { enum: ['lsb', 'msb'], type: 'string' },
  bitWidth: { minimum: 1, type: 'number' },
  bitsPerRow: { minimum: 1, type: 'integer' },
  bottomMarginAdj: { minimum: 0, type: 'number' },
  boxMargin: { minimum: 0, type: 'number' },
  boxTextMargin: { minimum: 0, type: 'number' },
  chartHeight: { minimum: 1, type: 'number' },
  chartOrientation: { enum: ['vertical', 'horizontal'], type: 'string' },
  chartWidth: { minimum: 1, type: 'number' },
  collapseDepth: { minimum: 0, type: 'integer' },
  colorScheme: { enum: ['role', 'rotate'], type: 'string' },
  compactMode: { type: 'boolean' },
  curve: {
    description: 'How edges are drawn between route points.',
    enum: CURVE_ENUM,
    type: 'string'
  },
  diagramMarginX: { minimum: 0, type: 'number' },
  diagramMarginY: { minimum: 0, type: 'number' },
  diagramPadding: { minimum: 0, type: 'number' },
  displayMode: { type: 'string' },
  donutHole: { minimum: 0, type: 'number' },
  fontFamily: { type: 'string' },
  fontSize: { minimum: 1, type: 'number' },
  forceMenus: { type: 'boolean' },
  groupTitlePosition: {
    description: 'Placement of group/subgraph titles inside their frame.',
    enum: GROUP_TITLE_POSITIONS,
    type: 'string'
  },
  height: { minimum: 1, type: 'number' },
  hideEmptyMembersBox: { type: 'boolean' },
  hideUnusedParticipants: { type: 'boolean' },
  hierarchicalNamespaces: { type: 'boolean' },
  highlightSlice: { type: 'boolean' },
  ignoreCrossLaneEdges: { type: 'boolean' },
  inheritDir: { type: 'boolean' },
  layout: {
    anyOf: [{ enum: LAYOUT_SUGGESTIONS }, { type: 'string' }],
    description: 'Layout engine algorithm for this diagram section.'
  },
  layoutDirection: { enum: ['TB', 'BT', 'LR', 'RL'], type: 'string' },
  legendPosition: { type: 'string' },
  lineHops: {
    description: 'Draws edge crossings as arcs or line breaks.',
    oneOf: [{ type: 'boolean' }, { enum: ['arc', 'gap'], type: 'string' }]
  },
  look: {
    description: 'Visual drawing look (`classic`, `handDrawn`, or `neo`).',
    enum: MERMAID_LOOKS.concat('neo' as never),
    type: 'string'
  },
  mainBranchName: { type: 'string' },
  markdownAlwaysOn: { type: 'boolean' },
  maxLabelWidth: { minimum: 1, type: 'number' },
  maxNodeWidth: { minimum: 1, type: 'number' },
  maxValueWidth: { minimum: 1, type: 'number' },
  messageAlign: { enum: ['left', 'center', 'right'], type: 'string' },
  messageFontFamily: { type: 'string' },
  messageFontSize: { type: ['string', 'number'] },
  messageFontWeight: { type: ['string', 'number'] },
  messageMargin: { minimum: 0, type: 'number' },
  minEntityHeight: { minimum: 1, type: 'number' },
  minEntityWidth: { minimum: 1, type: 'number' },
  minNodeWidth: { minimum: 1, type: 'number' },
  mirrorActors: { type: 'boolean' },
  nodeSpacing: { minimum: 0, type: 'number' },
  noteAlign: { enum: ['left', 'center', 'right'], type: 'string' },
  noteFontFamily: { type: 'string' },
  noteFontSize: { type: ['string', 'number'] },
  noteFontWeight: { type: ['string', 'number'] },
  noteMargin: { minimum: 0, type: 'number' },
  optimizeRanksByCrossings: { type: 'boolean' },
  padding: { minimum: 0, type: 'number' },
  parallelCommits: { type: 'boolean' },
  rankSpacing: { minimum: 0, type: 'number' },
  rightAngles: { type: 'boolean' },
  rotateCommitLabel: { type: 'boolean' },
  rowHeight: { minimum: 1, type: 'number' },
  showBits: { type: 'boolean' },
  showBranches: { type: 'boolean' },
  showCommitLabel: { type: 'boolean' },
  showDataLabel: { type: 'boolean' },
  showGrid: { type: 'boolean' },
  showIcons: { type: 'boolean' },
  showLegend: { type: 'boolean' },
  showSequenceNumbers: { type: 'boolean' },
  showTitle: { type: 'boolean' },
  showValues: { type: 'boolean' },
  stepDuration: { minimum: 0, type: 'number' },
  stepNumbers: { type: 'boolean' },
  textHeight: { minimum: 1, type: 'number' },
  textPosition: { minimum: 0, type: 'number' },
  theme: {
    description: 'Diagram color theme preset.',
    enum: DIAGRAM_THEME_ENUM,
    type: 'string'
  },
  titleTopMargin: { minimum: 0, type: 'number' },
  topAxis: { type: 'boolean' },
  useMaxWidth: { type: 'boolean' },
  useWidth: { minimum: 1, type: 'number' },
  width: { minimum: 1, type: 'number' },
  wrap: { type: 'boolean' },
  wrapPadding: { minimum: 0, type: 'number' },
  wrappingWidth: { minimum: 1, type: 'number' }
};

const inferSchemaFromDefault = (value: unknown): JsonSchemaObject => {
  if (typeof value === 'boolean') {
    return { default: value, type: 'boolean' };
  }
  if (typeof value === 'number') {
    return { default: value, type: Number.isInteger(value) ? 'integer' : 'number' };
  }
  if (typeof value === 'string') {
    return { default: value, type: 'string' };
  }
  if (Array.isArray(value)) {
    return { default: [...value], type: 'array' };
  }
  return { type: ['string', 'number', 'boolean', 'object', 'array'] };
};

const buildTreeSectionSchema = (
  node: KeyTree,
  sectionDefaults?: Record<string, unknown>
): JsonSchemaObject => {
  if (typeof node !== 'object' || node === null) {
    return { additionalProperties: true, type: 'object' };
  }
  const properties: Record<string, JsonSchemaObject> = {};
  for (const key of Object.keys(node).sort()) {
    const child = node[key];
    if (child === 'removed' || child === 'moved') {
      continue;
    }
    const defaultVal = sectionDefaults?.[key];
    if (typeof child === 'object' && child !== null) {
      properties[key] = buildTreeSectionSchema(
        child,
        typeof defaultVal === 'object' && defaultVal !== null
          ? (defaultVal as Record<string, unknown>)
          : undefined
      );
      continue;
    }
    const known = KNOWN_SCALAR_PROPERTIES[key];
    if (known) {
      properties[key] = defaultVal !== undefined ? { ...known, default: defaultVal } : { ...known };
    } else if (defaultVal !== undefined) {
      properties[key] = inferSchemaFromDefault(defaultVal);
    } else if (child === 'open') {
      properties[key] = { type: ['string', 'number', 'boolean', 'object', 'array'] };
    } else {
      properties[key] = { type: ['string', 'number', 'boolean'] };
    }
  }
  return {
    additionalProperties: true,
    properties,
    type: 'object'
  };
};

const buildThemeVariablesSchema = (): JsonSchemaObject => {
  const properties: Record<string, JsonSchemaObject> = {};
  const kindTypeMap: Record<string, string | readonly string[]> = {
    color: 'string',
    filter: 'string',
    flag: 'boolean',
    font: 'string',
    length: ['string', 'number'],
    opacity: ['string', 'number'],
    padding: ['string', 'number'],
    palette: ['array', 'string'],
    weight: ['string', 'number']
  };
  for (const key of Object.keys(THEME_VARIABLE_TABLE).sort()) {
    const entry = THEME_VARIABLE_TABLE[key];
    const mappedType = kindTypeMap[entry.kind] ?? ['string', 'number', 'boolean'];
    properties[key] = {
      description: `Mermaid v13 theme variable (--mermaid-${key}, kind: ${entry.kind}).`,
      type: mappedType
    };
  }
  properties.darkMode = {
    description: 'Hint whether derived colors target dark backgrounds.',
    type: 'boolean'
  };
  return {
    additionalProperties: { type: ['string', 'number', 'boolean', 'array'] },
    description: 'Custom Mermaid v13 theme variables mapped to --mermaid-* CSS custom properties.',
    properties,
    type: 'object'
  };
};

export const buildMermaidConfigSchema = (): JsonSchemaObject => {
  const defaults = CORE_DEFAULTS as Record<string, unknown>;
  const tree = KEY_TREE as Record<string, KeyTree | 0 | 'open' | 'removed' | 'moved'>;

  const properties: Record<string, JsonSchemaObject> = {};

  for (const [sectionKey, node] of Object.entries(tree)) {
    if (typeof node === 'object' && node !== null && sectionKey !== 'ascii') {
      const sectionDefault =
        typeof defaults[sectionKey] === 'object' && defaults[sectionKey] !== null
          ? (defaults[sectionKey] as Record<string, unknown>)
          : undefined;
      properties[sectionKey] = {
        ...buildTreeSectionSchema(node, sectionDefault),
        description: `Configuration options specific to ${sectionKey} diagrams.`
      };
    }
  }

  const topLevelOverrides: Record<string, JsonSchemaObject> = {
    altFontFamily: {
      description: 'Fallback font family stack for rendered diagrams.',
      type: 'string'
    },
    arrowMarkerAbsolute: {
      default: defaults.arrowMarkerAbsolute ?? false,
      description: 'Use absolute URLs instead of fragment anchors for SVG arrow markers.',
      type: 'boolean'
    },
    ascii: {
      additionalProperties: false,
      description: 'Mermaid v13 native ASCII/Unicode text output settings (format: "ascii").',
      properties: {
        charset: {
          default: 'unicode',
          description: 'Box-drawing glyph set (`unicode` or pure `ascii`).',
          enum: ['unicode', 'ascii'],
          type: 'string'
        },
        maxWidth: {
          description: 'Target column width before tightening or turning LR into TB.',
          minimum: 1,
          type: 'integer'
        },
        padding: {
          default: 'compact',
          description: 'Cell padding preset (`compact` or `roomy`).',
          enum: ['compact', 'roomy'],
          type: 'string'
        }
      },
      type: 'object'
    },
    curve: {
      description: 'Default edge curve interpolation across graph diagrams.',
      enum: CURVE_ENUM,
      type: 'string'
    },
    darkMode: {
      default: defaults.darkMode ?? false,
      description: 'Signals dark mode for themes that derive dark surfaces.',
      type: 'boolean'
    },
    deterministicIDSeed: {
      description: 'Optional static seed used when deterministicIds is enabled.',
      type: 'string'
    },
    deterministicIds: {
      default: defaults.deterministicIds ?? false,
      description: 'Generate deterministic element IDs in rendered SVG output.',
      type: 'boolean'
    },
    elk: {
      additionalProperties: true,
      description: 'Options forwarded to the @mermaid-js/layout-elk layout engine.',
      type: 'object'
    },
    fontFamily: {
      default: defaults.fontFamily,
      description: 'Primary CSS font-family stack for rendered diagrams.',
      type: 'string'
    },
    fontSize: {
      description: 'Base font size in px.',
      minimum: 1,
      type: 'number'
    },
    forceLegacyMathML: {
      default: defaults.forceLegacyMathML ?? false,
      description: 'Force KaTeX legacy rendering for math expressions.',
      type: 'boolean'
    },
    grid: {
      additionalProperties: true,
      description: 'Options forwarded to the @mermaid-js/layout-grid layout engine.',
      type: 'object'
    },
    groupTitlePosition: {
      description: 'Default placement of group/subgraph titles inside their frame.',
      enum: GROUP_TITLE_POSITIONS,
      type: 'string'
    },
    handDrawn: {
      default: false,
      description: 'Enable @mermaid-js/plugin-hand-drawn sketchy rendering.',
      type: 'boolean'
    },
    handDrawnSeed: {
      description: 'Deterministic seed for @mermaid-js/plugin-hand-drawn.',
      minimum: 0,
      type: 'integer'
    },
    html: {
      additionalProperties: false,
      description: 'HTML label plugin settings (@mermaid-js/plugin-html-labels).',
      properties: {
        labels: { default: false, type: 'boolean' }
      },
      type: 'object'
    },
    htmlLabels: {
      default: false,
      description: 'Alias for html.labels.',
      type: 'boolean'
    },
    imageLabels: {
      default: defaults.imageLabels ?? false,
      description: 'Render <img> tags inside labels as SVG <image> elements.',
      type: 'boolean'
    },
    interactions: {
      additionalProperties: false,
      description: 'Interactions plugin settings (@mermaid-js/plugin-interactions).',
      properties: {
        foldToggle: { default: true, type: 'boolean' }
      },
      type: 'object'
    },
    layout: {
      anyOf: [{ enum: LAYOUT_SUGGESTIONS }, { type: 'string' }],
      default: defaults.layout ?? 'layered',
      description:
        'Layout engine algorithm (`layered`, `elk`, `tidy-tree`, `grid`, or `default` for per-diagram auto).'
    },
    legacyMathML: {
      default: defaults.legacyMathML ?? false,
      description: 'Allow KaTeX fallback when browser MathML is unavailable.',
      type: 'boolean'
    },
    limits: {
      additionalProperties: false,
      description: 'Resource safety caps configured by Kappa Engine Settings or local config.',
      properties: {
        maxDepth: { minimum: 1, type: 'integer' },
        maxEdges: { minimum: 1, type: 'integer' },
        maxLayoutWork: { minimum: 1, type: 'integer' },
        maxNodes: { minimum: 1, type: 'integer' },
        maxOutputLength: { minimum: 1, type: 'integer' },
        maxSourceLength: { minimum: 1, type: 'integer' }
      },
      type: 'object'
    },
    lineHops: {
      default: defaults.lineHops ?? false,
      description: 'Draw edge crossings as small arcs (`arc`/`true`) or gaps (`gap`).',
      oneOf: [{ type: 'boolean' }, { enum: ['arc', 'gap'], type: 'string' }]
    },
    logLevel: {
      default: defaults.logLevel ?? 5,
      description: 'Mermaid logger verbosity.',
      enum: ['trace', 0, 'debug', 1, 'info', 2, 'warn', 3, 'error', 4, 'fatal', 5]
    },
    look: {
      description: 'Visual drawing look (`classic`, `handDrawn`, or `neo`).',
      enum: ['classic', 'handDrawn', 'neo'],
      type: 'string'
    },
    markdownAlwaysOn: {
      default: defaults.markdownAlwaysOn ?? false,
      description: 'Parse all diagram labels as Markdown without backtick string quoting.',
      type: 'boolean'
    },
    markdownAutoWrap: {
      default: defaults.markdownAutoWrap ?? true,
      description: 'Automatically wrap Markdown text labels.',
      type: 'boolean'
    },
    maxEdges: {
      default: defaults.maxEdges ?? 5_000,
      description: 'Maximum number of edges allowed in a graph.',
      minimum: 1,
      type: 'integer'
    },
    maxTextSize: {
      default: defaults.maxTextSize ?? 50_000,
      description: 'Maximum allowed diagram source text length.',
      minimum: 1,
      type: 'integer'
    },
    secure: {
      default: Array.isArray(defaults.secure) ? [...defaults.secure] : [],
      description: 'Config keys restricted from diagram-text overrides.',
      items: { type: 'string' },
      type: 'array'
    },
    securityLevel: {
      default: defaults.securityLevel ?? 'strict',
      description: 'Trust level applied to diagram links and interactive features.',
      enum: ['strict', 'loose', 'stricter', 'antiscript', 'sandbox'],
      type: 'string'
    },
    startOnLoad: {
      default: defaults.startOnLoad ?? false,
      description: 'Automatically render diagrams on page load.',
      type: 'boolean'
    },
    suppressErrorRendering: {
      default: defaults.suppressErrorRendering ?? false,
      description: 'Suppress inserting Mermaid syntax error SVGs into the DOM.',
      type: 'boolean'
    },
    theme: {
      default: defaults.theme ?? 'default',
      description:
        'Active diagram theme (including Kappa `kappa` / `kappa-dark` and Mermaid v13 themes).',
      enum: ALL_THEME_ENUM,
      type: 'string'
    },
    themeCSS: {
      description:
        'Optional CSS overrides (deprecated in v13 in favor of `themeVariables` and `--mermaid-*` CSS variables).',
      type: 'string'
    },
    themeVariables: buildThemeVariablesSchema(),
    tidyTree: {
      additionalProperties: true,
      description: 'Options forwarded to the @mermaid-js/layout-tidy-tree layout engine.',
      type: 'object'
    },
    wrap: {
      description: 'Enable wrapping for diagram messages and labels.',
      type: 'boolean'
    }
  };

  Object.assign(properties, topLevelOverrides);

  const sortedProperties = Object.fromEntries(
    Object.keys(properties)
      .sort()
      .map((key) => [key, properties[key]])
  );

  return {
    $id: MERMAID_CONFIG_SCHEMA_URI,
    $schema: 'http://json-schema.org/draft-07/schema#',
    additionalProperties: true,
    description: 'Local offline JSON Schema for Mermaid v13 and Kappa Studio configuration.',
    properties: sortedProperties,
    title: 'Mermaid v13 Configuration',
    type: 'object'
  };
};

export const mermaidConfigJsonSchema: JsonSchemaObject = buildMermaidConfigSchema();

export const getMermaidMonacoSchemas = () => [
  {
    fileMatch: ['internal://config.json'],
    schema: mermaidConfigJsonSchema,
    uri: MERMAID_CONFIG_SCHEMA_URI
  }
];
