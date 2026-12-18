<script lang="ts">
  import Card from '#lib/components/Card/Card.svelte';
  import CopyButton from '#lib/components/CopyButton.svelte';
  import { Button } from '#lib/components/ui/button/index.js';
  import { Input } from '#lib/components/ui/input/index.js';
  import { Separator } from '#lib/components/ui/separator/index.js';
  import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
  import { TID } from '#lib/constants.js';
  import { pickDiagramFile } from '#lib/util/diagramFile.js';
  import {
    copyPNG,
    downloadMMD,
    downloadPNG,
    downloadSVG,
    isClipboardAvailable,
    type ImageSizeMode
  } from '#lib/util/export.js';
  import DownloadIcon from '~icons/material-symbols/download';
  import FileOpenIcon from '~icons/material-symbols/file-open-outline-rounded';
  import WidthIcon from '~icons/material-symbols/width-rounded';

  const imageSize = () => ({ mode: imageSizeMode, size: imageSizeValue });

  const onCopyClipboard = async () => {
    await copyPNG(imageSize());
  };

  const onDownloadPNG = async () => {
    await downloadPNG(imageSize());
  };

  const onDownloadSVG = () => {
    downloadSVG();
  };

  const onDownloadMMD = () => {
    downloadMMD();
  };

  let imageSizeMode: ImageSizeMode = $state('auto');
  let imageSizeValue = $state(1080);
</script>

{#snippet actionButton(text: string, download: (event: Event) => unknown)}
  <Button class="flex-grow" onclick={download} data-testid="download-{text}">
    <DownloadIcon />
    {text}
  </Button>
{/snippet}

<Card title="Actions" isStackable icon={{ component: DownloadIcon, class: 'rotate-180' }}>
  <div class="flex min-w-fit flex-col gap-2 p-2">
    <div class="flex w-full items-center gap-2 py-2 whitespace-nowrap">
      PNG size
      <ToggleGroup.Root
        type="single"
        variant="outline"
        bind:value={imageSizeMode}
        onValueChange={(value) => {
          if (!value) {
            imageSizeMode = 'auto';
          }
        }}>
        <ToggleGroup.Item value="auto">Auto</ToggleGroup.Item>
        <ToggleGroup.Item value="width">Width</ToggleGroup.Item>
        <ToggleGroup.Item value="height">Height</ToggleGroup.Item>
      </ToggleGroup.Root>
      {#if imageSizeMode !== 'auto'}
        <WidthIcon
          class={['size-6 shrink-0 transition-all', imageSizeMode === 'width' && 'rotate-90']} />
      {/if}
      <Input
        type="number"
        min="3"
        max="10000"
        disabled={imageSizeMode === 'auto'}
        bind:value={imageSizeValue} />
    </div>
    <div class="flex gap-2">
      {@render actionButton('PNG', onDownloadPNG)}
      {@render actionButton('SVG', onDownloadSVG)}
    </div>
    <div class="flex gap-2">
      {@render actionButton('MMD', onDownloadMMD)}
      <Button class="flex-grow" onclick={pickDiagramFile} data-testid={TID.openFileButton}>
        <FileOpenIcon />
        Open MMD file
      </Button>
    </div>
    {#if isClipboardAvailable()}
      <Separator />
      <CopyButton onclick={onCopyClipboard} label="Copy Image" />
    {/if}
  </div>
</Card>
