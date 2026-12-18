<script lang="ts">
  import * as Dialog from '#lib/components/ui/dialog/index.js';
  import ShieldIcon from '~icons/material-symbols/shield-lock-outline-rounded';
</script>

<Dialog.Root>
  <Dialog.Trigger>
    <ShieldIcon />
  </Dialog.Trigger>
  <Dialog.Content class="max-h-full overflow-hidden overflow-y-auto p-12">
    <Dialog.Header>
      <Dialog.Title class="flex items-center gap-2 text-xl">
        <ShieldIcon class="size-8 text-emerald-600" />
        Data security
      </Dialog.Title>
    </Dialog.Header>

    <p class="text-xl font-semibold">Your diagrams never leave your browser.</p>
    <p>They are stored locally in the URL hash and your browser storage.</p>
    <p>
      Kappa is a 100% open-source, client-side, air-gapped studio with zero telemetry, zero
      analytics, and zero external network requests.
    </p>
  </Dialog.Content>
</Dialog.Root>
