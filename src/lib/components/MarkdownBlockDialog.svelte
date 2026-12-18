<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js';
  import * as Dialog from '#lib/components/ui/dialog/index.js';
  import type { MermaidMarkdownBlock } from '#lib/util/markdownBlocks.js';
  import CheckIcon from '~icons/material-symbols/check-rounded';
  import CodeIcon from '~icons/material-symbols/code';

  interface Props {
    activeIndex?: number;
    blocks: MermaidMarkdownBlock[];
    fileName?: string;
    onSelect: (index: number) => void;
    open?: boolean;
  }

  let {
    activeIndex = 0,
    blocks = [],
    fileName = 'diagram.md',
    onSelect,
    open = $bindable(false)
  }: Props = $props();

  const previewSnippet = (code: string): string => {
    const lines = code.split('\n');
    if (lines.length <= 4) {
      return code;
    }
    return `${lines.slice(0, 4).join('\n')}\n…`;
  };

  const handleSelect = (index: number) => {
    onSelect(index);
    open = false;
  };
</script>

<Dialog.Root bind:open>
  <Dialog.Content class="max-h-[85dvh] w-[calc(100%-2rem)] gap-4 overflow-hidden sm:max-w-2xl">
    <Dialog.Header>
      <Dialog.Title class="flex items-center gap-2 text-lg">
        <CodeIcon class="size-5 text-accent" />
        Select Mermaid Block
      </Dialog.Title>
      <Dialog.Description>
        Found {blocks.length} Mermaid {blocks.length === 1 ? 'block' : 'blocks'} in
        <span class="font-medium text-foreground">{fileName}</span>. Edits will sync back into the
        selected fenced block.
      </Dialog.Description>
    </Dialog.Header>

    <div class="flex max-h-[55dvh] flex-col gap-2 overflow-y-auto pr-1">
      {#if blocks.length === 0}
        <p class="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
          No fenced <code>```mermaid</code> or <code>~~~mermaid</code> blocks found in this file.
        </p>
      {:else}
        {#each blocks as block (block.index)}
          {@const isActive = block.index === activeIndex}
          <button
            type="button"
            onclick={() => handleSelect(block.index)}
            class={[
              'flex flex-col gap-1.5 rounded-lg border p-3 text-left transition-colors',
              isActive
                ? 'border-accent bg-primary/40'
                : 'border-border bg-card hover:border-accent/60 hover:bg-muted/60'
            ]}>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex min-w-0 items-center gap-2">
                <span
                  class="rounded bg-accent/15 px-1.5 py-0.5 font-mono text-xs font-semibold text-accent">
                  #{block.index + 1}
                </span>
                <span class="truncate text-sm font-medium text-foreground">
                  {block.title ?? block.heading ?? `Block ${block.index + 1}`}
                </span>
              </div>
              <div class="flex items-center gap-2 text-xs text-muted-foreground">
                <span class="font-mono">{block.fence}</span>
                <span>Lines {block.startLine}–{block.endLine}</span>
                {#if isActive}
                  <span
                    class="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 font-medium text-accent-foreground">
                    <CheckIcon class="size-3.5" />
                    Active
                  </span>
                {/if}
              </div>
            </div>
            <pre
              class="max-h-24 overflow-hidden rounded bg-muted/70 p-2 font-mono text-xs text-muted-foreground">{previewSnippet(
                block.code
              )}</pre>
          </button>
        {/each}
      {/if}
    </div>

    <Dialog.Footer>
      <Button variant="outline" onclick={() => (open = false)}>Close</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
