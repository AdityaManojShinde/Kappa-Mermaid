<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js';
  import * as Dialog from '#lib/components/ui/dialog/index.js';
  import { Input } from '#lib/components/ui/input/index.js';
  import { TID } from '#lib/constants.js';
  import {
    KAPPA_CSS_VARIABLE_KEYS,
    KAPPA_DARK_THEME_CONFIG,
    KAPPA_LIGHT_THEME_CONFIG
  } from '#lib/util/kappaThemes.js';
  import { notify } from '#lib/util/notify.js';
  import { formatJSON } from '#lib/util/serde.js';
  import { inputState, updateConfig } from '#lib/util/state.svelte.js';
  import PaletteIcon from 'lucide-svelte/icons/palette';
  import RotateCcwIcon from 'lucide-svelte/icons/rotate-ccw';
  import { mode } from 'mode-watcher';

  interface Props {
    onOpenChange?: (open: boolean) => void;
    open?: boolean;
  }

  let { onOpenChange, open = $bindable(false) }: Props = $props();

  const COLOR_FIELDS = [
    { key: 'primaryColor', label: 'Primary Fill' },
    { key: 'primaryTextColor', label: 'Primary Text' },
    { key: 'primaryBorderColor', label: 'Primary Border' },
    { key: 'secondaryColor', label: 'Secondary Fill' },
    { key: 'tertiaryColor', label: 'Tertiary Fill' },
    { key: 'background', label: 'Canvas Background' },
    { key: 'lineColor', label: 'Edge / Line Color' },
    { key: 'textColor', label: 'Body Text' },
    { key: 'clusterBkg', label: 'Subgraph Fill' },
    { key: 'clusterBorder', label: 'Subgraph Border' },
    { key: 'noteBkgColor', label: 'Note Fill' },
    { key: 'noteBorderColor', label: 'Note Border' }
  ] as const;

  const FONT_PRESETS = [
    { label: 'Recursive', value: "'Recursive Variable', ui-sans-serif, system-ui, sans-serif" },
    { label: 'System Sans', value: 'ui-sans-serif, system-ui, -apple-system, sans-serif' },
    { label: 'Monospace', value: 'ui-monospace, SFMono-Regular, Menlo, monospace' }
  ] as const;

  const getDefaultThemeVars = (): Record<string, string> => {
    const source =
      mode.current === 'dark'
        ? KAPPA_DARK_THEME_CONFIG.themeVariables
        : KAPPA_LIGHT_THEME_CONFIG.themeVariables;
    const result: Record<string, string> = {};
    if (source && typeof source === 'object') {
      for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
        if (typeof value === 'string') {
          result[key] = value;
        }
      }
    }
    return result;
  };

  const readConfigObject = (): Record<string, unknown> => {
    try {
      const parsed = JSON.parse(inputState.mermaid || '{}') as unknown;
      return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  };

  let draftVars = $state<Record<string, string>>(getDefaultThemeVars());
  let appliedOnSave = false;

  const syncFromConfig = () => {
    const defaults = getDefaultThemeVars();
    const cfg = readConfigObject();
    const existing =
      typeof cfg.themeVariables === 'object' && cfg.themeVariables !== null
        ? (cfg.themeVariables as Record<string, unknown>)
        : {};
    const merged: Record<string, string> = { ...defaults };
    for (const [key, value] of Object.entries(existing)) {
      if (typeof value === 'string' || typeof value === 'number') {
        merged[key] = String(value);
      }
    }
    draftVars = merged;
  };

  const toColorPickerValue = (value: string | undefined, fallback = '#10b981'): string =>
    value && /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim() : fallback;

  const applyLiveCssVariables = (vars: Record<string, string>) => {
    if (typeof document === 'undefined') {
      return;
    }
    const svgs = document.querySelectorAll<SVGElement>('#container svg');
    for (const svg of svgs) {
      for (const cssKey of KAPPA_CSS_VARIABLE_KEYS) {
        const varName = cssKey.slice('--mermaid-'.length);
        const value = vars[varName];
        if (value) {
          svg.style.setProperty(cssKey, value);
        }
      }
    }
  };

  const clearLiveCssVariables = () => {
    if (typeof document === 'undefined') {
      return;
    }
    const svgs = document.querySelectorAll<SVGElement>('#container svg');
    for (const svg of svgs) {
      for (const cssKey of KAPPA_CSS_VARIABLE_KEYS) {
        svg.style.removeProperty(cssKey);
      }
    }
  };

  $effect(() => {
    if (open) {
      appliedOnSave = false;
      syncFromConfig();
    }
  });

  $effect(() => {
    if (open) {
      applyLiveCssVariables(draftVars);
    }
  });

  const updateVar = (key: string, value: string) => {
    draftVars = {
      ...draftVars,
      [key]: value
    };
  };

  const handleApply = () => {
    const cfg = readConfigObject();
    const existingTheme = typeof cfg.theme === 'string' ? cfg.theme : undefined;
    const nextTheme =
      existingTheme === 'kappa' || existingTheme === 'kappa-dark' || existingTheme === 'base'
        ? existingTheme
        : 'base';

    const existingVars =
      typeof cfg.themeVariables === 'object' && cfg.themeVariables !== null
        ? (cfg.themeVariables as Record<string, unknown>)
        : {};

    const nextConfig: Record<string, unknown> = {
      ...cfg,
      theme: nextTheme,
      themeVariables: {
        ...existingVars,
        ...draftVars
      }
    };
    appliedOnSave = true;
    updateConfig(formatJSON(nextConfig));
    notify('Applied theme variables to diagram config');
    open = false;
    onOpenChange?.(false);
  };

  const handleReset = () => {
    const defaults = getDefaultThemeVars();
    draftVars = defaults;
    clearLiveCssVariables();
    const cfg = readConfigObject();
    if ('themeVariables' in cfg) {
      const rest = { ...cfg };
      delete rest.themeVariables;
      updateConfig(formatJSON(rest));
      notify('Reset theme variables');
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !appliedOnSave) {
      clearLiveCssVariables();
    }
    open = nextOpen;
    onOpenChange?.(nextOpen);
  };
</script>

<Dialog.Root {open} onOpenChange={handleOpenChange}>
  <Dialog.Content class="max-h-[85vh] max-w-2xl overflow-y-auto" data-testid={TID.themeTunerDialog}>
    <Dialog.Header>
      <Dialog.Title class="flex items-center gap-2">
        <PaletteIcon class="size-5 text-accent" />
        Live Theme Tuner
      </Dialog.Title>
      <Dialog.Description>
        Adjust Mermaid v13 <code class="font-mono text-xs">--mermaid-*</code> tokens with instant canvas
        preview, then apply to your diagram config.
      </Dialog.Description>
    </Dialog.Header>

    <div class="grid gap-4 py-2">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {#each COLOR_FIELDS as field (field.key)}
          <label
            class="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
            <span class="text-xs font-medium text-foreground">{field.label}</span>
            <div class="flex items-center gap-1.5">
              <input
                type="color"
                aria-label="{field.label} picker"
                class="h-7 w-7 cursor-pointer rounded border border-border bg-transparent p-0.5"
                value={toColorPickerValue(draftVars[field.key])}
                oninput={(event) => updateVar(field.key, event.currentTarget.value)} />
              <Input
                type="text"
                class="h-7 w-24 font-mono text-xs"
                value={draftVars[field.key] ?? ''}
                oninput={(event) => updateVar(field.key, event.currentTarget.value)} />
            </div>
          </label>
        {/each}
      </div>

      <div class="grid gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-3">
        <div class="sm:col-span-2">
          <label class="flex flex-col gap-1 text-xs font-medium text-foreground">
            <span>Font Family</span>
            <Input
              type="text"
              class="h-8 font-mono text-xs"
              value={draftVars.fontFamily ?? ''}
              oninput={(event) => updateVar('fontFamily', event.currentTarget.value)} />
          </label>
          <div class="mt-1.5 flex flex-wrap gap-1.5">
            {#each FONT_PRESETS as preset (preset.label)}
              <button
                type="button"
                class="rounded border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground hover:border-accent hover:text-foreground"
                onclick={() => updateVar('fontFamily', preset.value)}>
                {preset.label}
              </button>
            {/each}
          </div>
        </div>
        <label class="flex flex-col gap-1 text-xs font-medium text-foreground">
          <span>Font Size</span>
          <Input
            type="text"
            class="h-8 font-mono text-xs"
            placeholder="15px"
            value={draftVars.fontSize ?? ''}
            oninput={(event) => updateVar('fontSize', event.currentTarget.value)} />
        </label>
      </div>

      <p class="text-[11px] text-muted-foreground">
        Synced across {KAPPA_CSS_VARIABLE_KEYS.length} Mermaid v13 CSS custom properties (<code
          class="font-mono">
          --mermaid-*
        </code>).
      </p>
    </div>

    <Dialog.Footer class="flex flex-wrap justify-between gap-2 sm:justify-between">
      <Button
        variant="outline"
        size="sm"
        data-testid={TID.themeTunerResetButton}
        onclick={handleReset}>
        <RotateCcwIcon class="size-4" />
        Reset
      </Button>
      <div class="flex items-center gap-2">
        <Button variant="ghost" size="sm" onclick={() => handleOpenChange(false)}>Cancel</Button>
        <Button
          variant="default"
          size="sm"
          data-testid={TID.themeTunerApplyButton}
          onclick={handleApply}>
          Apply to Config
        </Button>
      </div>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
