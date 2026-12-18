<script lang="ts">
  import { TID } from '#lib/constants.js';
  import {
    copyPNG,
    downloadHTML,
    downloadMMD,
    downloadMarkdown,
    downloadPNG,
    downloadSVG,
    getMarkdownSnippet,
    isClipboardAvailable,
    printDiagram
  } from '#lib/util/export.js';
  import { notify } from '#lib/util/notify.js';
  import type { PanZoomState } from '#lib/util/panZoom.js';
  import { getSourceLink } from '#lib/util/sourceLink.svelte.js';
  import { validatedState } from '#lib/util/state.svelte.js';
  import { copyToClipboard } from '#lib/util/util.js';
  import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
  import type { Component, Snippet } from 'svelte';
  import CodeIcon from '~icons/custom/code';
  import FindIcon from '~icons/material-symbols/manage-search-rounded';
  import CopyIcon from '~icons/material-symbols/content-copy-outline-rounded';
  import HTMLFileIcon from '~icons/material-symbols/html-rounded';
  import PrintIcon from '~icons/material-symbols/print-outline-rounded';
  import MMDFileIcon from '~icons/hugeicons/file-code';
  import PNGFileIcon from '~icons/hugeicons/png-01';
  import SVGFileIcon from '~icons/hugeicons/svg-01';
  import LinkIcon from '~icons/material-symbols/link-rounded';
  import ResetIcon from '~icons/material-symbols/screenshot-frame-2';

  let { children, panZoomState }: { children: Snippet; panZoomState: PanZoomState } = $props();

  const link = getSourceLink();
  let navigating = false;
  const showSource = (find = false) => {
    if (!link.context) return;
    navigating = true;
    link.goTo(link.context, find);
  };

  const run = (item: MenuItem) => async () => {
    try {
      await item.action();
      if (item.success) notify(item.success);
    } catch (error) {
      console.error(error);
      notify('Something went wrong');
    }
  };

  interface MenuItem {
    action: () => unknown;
    disabled?: boolean;
    hidden?: boolean;
    icon: Component;
    label: string;
    success?: string;
    testId: string;
  }

  const hasError = $derived(validatedState.current.error !== undefined);

  interface MenuGroup {
    heading?: string;
    items: MenuItem[];
  }

  const groups: MenuGroup[] = $derived([
    ...(link.context
      ? [
          {
            heading: 'Element',
            items: [
              {
                action: () => showSource(),
                icon: CodeIcon,
                label: 'Go to source',
                testId: TID.contextMenuGoToSource
              },
              {
                action: () => showSource(true),
                hidden: link.context.references.length < 2,
                icon: FindIcon,
                label: `Find references (${link.context.references.length})`,
                testId: TID.contextMenuFindReferences
              },
              {
                action: () => link.context && copyToClipboard(link.context.text),
                icon: CopyIcon,
                label: 'Copy source',
                success: 'Element source copied to clipboard',
                testId: TID.contextMenuCopySource
              }
            ]
          }
        ]
      : []),
    {
      heading: 'Copy',
      items: [
        {
          action: copyPNG,
          disabled: hasError,
          hidden: !isClipboardAvailable(),
          icon: CopyIcon,
          label: 'Diagram Image',
          success: 'Diagram copied to clipboard',
          testId: TID.contextMenuCopyImage
        },
        {
          action: () => copyToClipboard(window.location.href),
          icon: LinkIcon,
          label: 'Share Link',
          success: 'Share link copied to clipboard',
          testId: TID.contextMenuCopyLink
        },
        {
          action: () => copyToClipboard(validatedState.current.code),
          icon: CodeIcon,
          label: 'Mermaid Code',
          success: 'Mermaid code copied to clipboard',
          testId: TID.contextMenuCopyCode
        },
        {
          action: () => copyToClipboard(getMarkdownSnippet()),
          icon: CopyIcon,
          label: 'Markdown Snippet',
          success: 'Markdown snippet copied to clipboard',
          testId: 'context-menu-copy-markdown'
        }
      ]
    },
    {
      heading: 'Download',
      items: [
        {
          action: downloadPNG,
          disabled: hasError,
          icon: PNGFileIcon,
          label: 'PNG',
          testId: TID.contextMenuDownloadPNG
        },
        {
          action: downloadSVG,
          disabled: hasError,
          icon: SVGFileIcon,
          label: 'SVG',
          testId: TID.contextMenuDownloadSVG
        },
        {
          action: () => downloadHTML(),
          disabled: hasError,
          icon: HTMLFileIcon,
          label: 'Standalone HTML',
          testId: TID.contextMenuDownloadHTML
        },
        {
          action: () => downloadMarkdown(),
          icon: MMDFileIcon,
          label: 'Markdown (.md)',
          testId: 'context-menu-download-markdown'
        },
        {
          action: downloadMMD,
          icon: MMDFileIcon,
          label: 'MMD',
          testId: TID.contextMenuDownloadMMD
        }
      ]
    },
    {
      items: [
        {
          action: printDiagram,
          icon: PrintIcon,
          label: 'Print / PDF',
          testId: 'context-menu-print'
        },
        {
          action: () => panZoomState.reset(),
          icon: ResetIcon,
          label: 'Reset View',
          testId: TID.contextMenuResetView
        }
      ]
    }
  ]);
</script>

<ContextMenu.Root>
  <ContextMenu.Trigger
    onpointerdowncapture={(event) => {
      link.context = link.targetAt(event);
    }}
    oncontextmenucapture={(event) => {
      link.context = link.targetAt(event);
    }}
    class="h-full w-full"
    data-testid={TID.diagramContextMenuTrigger}>
    {@render children()}
  </ContextMenu.Trigger>
  <!-- A tall menu can open under the pointer. Releasing the right button must not activate an item. -->
  <ContextMenu.Content
    onpointerupcapture={(event) => {
      if (event.button !== 0) event.preventDefault();
    }}
    class="min-w-56"
    onCloseAutoFocus={(event) => {
      if (navigating) event.preventDefault();
      navigating = false;
    }}>
    {#each groups as group, index (index)}
      {#if index > 0}
        <ContextMenu.Separator />
      {/if}
      <ContextMenu.Group>
        {#if group.heading}
          <ContextMenu.GroupHeading class="text-xs text-muted-foreground">
            {group.heading}
          </ContextMenu.GroupHeading>
        {/if}
        {#each group.items.filter((item) => !item.hidden) as item (item.label)}
          <ContextMenu.Item data-testid={item.testId} disabled={item.disabled} onSelect={run(item)}>
            <item.icon />
            {item.label}
          </ContextMenu.Item>
        {/each}
      </ContextMenu.Group>
    {/each}
  </ContextMenu.Content>
</ContextMenu.Root>
