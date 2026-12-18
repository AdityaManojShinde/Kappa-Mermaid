<script lang="ts">
  import Card from '#lib/components/Card/Card.svelte';
  import CopyButton from '#lib/components/CopyButton.svelte';
  import { Button } from '#lib/components/ui/button/index.js';
  import { Input } from '#lib/components/ui/input/index.js';
  import { Separator } from '#lib/components/ui/separator/index.js';
  import { Switch } from '#lib/components/ui/switch/index.js';
  import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
  import { TID } from '#lib/constants.js';
  import { pickDiagramFile } from '#lib/util/diagramFile.js';
  import { saveDiskFile } from '#lib/util/diskSync.js';
  import {
    copyPNG,
    downloadHTML,
    downloadMMD,
    downloadMarkdown,
    downloadPNG,
    downloadSVG,
    getMarkdownSnippet,
    isClipboardAvailable,
    printDiagram,
    type ImageSizeMode
  } from '#lib/util/export.js';
  import { notify } from '#lib/util/notify.js';
  import { inputState } from '#lib/util/state.svelte.js';
  import { copyToClipboard } from '#lib/util/util.js';
  import DownloadIcon from '~icons/material-symbols/download';
  import FileOpenIcon from '~icons/material-symbols/file-open-outline-rounded';
  import PrintIcon from '~icons/material-symbols/print-outline-rounded';
  import SaveIcon from '~icons/material-symbols/save-outline-rounded';
  import WidthIcon from '~icons/material-symbols/width-rounded';

  let imageSizeMode: ImageSizeMode = $state('auto');
  let imageSizeValue = $state(1080);
  let transparentPng = $state(false);

  const imageSize = () => ({
    mode: imageSizeMode,
    size: imageSizeValue,
    transparent: transparentPng
  });

  const onCopyClipboard = async () => {
    await copyPNG(imageSize());
  };

  const onCopyMarkdown = async () => {
    await copyToClipboard(getMarkdownSnippet());
  };

  const onDownloadPNG = async () => {
    await downloadPNG(imageSize());
  };

  const onDownloadSVG = () => {
    downloadSVG({ transparent: transparentPng });
  };

  const onDownloadMMD = () => {
    downloadMMD();
  };

  const onDownloadHTML = () => {
    try {
      downloadHTML();
    } catch (error) {
      console.error(error);
      notify('Render a diagram before exporting HTML');
    }
  };

  const onDownloadMarkdown = () => {
    downloadMarkdown();
  };

  const onSaveToDisk = async () => {
    try {
      const result = await saveDiskFile(inputState.code);
      if (result) {
        notify(`Saved ${result.fileName}`);
      }
    } catch (error) {
      console.error(error);
      notify('Could not save file to disk');
    }
  };

  const onPrintDiagram = () => {
    printDiagram();
  };
</script>

{#snippet actionButton(
  text: string,
  download: (event: Event) => unknown,
  testId = `download-${text}`
)}
  <Button class="flex-grow" onclick={download} data-testid={testId}>
    <DownloadIcon />
    {text}
  </Button>
{/snippet}

<Card title="Actions" isStackable icon={{ component: DownloadIcon, class: 'rotate-180' }}>
  <div class="flex min-w-fit flex-col gap-2 p-2">
    <div class="flex w-full items-center gap-2 py-1 whitespace-nowrap">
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
    <label class="flex items-center justify-between gap-2 px-1 py-1 text-sm">
      <span>Transparent PNG / SVG</span>
      <Switch
        id="png-transparent"
        data-testid={TID.pngTransparentToggle}
        bind:checked={transparentPng} />
    </label>
    <div class="grid grid-cols-2 gap-2">
      {@render actionButton('PNG', onDownloadPNG, TID.downloadPNG)}
      {@render actionButton('SVG', onDownloadSVG, TID.downloadSVG)}
      {@render actionButton('HTML', onDownloadHTML, TID.downloadHTML)}
      {@render actionButton('Markdown', onDownloadMarkdown, TID.downloadMarkdown)}
      {@render actionButton('MMD', onDownloadMMD, TID.downloadMMD)}
      <Button class="flex-grow" onclick={pickDiagramFile} data-testid={TID.openFileButton}>
        <FileOpenIcon />
        Open File
      </Button>
      <Button class="flex-grow" variant="outline" onclick={onSaveToDisk}>
        <SaveIcon />
        Save to Disk
      </Button>
      <Button
        class="flex-grow"
        variant="outline"
        onclick={onPrintDiagram}
        data-testid={TID.printDiagramButton}>
        <PrintIcon />
        Print / PDF
      </Button>
    </div>
    <Separator />
    <div class="flex flex-wrap gap-2">
      {#if isClipboardAvailable()}
        <div class="flex flex-grow">
          <CopyButton onclick={onCopyClipboard} label="Copy Image" />
        </div>
      {/if}
      <div class="flex flex-grow">
        <CopyButton onclick={onCopyMarkdown} label="Copy Markdown" />
      </div>
    </div>
  </div>
</Card>
