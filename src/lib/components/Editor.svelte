<script lang="ts">
  import DesktopEditor from '#lib/components/DesktopEditor.svelte';
  import MobileEditor from '#lib/components/MobileEditor.svelte';
  import { Button } from '#lib/components/ui/button/index.js';
  import { TID } from '#lib/constants.js';
  import { updateCode, updateConfig, validatedState } from '#lib/util/state.svelte.js';
  import { debounce } from 'lodash-es';
  import ExclamationCircleIcon from '~icons/material-symbols/error-outline-rounded';
  import JumpToLineIcon from '~icons/material-symbols/my-location-rounded';

  interface MermaidDiagnosticShape {
    code?: unknown;
    column?: unknown;
    expected?: unknown;
    hash?: {
      loc?: {
        first_column?: unknown;
        first_line?: unknown;
      };
    };
    hint?: unknown;
    line?: unknown;
    originalColumn?: unknown;
    originalLine?: unknown;
    shortMessage?: unknown;
  }

  interface ParsedDiagnostic {
    code?: string;
    column?: number;
    details: string;
    hint?: string;
    line?: number;
    summary: string;
  }

  const { isMobile }: { isMobile: boolean } = $props();
  const onUpdate = (text: string) => {
    if (validatedState.current.editorMode === 'code') {
      updateCode(text, { debounce: true });
    } else {
      updateConfig(text, { debounce: true });
    }
  };

  let showError = $state(false);
  let revealLocation = $state<((line: number, column?: number) => void) | undefined>();

  const showErrorDebounced = debounce(() => {
    showError = true;
  }, 3000);

  $effect(() => {
    if (validatedState.current.error) {
      showErrorDebounced();
    } else {
      showErrorDebounced.cancel();
      showError = false;
    }

    return () => {
      showErrorDebounced.cancel();
    };
  });

  const offsetToLineColumn = (text: string, offset: number): { column: number; line: number } => {
    const bounded = Math.max(0, Math.min(offset, text.length));
    const slice = text.slice(0, bounded);
    const lines = slice.split('\n');
    return {
      column: (lines.at(-1)?.length ?? 0) + 1,
      line: lines.length
    };
  };

  const positiveInt = (value: unknown): number | undefined =>
    typeof value === 'number' && Number.isFinite(value) && value >= 1
      ? Math.floor(value)
      : undefined;

  const extractDiagnostic = (error: Error, source: string): ParsedDiagnostic => {
    const shaped = error as Error & MermaidDiagnosticShape;
    const code =
      typeof shaped.code === 'string' && shaped.code.length > 0 ? shaped.code : undefined;

    let line =
      positiveInt(shaped.line) ??
      positiveInt(shaped.originalLine) ??
      positiveInt(shaped.hash?.loc?.first_line);
    let column =
      positiveInt(shaped.column) ??
      positiveInt(shaped.originalColumn) ??
      positiveInt(shaped.hash?.loc?.first_column);

    if (line === undefined) {
      const lineColMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(error.message);
      if (lineColMatch) {
        line = Number.parseInt(lineColMatch[1], 10);
        column = Number.parseInt(lineColMatch[2], 10);
      } else {
        const positionMatch = /at\s+position\s+(\d+)/i.exec(error.message);
        if (positionMatch) {
          const offset = Number.parseInt(positionMatch[1], 10);
          const loc = offsetToLineColumn(source, offset);
          line = loc.line;
          column = loc.column;
        }
      }
    }

    const summary =
      typeof shaped.shortMessage === 'string' && shaped.shortMessage.trim().length > 0
        ? shaped.shortMessage.trim()
        : error.message.split('\n')[0]?.trim() || 'Syntax error';

    let hint: string | undefined;
    if (typeof shaped.hint === 'string' && shaped.hint.trim().length > 0) {
      hint = shaped.hint.trim();
    } else if (Array.isArray(shaped.expected) && shaped.expected.length > 0) {
      const expectedItems = shaped.expected.filter(
        (item): item is string => typeof item === 'string'
      );
      if (expectedItems.length > 0) {
        hint = `Expected: ${expectedItems.join(', ')}`;
      }
    }

    return {
      code,
      column,
      details: error.toString(),
      hint,
      line,
      summary
    };
  };

  const diagnostic = $derived.by(() => {
    const err = validatedState.current.error;
    if (!(err instanceof Error)) {
      return undefined;
    }
    const source =
      validatedState.current.editorMode === 'config'
        ? validatedState.current.mermaid
        : validatedState.current.code;
    return extractDiagnostic(err, source);
  });
</script>

<div class="flex h-full flex-col">
  {#if isMobile}
    <MobileEditor {onUpdate} />
  {:else}
    <DesktopEditor
      {onUpdate}
      onRegisterReveal={(fn) => {
        revealLocation = fn;
      }} />
  {/if}
  {#if showError && diagnostic}
    <div class="flex flex-col border-t border-border text-sm" data-testid={TID.errorContainer}>
      <div
        class="flex flex-wrap items-center justify-between gap-2 bg-muted px-3 py-2 text-foreground">
        <div class="flex items-center gap-2">
          <ExclamationCircleIcon class="size-5 text-destructive" aria-hidden="true" />
          <p class="font-medium">Syntax error</p>
          {#if diagnostic.code}
            <span
              class="rounded bg-destructive/15 px-1.5 py-0.5 font-mono text-xs text-destructive">
              {diagnostic.code}
            </span>
          {/if}
        </div>
        {#if diagnostic.line !== undefined}
          {#if revealLocation}
            <Button
              variant="ghost"
              size="sm"
              class="h-7 gap-1 px-2 font-mono text-xs text-accent hover:bg-primary"
              title="Jump to line in editor"
              onclick={() => revealLocation?.(diagnostic.line ?? 1, diagnostic.column ?? 1)}>
              <JumpToLineIcon class="size-4" aria-hidden="true" />
              Line {diagnostic.line}{diagnostic.column ? `:${diagnostic.column}` : ''}
            </Button>
          {:else}
            <span class="font-mono text-xs text-muted-foreground">
              Line {diagnostic.line}{diagnostic.column ? `:${diagnostic.column}` : ''}
            </span>
          {/if}
        {/if}
      </div>
      <output
        class="max-h-36 space-y-1.5 overflow-auto bg-card p-3 text-xs text-foreground"
        name="mermaid-error"
        for="editor">
        <p class="font-medium">{diagnostic.summary}</p>
        {#if diagnostic.hint}
          <p class="text-muted-foreground">{diagnostic.hint}</p>
        {/if}
        <pre
          class="overflow-x-auto font-mono text-[11px] whitespace-pre-wrap text-muted-foreground">{diagnostic.details}</pre>
      </output>
    </div>
  {/if}
</div>
