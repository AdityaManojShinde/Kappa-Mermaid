<script lang="ts">
  import { Toaster } from '#lib/components/ui/sonner/index.js';
  import { loadingState } from '#lib/util/loading.svelte.js';
  import { registerOfflineServiceWorker } from '#lib/util/offlineStatus.svelte.js';
  import { toggleDarkTheme } from '#lib/util/state.svelte.js';
  import { loadHashChange } from '#lib/util/util.js';
  import { mode, ModeWatcher } from 'mode-watcher';
  import { onMount, type Snippet } from 'svelte';

  interface Props {
    children: Snippet;
  }

  let { children }: Props = $props();

  onMount(() => {
    window.addEventListener('hashchange', loadHashChange);
    const stopOfflineTracking = registerOfflineServiceWorker();

    return () => {
      window.removeEventListener('hashchange', loadHashChange);
      stopOfflineTracking();
    };
  });

  $effect(() => {
    toggleDarkTheme(mode.current === 'dark');
  });
</script>

<ModeWatcher />
<Toaster />

<main class="h-dvh">
  {@render children()}
</main>

{#if loadingState.loading}
  <div
    class="absolute top-0 left-0 z-50 flex h-screen w-screen justify-center bg-gray-600 align-middle opacity-50">
    <div class="my-auto text-4xl font-bold text-indigo-100">
      <div class="loader mx-auto"></div>
      <div>{loadingState.message}</div>
    </div>
  </div>
{/if}

<style>
  .loader {
    border: 0.45em solid #f3f3f3;
    border-radius: 50%;
    border-top: 0.45em solid #10b981;
    width: 3em;
    height: 3em;
    -webkit-animation: spin 2s linear infinite; /* Safari */
    animation: spin 2s linear infinite;
  }

  /* Safari */
  @-webkit-keyframes spin {
    0% {
      -webkit-transform: rotate(0deg);
    }
    100% {
      -webkit-transform: rotate(360deg);
    }
  }

  @keyframes spin {
    0% {
      transform: rotate(0deg);
    }
    100% {
      transform: rotate(360deg);
    }
  }
</style>
