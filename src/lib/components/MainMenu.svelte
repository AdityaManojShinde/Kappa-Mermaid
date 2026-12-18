<script lang="ts">
  import * as Popover from '#lib/components/ui/popover/index.js';
  import { Switch } from '#lib/components/ui/switch/index.js';
  import { TID } from '#lib/constants.js';
  import { pickDiagramFile } from '#lib/util/diagramFile.js';
  import { urls } from '#lib/util/state.svelte.js';
  import { cn } from '#lib/utils.js';
  import { mode, setMode } from 'mode-watcher';
  import type { Component, Snippet } from 'svelte';
  import AddIcon from '~icons/material-symbols/add-2-rounded';
  import DuplicateIcon from '~icons/material-symbols/content-copy-outline-rounded';
  import ContrastIcon from '~icons/material-symbols/contrast';
  import FileOpenIcon from '~icons/material-symbols/file-open-outline-rounded';
  import MenuIcon from '~icons/material-symbols/menu-rounded';

  interface MenuItem {
    label: string;
    icon: Component;
    /** Link target; action items have none and run `onclick` instead. */
    href?: string;
    class?: string;
    onclick?: () => void;
    isSectionEnd?: boolean;
    testId?: string;
    renderer: Snippet<[Omit<MenuItem, 'renderer'>]>;
  }

  let open = $state(false);

  const menuItems: MenuItem[] = $derived([
    { label: 'New', icon: AddIcon, href: urls.current.new, renderer: menuItem },
    { label: 'Duplicate', icon: DuplicateIcon, href: window.location.href, renderer: menuItem },
    {
      icon: FileOpenIcon,
      isSectionEnd: true,
      label: 'Open MMD file',
      onclick: pickDiagramFile,
      renderer: actionMenuItem,
      testId: TID.menuOpenFile
    },
    {
      class: 'border-b-0',
      href: '#',
      icon: ContrastIcon,
      label: 'Dark Mode',
      renderer: darkModeMenuItem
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
      'flex items-center justify-start gap-2 border-b-2 p-2 px-3 hover:bg-muted',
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
