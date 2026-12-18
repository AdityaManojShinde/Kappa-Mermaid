<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js';
  import { Input } from '#lib/components/ui/input/index.js';
  import { TID } from '#lib/constants.js';
  import {
    engineSettings,
    type AsciiCharset,
    type AsciiPadding
  } from '#lib/util/engineSettings.svelte.js';
  import { downloadAsciiText } from '#lib/util/export.js';
  import { renderText } from '#lib/util/mermaid.js';
  import { notify } from '#lib/util/notify.js';
  import { copyToClipboard } from '#lib/util/util.js';
  import type { MermaidConfig, TextRenderResult } from 'mermaid';
  import CheckIcon from 'lucide-svelte/icons/check';
  import CopyIcon from 'lucide-svelte/icons/copy';
  import DownloadIcon from 'lucide-svelte/icons/download';
  import TerminalIcon from 'lucide-svelte/icons/terminal';
  import { untrack } from 'svelte';

  interface Props {
    charset?: AsciiCharset;
    code: string;
    config: MermaidConfig | string;
    onCharsetChange?: (charset: AsciiCharset) => void;
  }

  let { charset, code, config, onCharsetChange }: Props = $props();

  let selectedCharset = $state<AsciiCharset>(untrack(() => charset ?? engineSettings.asciiCharset));
  let padding = $state<AsciiPadding>(untrack(() => engineSettings.asciiPadding));
  let maxWidthText = $state(
    untrack(() => (engineSettings.asciiMaxWidth > 0 ? String(engineSettings.asciiMaxWidth) : ''))
  );

  let rendered = $state<TextRenderResult | undefined>();
  let errorMessage = $state<string | undefined>();
  let loading = $state(false);
  let copied = $state(false);
  let renderSeq = 0;

  $effect(() => {
    if (charset && charset !== selectedCharset) {
      selectedCharset = charset;
    }
  });

  const parsedConfig = $derived.by<MermaidConfig>(() => {
    if (typeof config !== 'string') {
      return config ?? {};
    }
    try {
      return (JSON.parse(config || '{}') as MermaidConfig) ?? {};
    } catch {
      return {};
    }
  });

  const resolvedMaxWidth = $derived.by<number | undefined>(() => {
    const trimmed = maxWidthText.trim();
    if (!trimmed) {
      return undefined;
    }
    const numeric = Number.parseInt(trimmed, 10);
    return Number.isFinite(numeric) && numeric >= 1 ? numeric : undefined;
  });

  $effect(() => {
    const currentCode = code;
    const currentConfig = parsedConfig;
    const currentCharset = selectedCharset;
    const currentPadding = padding;
    const currentMaxWidth = resolvedMaxWidth;
    const seq = ++renderSeq;

    loading = true;
    void renderText(currentConfig, currentCode, `kappa-ascii-${seq}`, {
      charset: currentCharset,
      padding: currentPadding,
      ...(currentMaxWidth !== undefined ? { maxWidth: currentMaxWidth } : {})
    })
      .then((res) => {
        if (seq !== renderSeq) {
          return;
        }
        rendered = res;
        errorMessage = undefined;
      })
      .catch((error: unknown) => {
        if (seq !== renderSeq) {
          return;
        }
        rendered = undefined;
        errorMessage =
          error instanceof Error
            ? error.message
            : 'Unable to render text output for this diagram type.';
      })
      .finally(() => {
        if (seq === renderSeq) {
          loading = false;
        }
      });
  });

  const setCharset = (next: AsciiCharset) => {
    selectedCharset = next;
    onCharsetChange?.(next);
  };

  const handleCopy = async () => {
    if (!rendered?.text) {
      return;
    }
    try {
      await copyToClipboard(rendered.text);
      copied = true;
      notify(`Copied ${selectedCharset.toUpperCase()} diagram text`);
      setTimeout(() => {
        copied = false;
      }, 1200);
    } catch {
      notify('Failed to copy text diagram');
    }
  };

  const handleDownload = () => {
    if (!rendered?.text) {
      return;
    }
    downloadAsciiText(rendered.text, selectedCharset);
  };
</script>

<div
  class="flex h-full w-full flex-col gap-3 overflow-hidden bg-background p-4 pt-16"
  data-testid={TID.asciiPreview}>
  <div
    class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2">
    <div class="flex flex-wrap items-center gap-2">
      <span class="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        <TerminalIcon class="size-4 text-accent" />
        Text Output
      </span>

      <div class="inline-flex rounded-lg border border-border bg-muted p-0.5 text-xs">
        <button
          type="button"
          class={[
            'rounded-md px-2 py-1 font-medium transition-colors',
            selectedCharset === 'unicode'
              ? 'bg-accent text-accent-foreground'
              : 'text-muted-foreground hover:text-foreground'
          ]}
          onclick={() => setCharset('unicode')}>
          Unicode
        </button>
        <button
          type="button"
          class={[
            'rounded-md px-2 py-1 font-medium transition-colors',
            selectedCharset === 'ascii'
              ? 'bg-accent text-accent-foreground'
              : 'text-muted-foreground hover:text-foreground'
          ]}
          onclick={() => setCharset('ascii')}>
          ASCII
        </button>
      </div>

      <div class="inline-flex rounded-lg border border-border bg-muted p-0.5 text-xs">
        <button
          type="button"
          class={[
            'rounded-md px-2 py-1 font-medium transition-colors',
            padding === 'compact'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          ]}
          onclick={() => (padding = 'compact')}>
          Compact
        </button>
        <button
          type="button"
          class={[
            'rounded-md px-2 py-1 font-medium transition-colors',
            padding === 'roomy'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          ]}
          onclick={() => (padding = 'roomy')}>
          Roomy
        </button>
      </div>

      <label class="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span>Max cols</span>
        <Input
          type="number"
          min="20"
          step="4"
          placeholder="Auto"
          class="h-7 w-20 text-xs"
          bind:value={maxWidthText} />
      </label>
    </div>

    <div class="flex items-center gap-2">
      {#if rendered}
        <span
          class="rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
          {rendered.columns} × {rendered.rows}
        </span>
      {/if}
      <Button
        size="sm"
        variant="outline"
        disabled={!rendered?.text}
        data-testid={TID.asciiCopyButton}
        onclick={() => void handleCopy()}>
        {#if copied}
          <CheckIcon class="size-4 text-accent" />
          Copied
        {:else}
          <CopyIcon class="size-4" />
          Copy Text
        {/if}
      </Button>
      <Button
        size="sm"
        variant="default"
        disabled={!rendered?.text}
        data-testid={TID.asciiDownloadButton}
        onclick={handleDownload}>
        <DownloadIcon class="size-4" />
        .txt
      </Button>
    </div>
  </div>

  {#if rendered?.warnings && rendered.warnings.length > 0}
    <div
      class="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-300">
      {rendered.warnings.map((warning) => warning.message).join(' • ')}
    </div>
  {/if}

  <div class="relative flex-1 overflow-auto rounded-xl border border-border bg-card p-4 shadow-sm">
    {#if errorMessage}
      <div
        class="mx-auto my-8 max-w-lg rounded-xl border border-border bg-muted/60 p-6 text-center">
        <p class="text-sm font-semibold text-foreground">
          Text output is unavailable for this diagram
        </p>
        <p class="mt-2 text-xs text-muted-foreground">{errorMessage}</p>
        <p class="mt-3 text-xs text-muted-foreground">
          Switch back to <strong>SVG</strong> mode in the Studio toolbar to inspect the vector graph.
        </p>
      </div>
    {:else if rendered}
      <pre
        class="m-0 font-mono text-xs leading-tight whitespace-pre text-foreground select-all sm:text-sm">{rendered.text}</pre>
    {:else if loading}
      <p class="text-xs text-muted-foreground">
        Rendering {selectedCharset.toUpperCase()} preview…
      </p>
    {/if}
  </div>
</div>
