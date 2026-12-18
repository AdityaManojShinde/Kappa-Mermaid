import { defaultState } from '#lib/constants.js';
import { CORE_DEFAULTS, INTEGRATOR_ONLY_KEYS } from '@mermaid-js/core/config';
import { get as lodashGet, isEqual } from 'lodash-es';
import type { MermaidConfig } from 'mermaid';
import { formatJSON } from './serde';

const PROTOTYPE_POLLUTION_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const LOCAL_ALLOWED_INTEGRATOR_KEYS = new Set(['limits', 'maxEdges', 'maxTextSize']);

export interface SanitizeConfigOptions {
  /** Allows resource limits (`limits`, `maxTextSize`, `maxEdges`) while still blocking XSS/pollution. */
  allowLimits?: boolean;
  /** Local edit mode inside Kappa: allows `limits` and safe `themeVariables` without blocking prompts. */
  local?: boolean;
}

const isPrototypePollutionKey = (key: string): boolean =>
  key.startsWith('__') || PROTOTYPE_POLLUTION_KEYS.has(key);

/**
 * Gets a list of paths that contain unsafe keys which might pose security risks.
 *
 * @param object - The object to check for unsafe keys.
 * @param unsafeKeys - List of unsafe keys.
 * @param path - The current path being checked (used for recursion).
 * @returns List of unsafe paths.
 */
function getUnsafePaths(object: object, unsafeKeys: string[], path: string[] = []) {
  const unsafePaths = new Array<string[]>();
  for (const key of unsafeKeys) {
    // Copied from mermaid's sanitize function in case there's non-enumerable keys
    if (Object.hasOwn(object, key)) {
      unsafePaths.push([...path, key]);
      continue;
    }
  }
  for (const key of Object.keys(object)) {
    const value = (object as Record<string, unknown>)[key];
    const currentPath = [...path, key];
    // Prototype pollution check.
    if (isPrototypePollutionKey(key)) {
      unsafePaths.push(currentPath);
      continue;
    }
    if (typeof value === 'object' && value !== null) {
      unsafePaths.push(...getUnsafePaths(value as object, unsafeKeys, currentPath));
    } else if (
      typeof value === 'string' &&
      // XSS prevention checks -- See mermaid `sanitize` function for reference.
      (value.includes('<') || value.includes('>') || value.includes('url(data:'))
    ) {
      unsafePaths.push(currentPath);
    }
  }
  return unsafePaths;
}

// Safe defaults for Mermaid core plus the plugins pre-registered in Mermaid Max
// (`@mermaid-js/plugin-html-labels` defaults to off; `@mermaid-js/plugin-interactions`
// defaults `foldToggle` to true).
const SAFE_CONFIG_DEFAULTS: Record<string, unknown> = {
  ...CORE_DEFAULTS,
  class: { ...(CORE_DEFAULTS as Record<string, object>).class, htmlLabels: false },
  flowchart: { ...(CORE_DEFAULTS as Record<string, object>).flowchart, htmlLabels: false },
  html: { labels: false },
  htmlLabels: false,
  interactions: { foldToggle: true }
};

/**
 * Finds unsafe paths in the config that differ from mermaid's own defaults.
 *
 * @param config - The Mermaid configuration to check.
 * @param options - Sanitization mode options (shared URL vs local user edits).
 * @returns List of unsafe paths.
 */
export const findUnsafeConfigPaths = (
  config: MermaidConfig,
  options?: SanitizeConfigOptions
): string[][] => {
  const allowLimits = Boolean(options?.local || options?.allowLimits);
  // Mermaid Max also reserves the HTML labels and interactions plugins' settings for the integrator.
  const baseSecureKeys = [...INTEGRATOR_ONLY_KEYS, 'html', 'htmlLabels', 'interactions'];
  const secureKeys = allowLimits
    ? baseSecureKeys.filter((key) => !LOCAL_ALLOWED_INTEGRATOR_KEYS.has(key))
    : baseSecureKeys;

  return getUnsafePaths(config, secureKeys).filter((path) => {
    return !isEqual(lodashGet(config, path), lodashGet(SAFE_CONFIG_DEFAULTS, path));
  });
};

/**
 * Deletes the given paths from the config, mutating it in place.
 *
 * @param config - The Mermaid configuration to strip.
 * @param paths - Paths to delete, as returned by {@link findUnsafeConfigPaths}.
 */
export const stripConfigPaths = (config: MermaidConfig, paths: string[][]): void => {
  for (const unsafePath of paths) {
    const pathToObject = [...unsafePath];
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- We know this exists since it was found in `findUnsafeConfigPaths`
    const lastKey = pathToObject.pop()!;
    const lastObject = (pathToObject.length === 0 ? config : lodashGet(config, pathToObject)) as
      Record<string, unknown> | undefined;
    if (!lastObject || typeof lastObject !== 'object') {
      continue;
    }
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- Copied from mermaid code
    delete lastObject[lastKey];
  }
};

export type Confirm = (message: string) => boolean;

const describePaths = (config: MermaidConfig, paths: string[][]): string =>
  paths
    .map((path) => `${JSON.stringify(path.join('.'))}: ${JSON.stringify(lodashGet(config, path))}`)
    .join(',\n');

const parseConfigInput = (
  config: string | MermaidConfig | undefined,
  fallbackJson?: string
): MermaidConfig => {
  if (typeof config === 'object' && config !== null) {
    return structuredClone(config);
  }
  if (typeof config === 'string') {
    return JSON.parse(config || fallbackJson || '{}') as MermaidConfig;
  }
  return fallbackJson ? (JSON.parse(fallbackJson) as MermaidConfig) : {};
};

/**
 * Asks the user for confirmation if the config contains settings that might
 * pose security risks, such as a relaxed `securityLevel`, and strips them
 * unless the user trusts the source.
 *
 * @param config - The Mermaid configuration to sanitize; empty means the default.
 * Links made by older editors and third-party tools hold it as an object
 * instead of a JSON string, so both are accepted.
 * @param confirm - Asks the user; returns true to strip the unsafe settings.
 * @param options - Optional sanitization options.
 * @returns The sanitized Mermaid configuration as a JSON string.
 * @throws If `config` is not valid JSON.
 */
export const sanitizeConfig = (
  config: string | MermaidConfig | undefined,
  confirm: Confirm,
  options?: SanitizeConfigOptions
): string => {
  const mermaidConfig =
    typeof config === 'object' && config !== null
      ? config
      : (JSON.parse(config || defaultState.mermaid) as MermaidConfig);
  const unsafePaths = findUnsafeConfigPaths(mermaidConfig, options);
  if (
    unsafePaths.length > 0 &&
    confirm(
      `Removing ${describePaths(mermaidConfig, unsafePaths)} from the config for safety.\nClick Cancel if you trust the source of this Diagram.`
    )
  ) {
    stripConfigPaths(mermaidConfig, unsafePaths);
  }
  return formatJSON(mermaidConfig);
};

/**
 * Non-interactive variant of `sanitizeConfig`: always strips unsafe settings
 * without asking the user. Used where a blocking confirm dialog is not an
 * option, such as the public /embed widget.
 *
 * @param config - The Mermaid configuration (JSON string or object).
 * @param options - Optional sanitization options.
 * @returns The sanitized Mermaid configuration object.
 */
export const silentlySanitizeConfig = (
  config: string | MermaidConfig | undefined,
  options?: SanitizeConfigOptions
): MermaidConfig => {
  let parsed: MermaidConfig = {};
  if (typeof config === 'string') {
    try {
      parsed = JSON.parse(config) as MermaidConfig;
    } catch {
      parsed = {};
    }
  } else if (config) {
    parsed = config;
  }
  stripConfigPaths(parsed, findUnsafeConfigPaths(parsed, options));
  return parsed;
};

/**
 * Sanitizes local user configuration edits inside Kappa: permits custom `limits`,
 * `maxTextSize`, `maxEdges`, and `themeVariables` while stripping prototype pollution
 * and XSS vectors (`<`, `>`, `url(data:`).
 */
export const sanitizeLocalConfig = (config: string | MermaidConfig | undefined): MermaidConfig => {
  try {
    const parsed = parseConfigInput(config);
    stripConfigPaths(parsed, findUnsafeConfigPaths(parsed, { allowLimits: true, local: true }));
    return parsed;
  } catch {
    return {};
  }
};

/** Whether a JSON config string holds unsafe settings; invalid JSON counts as safe. */
export const hasUnsafeConfig = (config: string, options?: SanitizeConfigOptions): boolean => {
  try {
    return findUnsafeConfigPaths(JSON.parse(config) as MermaidConfig, options).length > 0;
  } catch {
    return false;
  }
};

/** String-in, string-out {@link silentlySanitizeConfig}. */
export const stripUnsafeConfig = (config: string, options?: SanitizeConfigOptions): string =>
  formatJSON(silentlySanitizeConfig(config, options));

/** String-in, string-out {@link sanitizeLocalConfig}. */
export const stripUnsafeLocalConfig = (config: string): string =>
  formatJSON(sanitizeLocalConfig(config));
