<script lang="ts">
  import type { PreviewMode } from '#lib/components/View.svelte';
  import ThemeTunerDialog from '#lib/components/ThemeTunerDialog.svelte';
  import { Button } from '#lib/components/ui/button/index.js';
  import { KAPPA_THEMES, MERMAID_LAYOUTS, MERMAID_THEMES, TID } from '#lib/constants.js';
  import { formatJSON } from '#lib/util/serde.js';
  import { inputState, updateCodeStore, updateConfig } from '#lib/util/state.svelte.js';
  import CodeIcon from 'lucide-svelte/icons/code';
  import EyeIcon from 'lucide-svelte/icons/eye';
  import PaletteIcon from 'lucide-svelte/icons/palette';
  import SparklesIcon from 'lucide-svelte/icons/sparkles';
  import TerminalIcon from 'lucide-svelte/icons/terminal';

  interface Props {
    onPreviewModeChange?: (mode: PreviewMode) => void;
    previewMode?: PreviewMode;
  }

  let { onPreviewModeChange, previewMode = $bindable<PreviewMode>('svg') }: Props = $props();

  let isTunerOpen = $state(false);

  const THEME_LABELS: Record<string, string> = {
    base: 'Base (Custom)',
    dark: 'Dark',
    default: 'Default',
    forest: 'Forest',
    kappa: 'Kappa Emerald',
    'kappa-dark': 'Kappa Dark',
    neo: 'Neo',
    'neo-dark': 'Neo Dark',
    neutral: 'Neutral',
    redux: 'Redux',
    'redux-color': 'Redux Color',
    'redux-dark': 'Redux Dark',
    'redux-dark-color': 'Redux Dark Color'
  };

  const LAYOUT_LABELS: Record<string, string> = {
    default: 'Layout: Auto',
    elk: 'Layout: ELK',
    grid: 'Layout: Grid',
    layered: 'Layout: Layered',
    'tidy-tree': 'Layout: Tidy Tree'
  };

  const parsedConfig = $derived.by<Record<string, unknown>>(() => {
    try {
      const parsed = JSON.parse(inputState.mermaid || '{}') as unknown;
      return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  });

  const activeTheme = $derived(typeof parsedConfig.theme === 'string' ? parsedConfig.theme : '');
  const activeLayout = $derived(
    typeof parsedConfig.layout === 'string' ? parsedConfig.layout : 'default'
  );
  const isHandDrawn = $derived(
    Boolean(
      inputState.rough || parsedConfig.handDrawn === true || parsedConfig.look === 'handDrawn'
    )
  );

  const themeOptions = $derived.by(() => {
    const baseList = [...KAPPA_THEMES, ...MERMAID_THEMES];
    return activeTheme && !baseList.includes(activeTheme as (typeof baseList)[number])
      ? [...baseList, activeTheme]
      : baseList;
  });

  const handleThemeChange = (nextTheme: string) => {
    const nextConfig = { ...parsedConfig };
    if (!nextTheme) {
      delete nextConfig.theme;
    } else {
      nextConfig.theme = nextTheme;
    }
    updateConfig(formatJSON(nextConfig));
  };

  const handleLayoutChange = (nextLayout: string) => {
    const nextConfig = { ...parsedConfig };
    if (!nextLayout || nextLayout === 'default') {
      delete nextConfig.layout;
    } else {
      nextConfig.layout = nextLayout;
    }
    updateConfig(formatJSON(nextConfig));
  };

  const toggleLook = () => {
    const nextHandDrawn = !isHandDrawn;
    const nextConfig = {
      ...parsedConfig,
      handDrawn: nextHandDrawn,
      look: nextHandDrawn ? 'handDrawn' : 'classic'
    };
    updateCodeStore({
      mermaid: formatJSON(nextConfig),
      rough: nextHandDrawn
    });
  };

  const setPreviewMode = (nextMode: PreviewMode) => {
    previewMode = nextMode;
    onPreviewModeChange?.(nextMode);
  };
</script>

<div
  class="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-muted/95 px-3 py-1.5 shadow-sm backdrop-blur-sm"
  data-testid={TID.studioToolbar}>
  <select
    aria-label="Diagram theme"
    class="h-7 rounded-lg border border-border bg-card px-2 text-xs font-medium text-foreground focus:ring-1 focus:ring-ring focus:outline-none"
    data-testid={TID.studioThemePicker}
    value={activeTheme}
    onchange={(event) => handleThemeChange(event.currentTarget.value)}>
    <option value="">Theme: Auto</option>
    {#each themeOptions as theme (theme)}
      <option value={theme}>{THEME_LABELS[theme] ?? theme}</option>
    {/each}
  </select>

  <select
    aria-label="Layout engine"
    class="h-7 rounded-lg border border-border bg-card px-2 text-xs font-medium text-foreground focus:ring-1 focus:ring-ring focus:outline-none"
    data-testid={TID.studioLayoutPicker}
    value={activeLayout}
    onchange={(event) => handleLayoutChange(event.currentTarget.value)}>
    {#each MERMAID_LAYOUTS as layout (layout)}
      <option value={layout}>{LAYOUT_LABELS[layout] ?? layout}</option>
    {/each}
  </select>

  <Button
    variant={isHandDrawn ? 'default' : 'outline'}
    size="sm"
    class="h-7 gap-1 px-2 text-xs"
    data-testid={TID.studioLookToggle}
    title="Toggle Classic / Hand-Drawn look"
    onclick={toggleLook}>
    <SparklesIcon class="size-3.5" />
    {isHandDrawn ? 'Hand-Drawn' : 'Classic'}
  </Button>

  <div
    class="inline-flex items-center rounded-lg border border-border bg-card p-0.5 text-xs"
    data-testid={TID.previewModeSwitcher}
    role="group"
    aria-label="Preview mode">
    <button
      type="button"
      class={[
        'flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors',
        previewMode === 'svg'
          ? 'bg-accent text-accent-foreground'
          : 'text-muted-foreground hover:text-foreground'
      ]}
      data-testid={TID.previewModeSvg}
      onclick={() => setPreviewMode('svg')}>
      <EyeIcon class="size-3.5" />
      SVG
    </button>
    <button
      type="button"
      class={[
        'flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors',
        previewMode === 'unicode'
          ? 'bg-accent text-accent-foreground'
          : 'text-muted-foreground hover:text-foreground'
      ]}
      data-testid={TID.previewModeUnicode}
      onclick={() => setPreviewMode('unicode')}>
      <TerminalIcon class="size-3.5" />
      Unicode
    </button>
    <button
      type="button"
      class={[
        'flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors',
        previewMode === 'ascii'
          ? 'bg-accent text-accent-foreground'
          : 'text-muted-foreground hover:text-foreground'
      ]}
      data-testid={TID.previewModeAscii}
      onclick={() => setPreviewMode('ascii')}>
      <CodeIcon class="size-3.5" />
      ASCII
    </button>
  </div>

  <Button
    variant="ghost"
    size="sm"
    class="h-7 gap-1 px-2 text-xs"
    data-testid={TID.themeTunerButton}
    title="Open Live Theme Tuner"
    onclick={() => (isTunerOpen = true)}>
    <PaletteIcon class="size-3.5 text-accent" />
    Tuner
  </Button>
</div>

<ThemeTunerDialog bind:open={isTunerOpen} />
