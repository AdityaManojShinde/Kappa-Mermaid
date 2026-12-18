<script lang="ts">
  import Actions from '#lib/components/Actions.svelte';
  import Card from '#lib/components/Card/Card.svelte';
  import DiagramContextMenu from '#lib/components/DiagramContextMenu.svelte';
  import DiagramDocButton from '#lib/components/DiagramDocumentationButton.svelte';
  import Editor from '#lib/components/Editor.svelte';
  import History from '#lib/components/History/History.svelte';
  import { startAutoSave } from '#lib/components/History/historyState.svelte.js';
  import Navbar from '#lib/components/Navbar.svelte';
  import PanZoomToolbar from '#lib/components/PanZoomToolbar.svelte';
  import Preset from '#lib/components/Preset.svelte';
  import Share from '#lib/components/Share.svelte';
  import SyncRoughToolbar from '#lib/components/SyncRoughToolbar.svelte';
  import * as Resizable from '#lib/components/ui/resizable/index.js';
  import { Switch } from '#lib/components/ui/switch/index.js';
  import { Toggle } from '#lib/components/ui/toggle/index.js';
  import VersionSecurityToolbar from '#lib/components/VersionSecurityToolbar.svelte';
  import View from '#lib/components/View.svelte';
  import type { EditorMode, Tab } from '#lib/types.js';
  import {
    addLivePreviewSession,
    createLivePreviewPublisher,
    type LivePreviewPublisher
  } from '#lib/util/livePreview.js';
  import { SourceLink, setSourceLink } from '#lib/util/sourceLink.svelte.js';
  import { PanZoomState, type NormalizedViewport } from '#lib/util/panZoom.js';
  import { validatedState, updateCodeStore, urls } from '#lib/util/state.svelte.js';
  import { initHandler } from '#lib/util/util.js';
  import { onMount } from 'svelte';
  import CodeIcon from '~icons/custom/code';
  import HistoryIcon from '~icons/material-symbols/history';
  import GearIcon from '~icons/material-symbols/settings-outline-rounded';

  const panZoomState = new PanZoomState();
  let livePreviewPublisher = $state.raw<LivePreviewPublisher>();
  const livePreviewHref = $derived(
    livePreviewPublisher
      ? addLivePreviewSession(urls.current.view, livePreviewPublisher.sessionId)
      : urls.current.view
  );

  // pzoom isn't reactive, so mirror the viewport into state for the publish effect.
  let viewport = $state.raw<NormalizedViewport>();
  panZoomState.onViewportChange = () => {
    viewport = panZoomState.getNormalizedViewport();
  };

  onMount(() => {
    const publisher = createLivePreviewPublisher();
    livePreviewPublisher = publisher;
    return () => publisher?.close();
  });

  $effect(() => {
    livePreviewPublisher?.publish(validatedState.current.serialized, viewport);
  });

  const tabSelectHandler = (tab: Tab) => {
    const editorMode: EditorMode = tab.id === 'code' ? 'code' : 'config';
    updateCodeStore({ editorMode });
  };

  const editorTabs: Tab[] = [
    {
      icon: CodeIcon,
      id: 'code',
      title: 'Code'
    },
    {
      icon: GearIcon,
      id: 'config',
      title: 'Config'
    }
  ];

  let width = $state(0);
  let isMobile = $derived(width < 640);
  let isViewMode = $state(true);
  const sourceLink = setSourceLink(
    new SourceLink(
      () => {
        isViewMode = false;
      },
      () => isMobile
    )
  );

  onMount(async () => {
    await initHandler();
  });

  // Record the Timeline for the whole session, not just while the panel is open.
  onMount(() => startAutoSave());

  let isHistoryOpen = $state(false);

  let editorPane: Resizable.Pane | undefined;
  $effect(() => {
    if (isMobile) {
      editorPane?.resize(50);
    }
  });
</script>

<div class="flex h-full flex-col overflow-hidden">
  {#snippet mobileToggle()}
    <div class="flex items-center gap-2">
      Edit <Switch
        id="editorMode"
        class="data-[state=checked]:bg-accent"
        bind:checked={isViewMode} />
      View
    </div>
  {/snippet}

  <Navbar mobileToggle={isMobile ? mobileToggle : undefined}>
    <Toggle bind:pressed={isHistoryOpen} size="sm" title="History" aria-label="History">
      <HistoryIcon />
    </Toggle>
    <Share />
  </Navbar>

  <div class="flex flex-1 flex-col overflow-hidden" bind:clientWidth={width}>
    <div
      class={[
        'size-full',
        isMobile && ['w-[200%] duration-300', isViewMode && '-translate-x-1/2']
      ]}>
      <Resizable.PaneGroup
        direction="horizontal"
        autoSaveId="liveEditor"
        class="gap-4 p-2 pt-0 sm:gap-0 sm:p-6 sm:pt-0">
        <Resizable.Pane bind:this={editorPane} defaultSize={30} minSize={15}>
          <div class="flex h-full flex-col gap-4 sm:gap-6">
            <Card
              onselect={tabSelectHandler}
              isOpen
              tabs={editorTabs}
              activeTabID={validatedState.current.editorMode}
              isClosable={false}>
              {#snippet actions()}
                <DiagramDocButton />
              {/snippet}
              <Editor {isMobile} />
            </Card>

            <div class="group flex flex-wrap justify-between gap-4 sm:gap-6">
              <Preset />
              <Actions />
            </div>
          </div>
        </Resizable.Pane>
        <Resizable.Handle class="mr-1 hidden opacity-0 sm:block" />
        <Resizable.Pane minSize={15} class="relative flex h-full flex-1 flex-col overflow-hidden">
          <DiagramContextMenu {panZoomState}>
            <View
              onDiagram={(code, svg) => {
                sourceLink.diagram = svg ? { code, svg } : undefined;
              }}
              {panZoomState}
              shouldShowGrid={validatedState.current.grid} />
          </DiagramContextMenu>
          <div class="absolute top-0 right-0">
            <PanZoomToolbar
              bind:sourceLink={sourceLink.enabled.value}
              {isMobile}
              {panZoomState}
              {livePreviewHref} />
          </div>
          <div class="absolute right-0 bottom-0">
            <div class="relative"><VersionSecurityToolbar /></div>
          </div>
          <div class="absolute bottom-0 left-0 sm:left-5"><SyncRoughToolbar /></div>
        </Resizable.Pane>
        {#if isHistoryOpen}
          <Resizable.Handle class="ml-1 hidden opacity-0 sm:block" />
          <Resizable.Pane minSize={15} defaultSize={30} class="hidden h-full grow flex-col sm:flex">
            <History />
          </Resizable.Pane>
        {/if}
      </Resizable.PaneGroup>
    </div>
  </div>
</div>
