<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js';
  import * as Dialog from '#lib/components/ui/dialog/index.js';
  import { Input } from '#lib/components/ui/input/index.js';
  import { Switch } from '#lib/components/ui/switch/index.js';
  import { TID } from '#lib/constants.js';
  import {
    engineSettings,
    resetEngineSettings,
    STANDARD_MERMAID_LIMITS,
    updateEngineSettings,
    type AsciiCharset,
    type AsciiPadding
  } from '#lib/util/engineSettings.svelte.js';
  import { notify } from '#lib/util/notify.js';
  import CpuIcon from 'lucide-svelte/icons/cpu';
  import RotateCcwIcon from 'lucide-svelte/icons/rotate-ccw';

  interface Props {
    onOpenChange?: (open: boolean) => void;
    open?: boolean;
  }

  let { onOpenChange, open = $bindable(false) }: Props = $props();

  const handleOpenChange = (nextOpen: boolean) => {
    open = nextOpen;
    onOpenChange?.(nextOpen);
  };

  const handleNumericChange = (
    key: 'maxSourceLength' | 'maxEdges' | 'maxNodes' | 'asciiMaxWidth',
    rawValue: string
  ) => {
    const parsed = Number.parseInt(rawValue, 10);
    if (Number.isNaN(parsed)) {
      if (key === 'asciiMaxWidth') {
        updateEngineSettings({ asciiMaxWidth: 0 });
      }
      return;
    }
    updateEngineSettings({ [key]: parsed });
  };

  const handleCharsetChange = (asciiCharset: AsciiCharset) => {
    updateEngineSettings({ asciiCharset });
  };

  const handlePaddingChange = (asciiPadding: AsciiPadding) => {
    updateEngineSettings({ asciiPadding });
  };

  const handleReset = () => {
    resetEngineSettings();
    notify('Restored default uncapped Kappa engine settings');
  };
</script>

<Dialog.Root {open} onOpenChange={handleOpenChange}>
  <Dialog.Content
    class="max-h-[85vh] max-w-xl overflow-y-auto"
    data-testid={TID.engineSettingsDialog}>
    <Dialog.Header>
      <Dialog.Title class="flex items-center gap-2">
        <CpuIcon class="size-5 text-accent" />
        Mermaid v13 Engine Settings
      </Dialog.Title>
      <Dialog.Description>
        Configure uncapped diagram resource limits and default ASCII/Unicode rendering options.
      </Dialog.Description>
    </Dialog.Header>

    <div class="flex flex-col gap-4 py-2">
      <div
        class="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/40 p-4">
        <div>
          <p class="text-sm font-semibold text-foreground">Uncapped Engine Limits</p>
          <p class="text-xs text-muted-foreground">
            Bypass Mermaid v13 standard integrator caps ({STANDARD_MERMAID_LIMITS.maxSourceLength.toLocaleString()}
            chars / {STANDARD_MERMAID_LIMITS.maxEdges.toLocaleString()} edges / {STANDARD_MERMAID_LIMITS.maxNodes.toLocaleString()}
            nodes).
          </p>
        </div>
        <Switch
          aria-label="Uncapped Engine Limits"
          data-testid={TID.engineUncappedToggle}
          checked={engineSettings.uncapped}
          onCheckedChange={(checked) => updateEngineSettings({ uncapped: checked })} />
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label class="flex flex-col gap-1 text-xs font-medium text-foreground">
          <span>Max Source Chars</span>
          <Input
            type="number"
            min="100"
            step="10000"
            disabled={!engineSettings.uncapped}
            value={engineSettings.uncapped
              ? engineSettings.maxSourceLength
              : STANDARD_MERMAID_LIMITS.maxSourceLength}
            oninput={(event) =>
              handleNumericChange('maxSourceLength', event.currentTarget.value)} />
        </label>

        <label class="flex flex-col gap-1 text-xs font-medium text-foreground">
          <span>Max Edges</span>
          <Input
            type="number"
            min="10"
            step="1000"
            disabled={!engineSettings.uncapped}
            value={engineSettings.uncapped
              ? engineSettings.maxEdges
              : STANDARD_MERMAID_LIMITS.maxEdges}
            oninput={(event) => handleNumericChange('maxEdges', event.currentTarget.value)} />
        </label>

        <label class="flex flex-col gap-1 text-xs font-medium text-foreground">
          <span>Max Nodes</span>
          <Input
            type="number"
            min="10"
            step="1000"
            disabled={!engineSettings.uncapped}
            value={engineSettings.uncapped
              ? engineSettings.maxNodes
              : STANDARD_MERMAID_LIMITS.maxNodes}
            oninput={(event) => handleNumericChange('maxNodes', event.currentTarget.value)} />
        </label>
      </div>

      <div class="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4">
        <p class="text-xs font-semibold text-foreground">Default ASCII / Unicode Options</p>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div class="flex flex-col gap-1 text-xs font-medium text-foreground">
            <span>Charset</span>
            <div class="inline-flex rounded-lg border border-border bg-card p-0.5">
              <button
                type="button"
                class={[
                  'flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors',
                  engineSettings.asciiCharset === 'unicode'
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                ]}
                onclick={() => handleCharsetChange('unicode')}>
                Unicode
              </button>
              <button
                type="button"
                class={[
                  'flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors',
                  engineSettings.asciiCharset === 'ascii'
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                ]}
                onclick={() => handleCharsetChange('ascii')}>
                ASCII
              </button>
            </div>
          </div>

          <div class="flex flex-col gap-1 text-xs font-medium text-foreground">
            <span>Padding</span>
            <div class="inline-flex rounded-lg border border-border bg-card p-0.5">
              <button
                type="button"
                class={[
                  'flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors',
                  engineSettings.asciiPadding === 'compact'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                ]}
                onclick={() => handlePaddingChange('compact')}>
                Compact
              </button>
              <button
                type="button"
                class={[
                  'flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors',
                  engineSettings.asciiPadding === 'roomy'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                ]}
                onclick={() => handlePaddingChange('roomy')}>
                Roomy
              </button>
            </div>
          </div>

          <label class="flex flex-col gap-1 text-xs font-medium text-foreground">
            <span>Max Width (0 = Auto)</span>
            <Input
              type="number"
              min="0"
              step="4"
              value={engineSettings.asciiMaxWidth}
              oninput={(event) =>
                handleNumericChange('asciiMaxWidth', event.currentTarget.value)} />
          </label>
        </div>
      </div>
    </div>

    <Dialog.Footer class="flex flex-wrap justify-between gap-2 sm:justify-between">
      <Button variant="outline" size="sm" onclick={handleReset}>
        <RotateCcwIcon class="size-4" />
        Reset to Defaults
      </Button>
      <Button variant="default" size="sm" onclick={() => handleOpenChange(false)}>Done</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
