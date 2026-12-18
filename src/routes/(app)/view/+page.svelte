<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js';
  import { Separator } from '#lib/components/ui/separator/index.js';
  import View from '#lib/components/View.svelte';
  import { createLivePreviewSubscriber, getLivePreviewSession } from '#lib/util/livePreview.js';
  import { PanZoomState, type NormalizedViewport } from '#lib/util/panZoom.js';
  import { validatedState } from '#lib/util/state.svelte.js';
  import { initHandler, loadTrustedState } from '#lib/util/util.js';
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import BackToEditorIcon from '~icons/material-symbols/edit-outline-rounded';
  import FullscreenExitIcon from '~icons/material-symbols/fullscreen-exit-rounded';
  import FullscreenEnterIcon from '~icons/material-symbols/fullscreen-rounded';
  import ResetViewIcon from '~icons/material-symbols/screenshot-frame-2';

  const panZoomState = new PanZoomState();
  let isLivePreview = $state(false);
  let normalizedViewport = $state.raw<NormalizedViewport>();
  let presentationRoot: HTMLDivElement | undefined = $state();
  let isFullscreen = $state(false);

  const editHref = $derived(`${resolve('edit')}#${validatedState.current.serialized}`);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (presentationRoot?.requestFullscreen) {
        await presentationRoot.requestFullscreen();
      }
    } catch (error) {
      console.error('Failed to toggle fullscreen mode', error);
    }
  };

  onMount(() => {
    const sessionId = getLivePreviewSession(window.location.search);
    isLivePreview = sessionId !== undefined;
    void initHandler();

    const syncFullscreen = () => {
      isFullscreen = Boolean(document.fullscreenElement);
    };

    const handleKeydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (event.key.toLowerCase() === 'f') {
        event.preventDefault();
        void toggleFullscreen();
      } else if (event.key === 'Escape' && document.fullscreenElement) {
        event.preventDefault();
        void document.exitFullscreen();
      }
    };

    document.addEventListener('fullscreenchange', syncFullscreen);
    window.addEventListener('keydown', handleKeydown);

    const subscriber = sessionId
      ? createLivePreviewSubscriber(sessionId, (serialized, viewport) => {
          normalizedViewport = viewport;
          // Skipping the unsafe-config prompt is safe: BroadcastChannel only delivers same-origin
          // messages, and the editor already sanitized this state when it loaded it. Re-sanitizing
          // would re-prompt on every keystroke if the user chose to keep an unsafe config.
          loadTrustedState(serialized);
        })
      : undefined;

    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      window.removeEventListener('keydown', handleKeydown);
      subscriber?.close();
    };
  });
</script>

<svelte:head>
  <meta name="robots" content="noindex" />
</svelte:head>

<div bind:this={presentationRoot} class="relative h-full w-full bg-background">
  <View
    {isLivePreview}
    {normalizedViewport}
    {panZoomState}
    shouldShowGrid={false}
    updatePanZoomState={false} />

  <div
    class="no-print fixed top-4 right-4 z-40 flex items-center gap-1.5 rounded-2xl border border-border bg-muted/90 p-1.5 shadow-md backdrop-blur-sm">
    <Button
      variant="ghost"
      size="sm"
      class="gap-1.5"
      title="Reset view"
      aria-label="Reset view"
      onclick={() => panZoomState.reset()}>
      <ResetViewIcon class="size-4" />
      <span class="hidden sm:inline">Reset View</span>
    </Button>
    <Button
      variant="ghost"
      size="sm"
      class="gap-1.5"
      title={isFullscreen ? 'Exit Fullscreen (Esc / F)' : 'Fullscreen Presentation (F)'}
      aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Presentation'}
      onclick={() => void toggleFullscreen()}>
      {#if isFullscreen}
        <FullscreenExitIcon class="size-4" />
        <span class="hidden sm:inline">Exit Fullscreen</span>
      {:else}
        <FullscreenEnterIcon class="size-4" />
        <span class="hidden sm:inline">Presentation</span>
      {/if}
    </Button>
    <Separator orientation="vertical" class="h-5" />
    <Button
      variant="accent"
      size="sm"
      class="gap-1.5"
      href={editHref}
      title="Back to Editor"
      aria-label="Back to Editor">
      <BackToEditorIcon class="size-4" />
      <span>Back to Editor</span>
    </Button>
  </div>
</div>
