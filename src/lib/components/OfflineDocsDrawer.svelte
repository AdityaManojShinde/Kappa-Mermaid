<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js';
  import * as Dialog from '#lib/components/ui/dialog/index.js';
  import { Input } from '#lib/components/ui/input/index.js';
  import { TID } from '#lib/constants.js';
  import {
    DIAGRAM_REFERENCE,
    DIAGRAM_REFERENCE_CATEGORIES,
    findDiagramReference,
    searchDiagramReference,
    type DiagramReferenceEntry
  } from '#lib/data/diagramReference.js';
  import type { EditorMode } from '#lib/types.js';
  import type { SampleExample } from '#lib/util/mermaid.js';
  import { notify } from '#lib/util/notify.js';
  import { updateCodeStore } from '#lib/util/state.svelte.js';
  import { copyToClipboard } from '#lib/util/util.js';
  import BookOpenIcon from 'lucide-svelte/icons/book-open';
  import CheckIcon from 'lucide-svelte/icons/check';
  import CopyIcon from 'lucide-svelte/icons/copy';
  import SearchIcon from 'lucide-svelte/icons/search';
  import SparklesIcon from 'lucide-svelte/icons/sparkles';

  interface Props {
    diagramType?: string;
    editorMode?: EditorMode;
    onOpenChange?: (open: boolean) => void;
    open?: boolean;
  }

  let { diagramType, editorMode = 'code', onOpenChange, open = $bindable(false) }: Props = $props();

  let searchQuery = $state('');
  let selectedCategory = $state<string>('all');
  let selectedId = $state<string>(DIAGRAM_REFERENCE[0]?.id ?? 'flowchart');
  let copiedKey = $state<string | undefined>();

  const targetEntryId = $derived.by(() => {
    if (editorMode === 'config') {
      return 'config';
    }
    return findDiagramReference(diagramType)?.id ?? DIAGRAM_REFERENCE[0]?.id ?? 'flowchart';
  });

  $effect(() => {
    if (open) {
      selectedId = targetEntryId;
    }
  });

  const filteredEntries = $derived(searchDiagramReference(searchQuery, selectedCategory));

  const selectedEntry = $derived<DiagramReferenceEntry>(
    DIAGRAM_REFERENCE.find((entry) => entry.id === selectedId) ??
      filteredEntries[0] ??
      DIAGRAM_REFERENCE[0]
  );

  const handleOpenChange = (nextOpen: boolean) => {
    open = nextOpen;
    onOpenChange?.(nextOpen);
  };

  const handleCopySnippet = async (key: string, code: string) => {
    try {
      await copyToClipboard(code);
      copiedKey = key;
      notify('Copied syntax snippet');
      setTimeout(() => {
        if (copiedKey === key) {
          copiedKey = undefined;
        }
      }, 1200);
    } catch {
      notify('Failed to copy snippet');
    }
  };

  const handleLoadExample = (example: SampleExample) => {
    updateCodeStore({
      code: example.code,
      editorMode: 'code',
      pan: undefined,
      zoom: undefined
    });
    notify(`Loaded example: ${example.title}`);
    handleOpenChange(false);
  };
</script>

<Dialog.Root {open} onOpenChange={handleOpenChange}>
  <Dialog.Content
    class="flex h-[85vh] max-w-5xl flex-col gap-4 overflow-hidden p-5 sm:p-6"
    data-testid={TID.offlineDocsDrawer}>
    <Dialog.Header>
      <Dialog.Title class="flex items-center gap-2 text-lg">
        <BookOpenIcon class="size-5 text-accent" />
        Offline Mermaid v13 Syntax Reference
      </Dialog.Title>
      <Dialog.Description>
        Built-in zero-network reference covering {DIAGRAM_REFERENCE.length} Mermaid v13 diagram types
        and configuration specs.
      </Dialog.Description>
    </Dialog.Header>

    <div class="flex flex-wrap items-center gap-2">
      <div class="relative min-w-56 flex-1">
        <SearchIcon
          class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Search diagram syntax, keywords, or v13 options…"
          class="h-8 pl-8 text-xs"
          data-testid={TID.offlineDocsSearch}
          bind:value={searchQuery} />
      </div>
      <div class="flex flex-wrap gap-1">
        <button
          type="button"
          class={[
            'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
            selectedCategory === 'all'
              ? 'border-accent bg-accent text-accent-foreground'
              : 'border-border bg-muted/60 text-muted-foreground hover:text-foreground'
          ]}
          onclick={() => (selectedCategory = 'all')}>
          All ({DIAGRAM_REFERENCE.length})
        </button>
        {#each DIAGRAM_REFERENCE_CATEGORIES as category (category)}
          <button
            type="button"
            class={[
              'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
              selectedCategory === category
                ? 'border-accent bg-accent text-accent-foreground'
                : 'border-border bg-muted/60 text-muted-foreground hover:text-foreground'
            ]}
            onclick={() => (selectedCategory = category)}>
            {category}
          </button>
        {/each}
      </div>
    </div>

    <div class="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-hidden md:grid-cols-12">
      <div
        class="flex min-h-40 flex-col gap-1 overflow-y-auto rounded-xl border border-border bg-muted/30 p-2 md:col-span-4">
        {#if filteredEntries.length === 0}
          <p class="p-4 text-center text-xs text-muted-foreground">
            No matching diagram types for "{searchQuery}".
          </p>
        {:else}
          {#each filteredEntries as entry (entry.id)}
            <button
              type="button"
              class={[
                'flex flex-col items-start rounded-lg px-3 py-2 text-left transition-colors',
                selectedEntry.id === entry.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-foreground hover:bg-muted'
              ]}
              onclick={() => (selectedId = entry.id)}>
              <span class="text-xs font-semibold">{entry.title}</span>
              <span class="text-[11px] opacity-75">{entry.category}</span>
            </button>
          {/each}
        {/if}
      </div>

      <div class="flex min-h-0 flex-col gap-4 overflow-y-auto pr-1 md:col-span-8">
        <div class="rounded-xl border border-border bg-card p-4">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 class="text-base font-bold text-foreground">{selectedEntry.title}</h3>
              <p class="mt-1 text-xs text-muted-foreground">{selectedEntry.summary}</p>
            </div>
            <span
              class="rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground">
              {selectedEntry.category}
            </span>
          </div>
          {#if selectedEntry.aliases.length > 0}
            <p class="mt-2 text-[11px] text-muted-foreground">
              Keywords: <code class="font-mono">{selectedEntry.aliases.join(', ')}</code>
            </p>
          {/if}
        </div>

        <div class="flex flex-col gap-2">
          <h4 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Syntax Snippets
          </h4>
          {#each selectedEntry.syntaxSnippets as snippet, index (`${selectedEntry.id}-snippet-${index}`)}
            {@const key = `${selectedEntry.id}-snippet-${index}`}
            <div class="overflow-hidden rounded-xl border border-border bg-card">
              <div
                class="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-1.5">
                <span class="text-xs font-medium text-foreground">{snippet.label}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  class="h-6 gap-1 px-2 text-xs"
                  onclick={() => void handleCopySnippet(key, snippet.code)}>
                  {#if copiedKey === key}
                    <CheckIcon class="size-3.5 text-accent" />
                    Copied
                  {:else}
                    <CopyIcon class="size-3.5" />
                    Copy
                  {/if}
                </Button>
              </div>
              <pre
                class="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-foreground">{snippet.code}</pre>
            </div>
          {/each}
        </div>

        <div class="rounded-xl border border-border bg-muted/30 p-4">
          <h4 class="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <SparklesIcon class="size-3.5 text-accent" />
            Mermaid v13 Notes
          </h4>
          <ul class="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            {#each selectedEntry.v13Notes as note (note)}
              <li>{note}</li>
            {/each}
          </ul>
        </div>

        <div class="flex flex-col gap-2">
          <h4 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Runnable Offline Examples
          </h4>
          {#each selectedEntry.examples as example, index (`${selectedEntry.id}-ex-${example.title}`)}
            <div class="overflow-hidden rounded-xl border border-border bg-card">
              <div
                class="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
                <span class="text-xs font-semibold text-foreground">{example.title}</span>
                <Button
                  size="sm"
                  variant="default"
                  class="h-7 px-2.5 text-xs"
                  data-testid={index === 0 ? TID.offlineDocsLoadExample : undefined}
                  onclick={() => handleLoadExample(example)}>
                  Load Example
                </Button>
              </div>
              <pre
                class="max-h-48 overflow-auto p-3 font-mono text-xs leading-relaxed text-foreground">{example.code}</pre>
            </div>
          {/each}
        </div>
      </div>
    </div>
  </Dialog.Content>
</Dialog.Root>
