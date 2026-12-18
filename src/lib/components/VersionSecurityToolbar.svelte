<script lang="ts">
  import EngineSettingsDialog from '#lib/components/EngineSettingsDialog.svelte';
  import FloatingToolbar from '#lib/components/FloatingToolbar.svelte';
  import Privacy from '#lib/components/Privacy.svelte';
  import { Button } from '#lib/components/ui/button/index.js';
  import { Separator } from '#lib/components/ui/separator/index.js';
  import { TID } from '#lib/constants.js';
  import { offlineStatus } from '#lib/util/offlineStatus.svelte.js';
  import SlidersHorizontalIcon from 'lucide-svelte/icons/sliders-horizontal';
  import { version } from 'mermaid/package.json';
  import { mode, setMode } from 'mode-watcher';
  import ThemeIcon from './ThemeIcon.svelte';

  let isEngineSettingsOpen = $state(false);

  const badgeInfo = $derived.by(() => {
    if (offlineStatus.swState === 'ready') {
      return {
        dotClass: 'bg-emerald-500',
        label: offlineStatus.isOnline ? 'Offline Ready' : 'Offline Mode'
      };
    }
    if (offlineStatus.swState === 'installing') {
      return {
        dotClass: 'animate-pulse bg-amber-500',
        label: offlineStatus.isOnline ? 'Caching…' : 'Offline'
      };
    }
    if (offlineStatus.swState === 'error') {
      return {
        dotClass: 'bg-destructive',
        label: 'Cache Error'
      };
    }
    return {
      dotClass: offlineStatus.isOnline ? 'bg-emerald-500/70' : 'bg-amber-500',
      label: offlineStatus.isOnline ? 'Local Mode' : 'Offline'
    };
  });

  const badgeTitle = $derived(
    `Service Worker: ${offlineStatus.swState} • ${offlineStatus.cachedAssetsCount} precached assets • ${
      offlineStatus.isOnline ? 'Online' : 'Offline'
    }`
  );
</script>

<FloatingToolbar>
  <span
    class="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-foreground"
    data-testid={TID.offlineStatusBadge}
    title={badgeTitle}>
    <span class={['size-2 rounded-full', badgeInfo.dotClass]}></span>
    <span class="hidden sm:inline">{badgeInfo.label}</span>
  </span>
  <span class="text-sm font-semibold opacity-60">v{version}</span>
  <Privacy />
  <Button
    variant="ghost"
    size="icon"
    data-testid={TID.engineSettingsButton}
    title="Mermaid v13 Engine Settings"
    aria-label="Mermaid v13 Engine Settings"
    onclick={() => (isEngineSettingsOpen = true)}>
    <SlidersHorizontalIcon class="size-4" />
  </Button>
  <Separator orientation="vertical" />
  <Button
    variant="ghost"
    size="icon"
    data-testid={TID.themeToggleButton}
    title="Switch to {mode.current === 'dark' ? 'light' : 'dark'} theme"
    class="[&_svg]:size-5"
    onclick={() => setMode(mode.current === 'dark' ? 'light' : 'dark')}>
    <ThemeIcon />
  </Button>
</FloatingToolbar>

<EngineSettingsDialog bind:open={isEngineSettingsOpen} />
