<script lang="ts">
  import OfflineDocsDrawer from '#lib/components/OfflineDocsDrawer.svelte';
  import * as Dialog from '#lib/components/ui/dialog/index.js';
  import * as Popover from '#lib/components/ui/popover/index.js';
  import { Switch } from '#lib/components/ui/switch/index.js';
  import { TID } from '#lib/constants.js';
  import { pickDiagramFile } from '#lib/util/diagramFile.js';
  import { saveDiskFile } from '#lib/util/diskSync.js';
  import { env } from '#lib/util/env.js';
  import { printDiagram } from '#lib/util/export.js';
  import { notify } from '#lib/util/notify.js';
  import { inputState, urls, validatedState } from '#lib/util/state.svelte.js';
  import { cn } from '#lib/utils.js';
  import { version as mermaidVersion } from 'mermaid/package.json';
  import { mode, setMode } from 'mode-watcher';
  import type { Component, Snippet } from 'svelte';
  import KappaIcon from '~icons/custom/kappa';
  import AddIcon from '~icons/material-symbols/add-2-rounded';
  import BookIcon from '~icons/material-symbols/book-2-outline-rounded';
  import DuplicateIcon from '~icons/material-symbols/content-copy-outline-rounded';
  import ContrastIcon from '~icons/material-symbols/contrast';
  import FileOpenIcon from '~icons/material-symbols/file-open-outline-rounded';
  import InfoIcon from '~icons/material-symbols/info-outline-rounded';
  import MenuIcon from '~icons/material-symbols/menu-rounded';
  import PrintIcon from '~icons/material-symbols/print-outline-rounded';
  import SaveIcon from '~icons/material-symbols/save-outline-rounded';

  interface MenuItem {
    class?: string;
    href?: string;
    icon: Component;
    isSectionEnd?: boolean;
    label: string;
    onclick?: () => void;
    renderer: Snippet<[Omit<MenuItem, 'renderer'>]>;
    testId?: string;
  }

  let open = $state(false);
  let docsOpen = $state(false);
  let aboutOpen = $state(false);

  const handleSaveToDisk = async () => {
    try {
      const result = await saveDiskFile(inputState.code);
      if (result) {
        notify(`Saved ${result.fileName}`);
      }
    } catch (error) {
      console.error(error);
      notify('Could not save file to disk');
    }
  };

  const menuItems: MenuItem[] = $derived([
    { href: urls.current.new, icon: AddIcon, label: 'New', renderer: menuItem },
    { href: window.location.href, icon: DuplicateIcon, label: 'Duplicate', renderer: menuItem },
    {
      icon: FileOpenIcon,
      label: 'Open File',
      onclick: pickDiagramFile,
      renderer: actionMenuItem,
      testId: TID.menuOpenFile
    },
    {
      icon: SaveIcon,
      label: 'Save to Disk',
      onclick: () => void handleSaveToDisk(),
      renderer: actionMenuItem
    },
    {
      icon: PrintIcon,
      isSectionEnd: true,
      label: 'Print / PDF',
      onclick: printDiagram,
      renderer: actionMenuItem
    },
    {
      icon: BookIcon,
      label: 'Offline Syntax Reference',
      onclick: () => {
        docsOpen = true;
      },
      renderer: actionMenuItem
    },
    {
      href: '#',
      icon: ContrastIcon,
      label: 'Dark Mode',
      renderer: darkModeMenuItem
    },
    {
      class: 'border-b-0',
      icon: InfoIcon,
      label: 'About Kappa',
      onclick: () => {
        aboutOpen = true;
      },
      renderer: actionMenuItem
    }
  ]);
</script>

{#snippet menuItem(options: Omit<MenuItem, 'renderer'>)}
  <a
    href={options.href}
    target="_blank"
    onclick={options.onclick}
    class={cn(
      'flex items-center justify-start gap-2 border-b-2 p-2 px-3 hover:bg-muted',
      options.isSectionEnd && 'border-border-dark',
      options.class
    )}>
    <options.icon class="size-5" />
    {options.label}
  </a>
{/snippet}

{#snippet actionMenuItem(options: Omit<MenuItem, 'renderer'>)}
  <button
    type="button"
    data-testid={options.testId}
    onclick={() => {
      open = false;
      options.onclick?.();
    }}
    class={cn(
      'flex w-full items-center justify-start gap-2 border-b-2 p-2 px-3 text-left hover:bg-muted',
      options.isSectionEnd && 'border-border-dark',
      options.class
    )}>
    <options.icon class="size-5" />
    {options.label}
  </button>
{/snippet}

{#snippet darkModeMenuItem(options: Omit<MenuItem, 'renderer'>)}
  <div
    class={cn(
      'flex cursor-pointer items-center justify-between border-b-2 px-3 py-2 hover:bg-muted',
      options.isSectionEnd && 'border-border-dark',
      options.class
    )}>
    <span class="flex items-center gap-2">
      <ContrastIcon />
      Dark Mode
    </span>
    <Switch
      checked={mode.current === 'dark'}
      onCheckedChange={(dark) => setMode(dark ? 'dark' : 'light')} />
  </div>
{/snippet}

<Popover.Root bind:open>
  <Popover.Trigger class="shrink-0" data-testid={TID.mainMenuButton}>
    <MenuIcon class="size-6" />
  </Popover.Trigger>
  <Popover.Content align="start" class="flex flex-col overflow-hidden border-2 p-0" sideOffset={16}>
    {#each menuItems as { renderer, ...item } (item.label)}
      {@render renderer(item)}
    {/each}
  </Popover.Content>
</Popover.Root>

<OfflineDocsDrawer
  bind:open={docsOpen}
  diagramType={validatedState.current.diagramType}
  editorMode={validatedState.current.editorMode} />

<Dialog.Root bind:open={aboutOpen}>
  <Dialog.Content class="max-w-md p-6">
    <Dialog.Header>
      <Dialog.Title class="flex items-center gap-2.5 text-lg">
        <KappaIcon class="size-7 shrink-0" />
        <span>Kappa — Offline Mermaid Studio</span>
      </Dialog.Title>
      <Dialog.Description>
        100% air-gapped, unrestricted, open-source local diagramming workbench.
      </Dialog.Description>
    </Dialog.Header>

    <div class="flex flex-col gap-3 py-2 text-xs leading-relaxed text-muted-foreground">
      <div class="grid grid-cols-2 gap-2 rounded-xl border border-border bg-muted/40 p-3">
        <div>
          <span class="block text-[10px] font-medium uppercase">Kappa Version</span>
          <span class="font-mono font-semibold text-foreground">v{env.appVersion}</span>
        </div>
        <div>
          <span class="block text-[10px] font-medium uppercase">Mermaid Engine</span>
          <span class="font-mono font-semibold text-foreground">v{mermaidVersion}</span>
        </div>
        <div>
          <span class="block text-[10px] font-medium uppercase">License</span>
          <span class="font-semibold text-foreground">MIT Open Source</span>
        </div>
        <div>
          <span class="block text-[10px] font-medium uppercase">Network Policy</span>
          <span class="font-semibold text-accent">100% Offline</span>
        </div>
      </div>
      <p>
        Built on <strong class="text-foreground">mermaid-js/mermaid</strong> and
        <strong class="text-foreground">mermaid-js/mermaid-live-editor</strong> with local IndexedDB workspace
        persistence, File System Access API sync, native ASCII/Unicode preview, and zero telemetry.
      </p>
    </div>
  </Dialog.Content>
</Dialog.Root>
