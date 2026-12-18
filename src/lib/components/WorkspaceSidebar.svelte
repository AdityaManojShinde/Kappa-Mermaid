<script lang="ts">
  import MarkdownBlockDialog from '#lib/components/MarkdownBlockDialog.svelte';
  import { Button } from '#lib/components/ui/button/index.js';
  import { Input } from '#lib/components/ui/input/index.js';
  import { Separator } from '#lib/components/ui/separator/index.js';
  import { TID } from '#lib/constants.js';
  import { downloadBlob, pickFile } from '#lib/util/browserFile.js';
  import {
    getActiveDiskFile,
    getOpenedDirectory,
    openDiskDirectory,
    openDiskFile,
    openDiskFileFromHandle,
    refreshOpenedDirectory,
    saveDiskFile,
    selectActiveMarkdownBlock,
    subscribeDiskSync,
    type ActiveDiskFile,
    type DiskFolderEntry,
    type OpenedDiskDirectory,
    type OpenDiskFileResult
  } from '#lib/util/diskSync.js';
  import { notify } from '#lib/util/notify.js';
  import { inputState, updateCode } from '#lib/util/state.svelte.js';
  import {
    createDiagram,
    createFolder,
    deleteDiagram,
    deleteFolder,
    duplicateDiagram,
    exportWorkspaceJson,
    flushScheduledDiagramSync,
    importWorkspaceJson,
    initWorkspace,
    moveToFolder,
    openDiagram,
    renameDiagram,
    renameFolder,
    setFolderFilter,
    setSearchQuery,
    setTypeFilter,
    workspaceState
  } from '#lib/util/workspaceState.svelte.js';
  import dayjs from 'dayjs';
  import dayjsRelativeTime from 'dayjs/plugin/relativeTime';
  import { onMount } from 'svelte';
  import AddIcon from '~icons/material-symbols/add-2-rounded';
  import CheckIcon from '~icons/material-symbols/check-rounded';
  import CloseIcon from '~icons/material-symbols/close-rounded';
  import DuplicateIcon from '~icons/material-symbols/content-copy-outline-rounded';
  import FolderAddIcon from '~icons/material-symbols/create-new-folder-outline-rounded';
  import TrashIcon from '~icons/material-symbols/delete-outline-rounded';
  import MoveFolderIcon from '~icons/material-symbols/drive-file-move-outline-rounded';
  import EditIcon from '~icons/material-symbols/edit-outline-rounded';
  import FileOpenIcon from '~icons/material-symbols/file-open-outline-rounded';
  import FolderOpenIcon from '~icons/material-symbols/folder-open-outline-rounded';
  import RefreshIcon from '~icons/material-symbols/refresh-rounded';
  import SaveAsIcon from '~icons/material-symbols/save-as-outline-rounded';
  import SaveIcon from '~icons/material-symbols/save-outline-rounded';
  import SearchIcon from '~icons/material-symbols/search-rounded';
  import DownloadIcon from '~icons/material-symbols/download-rounded';
  import UploadIcon from '~icons/material-symbols/upload-rounded';

  dayjs.extend(dayjsRelativeTime);

  interface Props {
    onClose?: () => void;
    open?: boolean;
  }

  let { onClose, open = $bindable(true) }: Props = $props();

  let activeDiskFile = $state<ActiveDiskFile | null>(getActiveDiskFile());
  let openedDirectory = $state<OpenedDiskDirectory | null>(getOpenedDirectory());

  let creatingFolder = $state(false);
  let newFolderName = $state('');
  let renamingFolderId = $state<string | null>(null);
  let renamingFolderName = $state('');

  let renamingDiagramId = $state<string | null>(null);
  let renamingDiagramTitle = $state('');
  let movingDiagramId = $state<string | null>(null);

  let blockDialogOpen = $state(false);

  onMount(() => {
    if (!workspaceState.isLoaded) {
      void initWorkspace();
    }
    const syncDiskRefs = () => {
      activeDiskFile = getActiveDiskFile();
      openedDirectory = getOpenedDirectory();
    };
    syncDiskRefs();
    return subscribeDiskSync(syncDiskRefs);
  });

  const handleClose = () => {
    open = false;
    onClose?.();
  };

  const handleCreateDiagram = async () => {
    await flushScheduledDiagramSync();
    const folder =
      workspaceState.folderFilter !== 'all' && workspaceState.folderFilter !== 'unfiled'
        ? workspaceState.folderFilter
        : null;
    await createDiagram({ folder, title: 'Untitled Diagram' });
    notify('Created new diagram');
  };

  const handleOpenDiagram = async (id: string) => {
    await flushScheduledDiagramSync();
    openDiagram(id);
  };

  const handleDuplicateDiagram = async (id: string) => {
    await flushScheduledDiagramSync();
    const copy = await duplicateDiagram(id);
    if (copy) {
      notify(`Duplicated "${copy.title}"`);
    }
  };

  const commitRenameDiagram = async () => {
    if (renamingDiagramId && renamingDiagramTitle.trim()) {
      await renameDiagram(renamingDiagramId, renamingDiagramTitle);
    }
    renamingDiagramId = null;
  };

  const handleDeleteDiagram = async (id: string, title: string) => {
    if (await deleteDiagram(id)) {
      notify(`Deleted "${title}"`);
    }
  };

  const handleCreateFolder = async () => {
    const trimmed = newFolderName.trim();
    if (!trimmed) {
      creatingFolder = false;
      return;
    }
    const created = await createFolder(trimmed);
    newFolderName = '';
    creatingFolder = false;
    if (created) {
      setFolderFilter(created.id);
      notify(`Folder "${created.name}" created`);
    }
  };

  const commitRenameFolder = async () => {
    if (renamingFolderId && renamingFolderName.trim()) {
      await renameFolder(renamingFolderId, renamingFolderName);
    }
    renamingFolderId = null;
  };

  const handleDeleteFolder = async (folderId: string) => {
    if (await deleteFolder(folderId)) {
      notify('Folder deleted (diagrams moved to Unfiled)');
    }
  };

  const handleExportWorkspace = async () => {
    try {
      const json = await exportWorkspaceJson();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      downloadBlob(`kappa-workspace-${dayjs().format('YYYY-MM-DD-HHmmss')}.kappa.json`, blob);
      notify('Workspace exported');
    } catch (error) {
      console.error(error);
      notify('Could not export workspace');
    }
  };

  const handleImportWorkspace = () => {
    pickFile('.kappa.json,.json,application/json', async (file) => {
      try {
        const result = await importWorkspaceJson(await file.text(), 'merge');
        notify(
          `Imported ${result.diagrams} diagrams, ${result.folders} folders, ${result.history} history entries`
        );
      } catch (error) {
        console.error(error);
        notify((error as Error).message || 'Invalid .kappa.json workspace file');
      }
    });
  };

  const applyOpenedDiskResult = (result: OpenDiskFileResult | null) => {
    if (!result) {
      return;
    }
    updateCode(result.code, { resetPanZoom: true });
    if (result.isMarkdown && result.blocks.length > 1) {
      blockDialogOpen = true;
    }
    notify(`Loaded ${result.fileName}`);
  };

  const handleOpenDiskFile = async () => {
    try {
      const result = await openDiskFile();
      applyOpenedDiskResult(result);
    } catch (error) {
      console.error(error);
      notify('Could not open file from disk');
    }
  };

  const handleSaveDiskFile = async (forceSaveAs = false) => {
    try {
      const result = await saveDiskFile(inputState.code, { forceSaveAs });
      if (result) {
        notify(`Saved ${result.fileName}`);
      }
    } catch (error) {
      console.error(error);
      notify('Could not save file to disk');
    }
  };

  const handleOpenDirectory = async () => {
    try {
      const dir = await openDiskDirectory();
      if (dir) {
        notify(`Opened folder "${dir.name}" (${dir.entries.length} diagram files)`);
      }
    } catch (error) {
      console.error(error);
      notify('Could not open local folder');
    }
  };

  const handleOpenDirectoryEntry = async (entry: DiskFolderEntry) => {
    try {
      const result = await openDiskFileFromHandle(entry.handle);
      applyOpenedDiskResult(result);
    } catch (error) {
      console.error(error);
      notify(`Could not read ${entry.name}`);
    }
  };

  const handleRefreshDirectory = async () => {
    try {
      const entries = await refreshOpenedDirectory();
      notify(`Refreshed folder (${entries.length} diagram files)`);
    } catch (error) {
      console.error(error);
      notify('Could not refresh folder');
    }
  };

  const handleSelectMarkdownBlock = (blockIndex: number) => {
    try {
      const block = selectActiveMarkdownBlock(blockIndex);
      updateCode(block.code, { resetPanZoom: true });
      notify(`Switched to Markdown block #${block.index + 1}`);
    } catch (error) {
      console.error(error);
      notify('Could not switch Markdown block');
    }
  };

  const selectedFolder = $derived(
    workspaceState.folders.find((folder) => folder.id === workspaceState.folderFilter) ?? null
  );
  const folderNameMap = $derived(
    new Map(workspaceState.folders.map((folder) => [folder.id, folder.name]))
  );
</script>

{#if open}
  <aside
    data-testid={TID.workspaceSidebar}
    aria-label="Workspace sidebar"
    class="flex h-full flex-col overflow-hidden rounded-2xl border-2 border-muted bg-card text-card-foreground">
    <div class="flex h-11 flex-none items-center justify-between gap-2 bg-muted px-3">
      <span class="text-sm font-semibold tracking-tight">Workspace</span>
      <div class="flex items-center gap-1">
        <Button
          size="sm"
          variant="accent"
          data-testid={TID.workspaceCreateButton}
          onclick={handleCreateDiagram}
          title="New Diagram">
          <AddIcon class="size-4" />
          New
        </Button>
        <Button
          size="icon"
          variant="ghost"
          class="size-7"
          aria-label="Close workspace"
          onclick={handleClose}
          title="Close Workspace">
          <CloseIcon class="size-4" />
        </Button>
      </div>
    </div>

    <div class="flex flex-1 flex-col gap-3 overflow-y-auto p-3">
      <!-- Search & Filters -->
      <div class="flex flex-col gap-2">
        <div class="relative">
          <SearchIcon
            class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            data-testid={TID.workspaceSearchInput}
            placeholder="Search diagrams, tags, code…"
            class="h-8 pl-8 text-xs"
            value={workspaceState.searchQuery}
            oninput={(event) => setSearchQuery(event.currentTarget.value)} />
        </div>

        <div class="grid grid-cols-2 gap-1.5">
          <select
            aria-label="Filter by folder"
            class="h-8 rounded-md border border-input bg-background px-2 text-xs shadow-sm"
            value={workspaceState.folderFilter}
            onchange={(event) => setFolderFilter(event.currentTarget.value)}>
            <option value="all">All Folders ({workspaceState.diagrams.length})</option>
            <option value="unfiled">Unfiled</option>
            {#each workspaceState.folders as folder (folder.id)}
              <option value={folder.id}>{folder.name}</option>
            {/each}
          </select>

          <select
            aria-label="Filter by diagram type"
            class="h-8 rounded-md border border-input bg-background px-2 text-xs shadow-sm"
            value={workspaceState.typeFilter}
            onchange={(event) => setTypeFilter(event.currentTarget.value)}>
            <option value="all">All Types</option>
            {#each workspaceState.availableDiagramTypes as diagramType (diagramType)}
              <option value={diagramType}>{diagramType}</option>
            {/each}
          </select>
        </div>

        <!-- Folder actions -->
        <div class="flex flex-wrap items-center justify-between gap-1 text-xs">
          {#if creatingFolder}
            <form
              class="flex w-full items-center gap-1"
              onsubmit={(event) => {
                event.preventDefault();
                void handleCreateFolder();
              }}>
              <Input
                bind:value={newFolderName}
                placeholder="Folder name…"
                aria-label="New folder name"
                class="h-7 flex-1 text-xs" />
              <Button size="icon" variant="accent" type="submit" class="size-7" title="Create">
                <CheckIcon class="size-3.5" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                type="button"
                class="size-7"
                onclick={() => {
                  creatingFolder = false;
                  newFolderName = '';
                }}
                title="Cancel">
                <CloseIcon class="size-3.5" />
              </Button>
            </form>
          {:else if selectedFolder && renamingFolderId === selectedFolder.id}
            <form
              class="flex w-full items-center gap-1"
              onsubmit={(event) => {
                event.preventDefault();
                void commitRenameFolder();
              }}>
              <Input
                bind:value={renamingFolderName}
                aria-label="Rename folder"
                class="h-7 flex-1 text-xs" />
              <Button size="icon" variant="accent" type="submit" class="size-7" title="Save">
                <CheckIcon class="size-3.5" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                type="button"
                class="size-7"
                onclick={() => (renamingFolderId = null)}
                title="Cancel">
                <CloseIcon class="size-3.5" />
              </Button>
            </form>
          {:else}
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded px-1.5 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              onclick={() => (creatingFolder = true)}>
              <FolderAddIcon class="size-3.5" />
              New folder
            </button>
            {#if selectedFolder}
              <div class="flex items-center gap-1">
                <button
                  type="button"
                  class="rounded px-1.5 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  onclick={() => {
                    renamingFolderId = selectedFolder.id;
                    renamingFolderName = selectedFolder.name;
                  }}
                  title="Rename folder">
                  <EditIcon class="size-3.5" />
                </button>
                <button
                  type="button"
                  class="rounded px-1.5 py-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                  onclick={() => handleDeleteFolder(selectedFolder.id)}
                  title="Delete folder">
                  <TrashIcon class="size-3.5" />
                </button>
              </div>
            {/if}
          {/if}
        </div>
      </div>

      <Separator />

      <!-- Saved Workspace Diagrams -->
      <div class="flex flex-col gap-1.5">
        <div class="flex items-center justify-between text-xs text-muted-foreground">
          <span class="font-medium">Diagrams ({workspaceState.filteredDiagrams.length})</span>
          {#if workspaceState.isSyncing}
            <span>Saving…</span>
          {/if}
        </div>

        {#if workspaceState.filteredDiagrams.length === 0}
          <div
            class="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
            No diagrams match your filter. Click <strong>New</strong> to create one.
          </div>
        {:else}
          <ul class="flex flex-col gap-1.5">
            {#each workspaceState.filteredDiagrams as diagram (diagram.id)}
              {@const isActive = diagram.id === workspaceState.activeDiagramId}
              <li
                class={[
                  'group rounded-lg border p-2 transition-colors',
                  isActive
                    ? 'border-accent bg-primary/35'
                    : 'border-border bg-background/50 hover:border-accent/50 hover:bg-muted/50'
                ]}>
                {#if renamingDiagramId === diagram.id}
                  <form
                    class="flex items-center gap-1"
                    onsubmit={(event) => {
                      event.preventDefault();
                      void commitRenameDiagram();
                    }}>
                    <Input
                      bind:value={renamingDiagramTitle}
                      aria-label="Diagram title"
                      class="h-7 flex-1 text-xs"
                      onkeydown={(event) => {
                        if (event.key === 'Escape') renamingDiagramId = null;
                      }} />
                    <Button size="icon" variant="accent" type="submit" class="size-7">
                      <CheckIcon class="size-3.5" />
                    </Button>
                  </form>
                {:else}
                  <div class="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      class="flex min-w-0 flex-1 flex-col text-left"
                      onclick={() => handleOpenDiagram(diagram.id)}>
                      <span
                        class="truncate text-sm font-medium text-foreground"
                        title={diagram.title}>
                        {diagram.title}
                      </span>
                      <div
                        class="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                        {#if diagram.diagramType}
                          <span class="py-0.2 rounded bg-muted px-1.5 font-mono text-[10px]">
                            {diagram.diagramType}
                          </span>
                        {/if}
                        {#if diagram.folder && folderNameMap.has(diagram.folder)}
                          <span class="truncate">{folderNameMap.get(diagram.folder)}</span>
                        {/if}
                        <span>{dayjs(diagram.updatedAt).fromNow()}</span>
                      </div>
                    </button>

                    <div class="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        class="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        title="Rename"
                        onclick={() => {
                          renamingDiagramId = diagram.id;
                          renamingDiagramTitle = diagram.title;
                        }}>
                        <EditIcon class="size-3.5" />
                      </button>
                      <button
                        type="button"
                        class="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        title="Duplicate"
                        onclick={() => handleDuplicateDiagram(diagram.id)}>
                        <DuplicateIcon class="size-3.5" />
                      </button>
                      <button
                        type="button"
                        class="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        title="Move to folder"
                        onclick={() => {
                          movingDiagramId = movingDiagramId === diagram.id ? null : diagram.id;
                        }}>
                        <MoveFolderIcon class="size-3.5" />
                      </button>
                      <button
                        type="button"
                        data-testid={TID.workspaceDeleteButton}
                        aria-label={`Delete ${diagram.title}`}
                        class="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                        title="Delete"
                        onclick={() => handleDeleteDiagram(diagram.id, diagram.title)}>
                        <TrashIcon class="size-3.5" />
                      </button>
                    </div>
                  </div>

                  {#if movingDiagramId === diagram.id}
                    <div class="mt-2 flex items-center gap-1.5">
                      <select
                        aria-label="Destination folder"
                        class="h-7 flex-1 rounded border border-input bg-background px-2 text-xs"
                        value={diagram.folder ?? ''}
                        onchange={async (event) => {
                          const value = event.currentTarget.value;
                          await moveToFolder(diagram.id, value || null);
                          movingDiagramId = null;
                        }}>
                        <option value="">Unfiled</option>
                        {#each workspaceState.folders as folder (folder.id)}
                          <option value={folder.id}>{folder.name}</option>
                        {/each}
                      </select>
                    </div>
                  {/if}
                {/if}
              </li>
            {/each}
          </ul>
        {/if}
      </div>

      <Separator />

      <!-- Direct Disk Sync (.mmd / .mermaid / .md / .txt) -->
      <div class="flex flex-col gap-2">
        <span class="text-xs font-medium text-muted-foreground">Local Disk Sync</span>

        {#if activeDiskFile}
          <div
            class="flex flex-col gap-1.5 rounded-lg border border-accent/40 bg-primary/20 p-2 text-xs">
            <div class="flex items-center justify-between gap-2">
              <span class="truncate font-medium text-foreground" title={activeDiskFile.name}>
                {activeDiskFile.name}
              </span>
              {#if activeDiskFile.handle}
                <span
                  class="rounded bg-accent/20 px-1.5 py-0.5 text-[10px] font-medium text-accent">
                  Linked
                </span>
              {/if}
            </div>
            {#if activeDiskFile.isMarkdown && (activeDiskFile.markdownBlocks?.length ?? 0) > 0}
              <button
                type="button"
                class="flex items-center justify-between rounded border border-border bg-background/70 px-2 py-1 text-left text-[11px] hover:border-accent"
                onclick={() => (blockDialogOpen = true)}>
                <span>
                  Block #{(activeDiskFile.blockIndex ?? 0) + 1} of
                  {activeDiskFile.markdownBlocks?.length ?? 0}
                </span>
                <span class="font-medium text-accent">Switch</span>
              </button>
            {/if}
          </div>
        {/if}

        <div class="grid grid-cols-2 gap-1.5">
          <Button size="sm" variant="outline" onclick={handleOpenDiskFile}>
            <FileOpenIcon class="size-3.5" />
            Open File
          </Button>
          <Button size="sm" variant="outline" onclick={handleOpenDirectory}>
            <FolderOpenIcon class="size-3.5" />
            Open Folder
          </Button>
          <Button size="sm" variant="outline" onclick={() => handleSaveDiskFile(false)}>
            <SaveIcon class="size-3.5" />
            Save
          </Button>
          <Button size="sm" variant="outline" onclick={() => handleSaveDiskFile(true)}>
            <SaveAsIcon class="size-3.5" />
            Save As
          </Button>
        </div>

        {#if openedDirectory}
          <div class="flex flex-col gap-1 rounded-lg border bg-background/50 p-2">
            <div class="flex items-center justify-between gap-1 text-xs">
              <span class="truncate font-medium text-foreground">{openedDirectory.name}</span>
              {#if openedDirectory.handle}
                <button
                  type="button"
                  class="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  title="Refresh folder"
                  onclick={handleRefreshDirectory}>
                  <RefreshIcon class="size-3.5" />
                </button>
              {/if}
            </div>
            {#if openedDirectory.entries.length === 0}
              <span class="text-[11px] text-muted-foreground">
                No .mmd, .mermaid, .md, or .txt files found.
              </span>
            {:else}
              <ul class="flex max-h-36 flex-col gap-0.5 overflow-y-auto text-xs">
                {#each openedDirectory.entries as entry (entry.path)}
                  <li>
                    <button
                      type="button"
                      class="w-full truncate rounded px-1.5 py-1 text-left text-muted-foreground hover:bg-muted hover:text-foreground"
                      title={entry.path}
                      onclick={() => handleOpenDirectoryEntry(entry)}>
                      {entry.path}
                    </button>
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
        {/if}
      </div>

      <Separator />

      <!-- Full .kappa.json Backup / Restore -->
      <div class="flex flex-col gap-2">
        <span class="text-xs font-medium text-muted-foreground">
          Workspace Backup (.kappa.json)
        </span>
        <div class="grid grid-cols-2 gap-1.5">
          <Button
            size="sm"
            variant="outline"
            data-testid={TID.workspaceExportButton}
            onclick={handleExportWorkspace}>
            <DownloadIcon class="size-3.5" />
            Export
          </Button>
          <Button
            size="sm"
            variant="outline"
            data-testid={TID.workspaceImportButton}
            onclick={handleImportWorkspace}>
            <UploadIcon class="size-3.5" />
            Import
          </Button>
        </div>
      </div>
    </div>
  </aside>
{/if}

<MarkdownBlockDialog
  bind:open={blockDialogOpen}
  blocks={activeDiskFile?.markdownBlocks ?? []}
  activeIndex={activeDiskFile?.blockIndex ?? 0}
  fileName={activeDiskFile?.name}
  onSelect={handleSelectMarkdownBlock} />
