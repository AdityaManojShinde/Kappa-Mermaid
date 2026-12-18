<script lang="ts">
  import { buttonVariants } from '#lib/components/ui/button/index.js';
  import * as Dialog from '#lib/components/ui/dialog/index.js';
  import { offlineStatus, refreshCachedAssetsCount } from '#lib/util/offlineStatus.svelte.js';
  import { cn } from '#lib/utils.js';
  import DatabaseIcon from 'lucide-svelte/icons/database';
  import ShieldCheckIcon from 'lucide-svelte/icons/shield-check';
  import WifiIcon from 'lucide-svelte/icons/wifi';
  import WifiOffIcon from 'lucide-svelte/icons/wifi-off';
  import ShieldIcon from '~icons/material-symbols/shield-lock-outline-rounded';

  const swLabel = $derived.by(() => {
    switch (offlineStatus.swState) {
      case 'ready': {
        return 'Active & Precached';
      }
      case 'installing': {
        return 'Installing Cache…';
      }
      case 'error': {
        return 'Registration Error';
      }
      default: {
        return 'Browser Unsupported';
      }
    }
  });
</script>

<Dialog.Root
  onOpenChange={(open) => {
    if (open) {
      void refreshCachedAssetsCount();
    }
  }}>
  <Dialog.Trigger
    class={cn(buttonVariants({ size: 'icon', variant: 'ghost' }))}
    title="100% Air-Gapped & Offline Verification"
    aria-label="100% Air-Gapped & Offline Verification">
    <ShieldIcon />
  </Dialog.Trigger>
  <Dialog.Content class="max-h-[85vh] max-w-lg overflow-y-auto p-6 sm:p-8">
    <Dialog.Header>
      <Dialog.Title class="flex items-center gap-2 text-xl">
        <ShieldCheckIcon class="size-6 text-accent" />
        100% Air-Gapped & Offline Verification
      </Dialog.Title>
      <Dialog.Description>
        Your diagrams, configs, and workspace history never leave this device.
      </Dialog.Description>
    </Dialog.Header>

    <div class="flex flex-col gap-3 py-2 text-sm">
      <div
        class="grid grid-cols-1 gap-2 rounded-xl border border-border bg-muted/40 p-4 sm:grid-cols-3">
        <div class="flex flex-col gap-1">
          <span class="text-[11px] font-medium text-muted-foreground uppercase">
            Service Worker
          </span>
          <span class="text-xs font-semibold text-foreground">{swLabel}</span>
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-[11px] font-medium text-muted-foreground uppercase">
            Precached Assets
          </span>
          <span class="font-mono text-xs font-semibold text-foreground">
            {offlineStatus.cachedAssetsCount} files
          </span>
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-[11px] font-medium text-muted-foreground uppercase">Connection</span>
          <span class="flex items-center gap-1 text-xs font-semibold text-foreground">
            {#if offlineStatus.isOnline}
              <WifiIcon class="size-3.5 text-accent" />
              Online
            {:else}
              <WifiOffIcon class="size-3.5 text-amber-500" />
              Offline
            {/if}
          </span>
        </div>
      </div>

      <div class="rounded-xl border border-border bg-card p-4 text-xs leading-relaxed">
        <p class="font-semibold text-foreground">Zero Telemetry & Zero Network Policy</p>
        <p class="mt-1 text-muted-foreground">
          Kappa executes Mermaid v13, Monaco JSON schema validation, Iconify icon packs, and all
          SVG/PNG/HTML/ASCII exporters strictly in-browser. No analytics trackers, external
          renderers (mermaid.ink/Kroki), remote schemas, or Gist fetchers exist in the runtime.
        </p>
      </div>

      <div class="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 p-4 text-xs">
        <DatabaseIcon class="mt-0.5 size-4 shrink-0 text-accent" />
        <div class="text-muted-foreground">
          <p class="font-semibold text-foreground">Local Persistence</p>
          <p class="mt-1">
            Diagrams, folders, and unlimited snapshot history are stored locally in browser
            <strong>IndexedDB</strong> (<code class="font-mono">kappa-workspace-v1</code>),
            <strong>localStorage</strong>, and URL <code class="font-mono">#pako:</code> hashes, with
            optional direct disk sync via the File System Access API.
          </p>
        </div>
      </div>
    </div>
  </Dialog.Content>
</Dialog.Root>
