<script lang="ts">
  import MainMenu from '#lib/components/MainMenu.svelte';
  import { Button } from '#lib/components/ui/button/index.js';
  import { Separator } from '#lib/components/ui/separator/index.js';
  import { TID } from '#lib/constants.js';
  import { resolve } from '$app/paths';
  import type { Snippet } from 'svelte';
  import KappaIcon from '~icons/custom/kappa';
  import WorkspaceIcon from '~icons/material-symbols/folder-open-outline-rounded';

  interface Props {
    children: Snippet;
    leftActions?: Snippet;
    mobileToggle?: Snippet;
    workspaceOpen?: boolean;
  }

  let {
    children,
    leftActions,
    mobileToggle,
    workspaceOpen = $bindable<boolean | undefined>(undefined)
  }: Props = $props();
</script>

<nav class="no-print z-50 flex items-center justify-between gap-2 p-4 sm:p-6">
  <div class="flex min-w-0 flex-1 items-center gap-2">
    <MainMenu />
    {#if leftActions}
      {@render leftActions()}
    {:else if workspaceOpen !== undefined}
      <Button
        variant={workspaceOpen ? 'default' : 'outline'}
        size="sm"
        class="h-8 gap-1.5 px-2.5 text-xs"
        data-testid={TID.workspaceToggleButton}
        aria-pressed={workspaceOpen}
        aria-label="Toggle workspace sidebar"
        title={workspaceOpen ? 'Hide Workspace' : 'Open Workspace'}
        onclick={() => (workspaceOpen = !workspaceOpen)}>
        <WorkspaceIcon class="size-4" />
        <span class="hidden sm:inline">Workspace</span>
      </Button>
    {/if}
    <a
      href={resolve('/(app)')}
      class="flex items-center gap-2 font-semibold whitespace-nowrap text-foreground">
      <KappaIcon class="size-6 shrink-0" />
      <span class="font-bold tracking-tight text-accent">Kappa</span>
      {#if !mobileToggle}
        <span class="hidden text-xs font-medium text-muted-foreground sm:inline">
          Offline Mermaid Studio
        </span>
      {/if}
    </a>
  </div>
  <div
    id="menu"
    class="hidden flex-nowrap items-center justify-between gap-3 overflow-hidden md:flex">
    <Separator orientation="vertical" class="h-5" />
    {@render children()}
  </div>
  {@render mobileToggle?.()}
</nav>
