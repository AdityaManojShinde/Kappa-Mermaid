import { downloadBlob } from './browserFile';
import {
  extractMermaidBlocks,
  replaceMermaidBlock,
  type MermaidMarkdownBlock
} from './markdownBlocks';

export const DIAGRAM_FILE_EXTENSIONS = ['.mmd', '.mermaid', '.md', '.txt'] as const;
export const DIAGRAM_FILE_ACCEPT = DIAGRAM_FILE_EXTENSIONS.join(',');

export interface FileSystemWritableFileStreamLike {
  write: (data: string | Blob | BufferSource) => Promise<void>;
  close: () => Promise<void>;
}

export interface FileSystemHandleLike {
  kind: 'file' | 'directory';
  name: string;
}

export interface FileSystemFileHandleLike extends FileSystemHandleLike {
  kind: 'file';
  getFile: () => Promise<File>;
  createWritable?: () => Promise<FileSystemWritableFileStreamLike>;
}

export interface FileSystemDirectoryHandleLike extends FileSystemHandleLike {
  kind: 'directory';
  values?: () => AsyncIterable<FileSystemHandleLike>;
  entries?: () => AsyncIterable<[string, FileSystemHandleLike]>;
}

interface PickerFileType {
  accept: Record<string, string[]>;
  description: string;
}

interface WindowWithFsAccess {
  showDirectoryPicker?: (options?: {
    mode?: 'read' | 'readwrite';
  }) => Promise<FileSystemDirectoryHandleLike>;
  showOpenFilePicker?: (options?: {
    excludeAcceptAllOption?: boolean;
    multiple?: boolean;
    types?: PickerFileType[];
  }) => Promise<FileSystemFileHandleLike[]>;
  showSaveFilePicker?: (options?: {
    excludeAcceptAllOption?: boolean;
    suggestedName?: string;
    types?: PickerFileType[];
  }) => Promise<FileSystemFileHandleLike>;
}

export interface ActiveDiskFile {
  blockIndex?: number;
  handle?: FileSystemFileHandleLike;
  isMarkdown: boolean;
  lastSyncedAt: number;
  markdownBlocks?: MermaidMarkdownBlock[];
  name: string;
  rawContent: string;
}

export interface OpenDiskFileResult {
  activeBlockIndex?: number;
  blocks: MermaidMarkdownBlock[];
  code: string;
  fileName: string;
  handle?: FileSystemFileHandleLike;
  isMarkdown: boolean;
  rawContent: string;
  usedNativePicker: boolean;
}

export interface SaveDiskFileResult {
  content: string;
  fileName: string;
  handle?: FileSystemFileHandleLike;
  savedWithNativeApi: boolean;
  wroteInPlace: boolean;
}

export interface DiskFolderEntry {
  handle: FileSystemFileHandleLike;
  isMarkdown: boolean;
  kind: 'file';
  name: string;
  path: string;
}

export interface OpenedDiskDirectory {
  entries: DiskFolderEntry[];
  handle?: FileSystemDirectoryHandleLike;
  name: string;
  usedNativePicker: boolean;
}

const IGNORED_DIRECTORY_NAMES = new Set(['.git', '.svelte-kit', 'dist', 'node_modules']);

const DIAGRAM_PICKER_TYPES: PickerFileType[] = [
  {
    accept: {
      'text/markdown': ['.md'],
      'text/plain': ['.mmd', '.mermaid', '.txt']
    },
    description: 'Mermaid & Markdown Diagram Files'
  }
];

let activeFile: ActiveDiskFile | null = null;
let openedDirectory: OpenedDiskDirectory | null = null;
const listeners = new Set<() => void>();

const emitChange = (): void => {
  for (const listener of listeners) {
    listener();
  }
};

export const subscribeDiskSync = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const isSupportedDiagramFileName = (fileName: string): boolean => {
  const lower = fileName.toLowerCase();
  return DIAGRAM_FILE_EXTENSIONS.some((ext) => lower.endsWith(ext));
};

export const isMarkdownFileName = (fileName: string): boolean =>
  /\.(?:md|markdown)$/i.test(fileName);

const getFsWindow = (): WindowWithFsAccess | undefined =>
  typeof window === 'undefined' ? undefined : (window as unknown as WindowWithFsAccess);

export const hasFileSystemAccess = (): boolean =>
  typeof getFsWindow()?.showOpenFilePicker === 'function';

export const hasDirectoryPicker = (): boolean =>
  typeof getFsWindow()?.showDirectoryPicker === 'function';

export const getActiveDiskFile = (): ActiveDiskFile | null => activeFile;

export const setActiveDiskFile = (next: ActiveDiskFile | null): void => {
  activeFile = next;
  emitChange();
};

export const clearActiveDiskFile = (): void => {
  activeFile = null;
  emitChange();
};

export const getOpenedDirectory = (): OpenedDiskDirectory | null => openedDirectory;

export const clearOpenedDirectory = (): void => {
  openedDirectory = null;
  emitChange();
};

const isAbortError = (error: unknown): boolean =>
  error instanceof Error && error.name === 'AbortError';

const parseOpenedContent = (
  fileName: string,
  rawContent: string,
  requestedBlockIndex?: number
): {
  activeBlockIndex?: number;
  blocks: MermaidMarkdownBlock[];
  code: string;
  isMarkdown: boolean;
} => {
  const isMarkdown = isMarkdownFileName(fileName);
  if (!isMarkdown) {
    return {
      blocks: [],
      code: rawContent,
      isMarkdown: false
    };
  }

  const blocks = extractMermaidBlocks(rawContent);
  if (blocks.length === 0) {
    return {
      blocks: [],
      code: rawContent,
      isMarkdown: true
    };
  }

  const resolvedIndex =
    requestedBlockIndex !== undefined &&
    requestedBlockIndex >= 0 &&
    requestedBlockIndex < blocks.length
      ? requestedBlockIndex
      : 0;

  return {
    activeBlockIndex: resolvedIndex,
    blocks,
    code: blocks[resolvedIndex].code,
    isMarkdown: true
  };
};

const pickViaInputElement = (options: {
  accept?: string;
  directory?: boolean;
}): Promise<FileList | null> =>
  new Promise<FileList | null>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    if (options.accept) {
      input.accept = options.accept;
    }
    if (options.directory) {
      input.multiple = true;
      input.setAttribute('webkitdirectory', '');
    }

    let settled = false;
    const finish = (files: FileList | null) => {
      if (settled) return;
      settled = true;
      resolve(files && files.length > 0 ? files : null);
    };

    input.addEventListener('change', () => finish(input.files), { once: true });
    input.addEventListener('cancel', () => finish(null), { once: true });
    input.click();
  });

const activateLoadedFile = (params: {
  activeBlockIndex?: number;
  blocks: MermaidMarkdownBlock[];
  code: string;
  fileName: string;
  handle?: FileSystemFileHandleLike;
  isMarkdown: boolean;
  rawContent: string;
  usedNativePicker: boolean;
}): OpenDiskFileResult => {
  activeFile = {
    blockIndex: params.activeBlockIndex,
    handle: params.handle,
    isMarkdown: params.isMarkdown,
    lastSyncedAt: Date.now(),
    markdownBlocks: params.isMarkdown ? params.blocks : undefined,
    name: params.fileName,
    rawContent: params.rawContent
  };
  emitChange();
  return {
    activeBlockIndex: params.activeBlockIndex,
    blocks: params.blocks,
    code: params.code,
    fileName: params.fileName,
    handle: params.handle,
    isMarkdown: params.isMarkdown,
    rawContent: params.rawContent,
    usedNativePicker: params.usedNativePicker
  };
};

/**
 * Reads an already-acquired `FileSystemFileHandle` (for instance from an opened folder),
 * extracts Markdown Mermaid blocks if `.md`, and marks it as the active disk file.
 */
export const openDiskFileFromHandle = async (
  handle: FileSystemFileHandleLike,
  options: { blockIndex?: number } = {}
): Promise<OpenDiskFileResult> => {
  const file = await handle.getFile();
  const rawContent = await file.text();
  const parsed = parseOpenedContent(file.name, rawContent, options.blockIndex);
  return activateLoadedFile({
    ...parsed,
    fileName: file.name,
    handle,
    rawContent,
    usedNativePicker: true
  });
};

/**
 * Opens a `.mmd`, `.mermaid`, `.md`, or `.txt` file using the File System Access API
 * (`showOpenFilePicker`), falling back seamlessly to `<input type="file">`.
 * Returns `null` if the user cancels.
 */
export const openDiskFile = async (
  options: { blockIndex?: number } = {}
): Promise<OpenDiskFileResult | null> => {
  const fsWindow = getFsWindow();
  if (fsWindow?.showOpenFilePicker) {
    try {
      const [handle] = await fsWindow.showOpenFilePicker({
        excludeAcceptAllOption: false,
        multiple: false,
        types: DIAGRAM_PICKER_TYPES
      });
      if (!handle) {
        return null;
      }
      return await openDiskFileFromHandle(handle, options);
    } catch (error) {
      if (isAbortError(error)) {
        return null;
      }
      throw error;
    }
  }

  if (typeof document === 'undefined') {
    throw new Error('File picker is unavailable outside a browser environment');
  }

  const files = await pickViaInputElement({ accept: DIAGRAM_FILE_ACCEPT });
  const file = files?.[0];
  if (!file) {
    return null;
  }
  const rawContent = await file.text();
  const parsed = parseOpenedContent(file.name, rawContent, options.blockIndex);
  return activateLoadedFile({
    ...parsed,
    fileName: file.name,
    rawContent,
    usedNativePicker: false
  });
};

/**
 * Switches which ```` ```mermaid ```` block is targeted when editing an open `.md` file.
 */
export const selectActiveMarkdownBlock = (blockIndex: number): MermaidMarkdownBlock => {
  if (!activeFile || !activeFile.isMarkdown) {
    throw new Error('No active Markdown file is open');
  }
  const blocks = activeFile.markdownBlocks ?? [];
  if (!Number.isInteger(blockIndex) || blockIndex < 0 || blockIndex >= blocks.length) {
    throw new RangeError(`Markdown block index ${blockIndex} out of range`);
  }
  activeFile = {
    ...activeFile,
    blockIndex
  };
  emitChange();
  return blocks[blockIndex];
};

const wrapAsMarkdownBlock = (code: string): string => {
  const normalized = code.replaceAll('\r\n', '\n').replace(/\n$/, '');
  const fence = normalized.includes('```') ? '````' : '```';
  return `${fence}mermaid\n${normalized}\n${fence}\n`;
};

const buildSavePayload = (
  code: string,
  targetFileName: string,
  requestedBlockIndex?: number
): {
  blockIndex?: number;
  content: string;
  isMarkdown: boolean;
  markdownBlocks?: MermaidMarkdownBlock[];
} => {
  const targetIsMarkdown = isMarkdownFileName(targetFileName);
  if (!targetIsMarkdown) {
    return { content: code, isMarkdown: false };
  }

  if (activeFile?.isMarkdown && (activeFile.markdownBlocks?.length ?? 0) > 0) {
    const blocks = activeFile.markdownBlocks ?? [];
    const blockIdx = requestedBlockIndex ?? activeFile.blockIndex ?? 0;
    if (blockIdx >= 0 && blockIdx < blocks.length) {
      const content = replaceMermaidBlock(activeFile.rawContent, blockIdx, code);
      return {
        blockIndex: blockIdx,
        content,
        isMarkdown: true,
        markdownBlocks: extractMermaidBlocks(content)
      };
    }
  }

  const content = wrapAsMarkdownBlock(code);
  const blocks = extractMermaidBlocks(content);
  return {
    blockIndex: blocks.length > 0 ? 0 : undefined,
    content,
    isMarkdown: true,
    markdownBlocks: blocks
  };
};

const writeToHandle = async (handle: FileSystemFileHandleLike, content: string): Promise<void> => {
  if (!handle.createWritable) {
    throw new Error(`File handle "${handle.name}" is read-only`);
  }
  const writable = await handle.createWritable();
  await writable.write(content);
  await writable.close();
};

/**
 * Saves diagram code to disk:
 * - Writes in-place to the active `FileSystemFileHandle` when available (unless `forceSaveAs` is set).
 * - Otherwise prompts `showSaveFilePicker` when supported.
 * - Falls back to a browser Blob download when File System Access API is unavailable.
 * For `.md` files with fenced blocks, surgically updates only the active ```` ```mermaid ```` block.
 */
export const saveDiskFile = async (
  code: string,
  options: { blockIndex?: number; fileName?: string; forceSaveAs?: boolean } = {}
): Promise<SaveDiskFileResult | null> => {
  const fsWindow = getFsWindow();
  const forceSaveAs = options.forceSaveAs ?? false;

  if (!forceSaveAs && activeFile?.handle?.createWritable) {
    const targetName = activeFile.name;
    const payload = buildSavePayload(code, targetName, options.blockIndex);
    await writeToHandle(activeFile.handle, payload.content);
    activeFile = {
      ...activeFile,
      blockIndex: payload.blockIndex,
      isMarkdown: payload.isMarkdown,
      lastSyncedAt: Date.now(),
      markdownBlocks: payload.markdownBlocks,
      rawContent: payload.content
    };
    emitChange();
    return {
      content: payload.content,
      fileName: targetName,
      handle: activeFile.handle,
      savedWithNativeApi: true,
      wroteInPlace: true
    };
  }

  const suggestedName = options.fileName ?? activeFile?.name ?? 'diagram.mmd';

  if (fsWindow?.showSaveFilePicker) {
    let handle: FileSystemFileHandleLike;
    try {
      handle = await fsWindow.showSaveFilePicker({
        excludeAcceptAllOption: false,
        suggestedName,
        types: DIAGRAM_PICKER_TYPES
      });
    } catch (error) {
      if (isAbortError(error)) {
        return null;
      }
      throw error;
    }

    const payload = buildSavePayload(code, handle.name, options.blockIndex);
    await writeToHandle(handle, payload.content);
    activeFile = {
      blockIndex: payload.blockIndex,
      handle,
      isMarkdown: payload.isMarkdown,
      lastSyncedAt: Date.now(),
      markdownBlocks: payload.markdownBlocks,
      name: handle.name,
      rawContent: payload.content
    };
    emitChange();
    return {
      content: payload.content,
      fileName: handle.name,
      handle,
      savedWithNativeApi: true,
      wroteInPlace: false
    };
  }

  const payload = buildSavePayload(code, suggestedName, options.blockIndex);
  if (typeof document !== 'undefined') {
    downloadBlob(suggestedName, new Blob([payload.content], { type: 'text/plain;charset=utf-8' }));
  }
  activeFile = {
    blockIndex: payload.blockIndex,
    handle: activeFile?.handle,
    isMarkdown: payload.isMarkdown,
    lastSyncedAt: Date.now(),
    markdownBlocks: payload.markdownBlocks,
    name: suggestedName,
    rawContent: payload.content
  };
  emitChange();

  return {
    content: payload.content,
    fileName: suggestedName,
    savedWithNativeApi: false,
    wroteInPlace: false
  };
};

const iterateDirectoryEntries = async function* (
  dirHandle: FileSystemDirectoryHandleLike
): AsyncGenerator<FileSystemHandleLike> {
  if (typeof dirHandle.values === 'function') {
    for await (const entry of dirHandle.values()) {
      yield entry;
    }
    return;
  }
  if (typeof dirHandle.entries === 'function') {
    for await (const [, entry] of dirHandle.entries()) {
      yield entry;
    }
  }
};

const scanDirectoryRecursive = async (
  dirHandle: FileSystemDirectoryHandleLike,
  prefix: string,
  depth: number,
  maxDepth: number,
  results: DiskFolderEntry[]
): Promise<void> => {
  if (depth > maxDepth) {
    return;
  }
  for await (const entry of iterateDirectoryEntries(dirHandle)) {
    const entryPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.kind === 'file') {
      if (isSupportedDiagramFileName(entry.name)) {
        results.push({
          handle: entry as FileSystemFileHandleLike,
          isMarkdown: isMarkdownFileName(entry.name),
          kind: 'file',
          name: entry.name,
          path: entryPath
        });
      }
    } else if (entry.kind === 'directory' && !IGNORED_DIRECTORY_NAMES.has(entry.name)) {
      await scanDirectoryRecursive(
        entry as FileSystemDirectoryHandleLike,
        entryPath,
        depth + 1,
        maxDepth,
        results
      );
    }
  }
};

const sortDirectoryEntries = (entries: DiskFolderEntry[]): DiskFolderEntry[] =>
  entries.sort((a, b) => a.path.localeCompare(b.path));

/**
 * Opens a local folder via `showDirectoryPicker`, or `<input webkitdirectory>` fallback,
 * indexing supported `.mmd`, `.mermaid`, `.md`, and `.txt` files.
 */
export const openDiskDirectory = async (
  options: { maxDepth?: number } = {}
): Promise<OpenedDiskDirectory | null> => {
  const maxDepth = options.maxDepth ?? 4;
  const fsWindow = getFsWindow();

  if (fsWindow?.showDirectoryPicker) {
    try {
      const dirHandle = await fsWindow.showDirectoryPicker({ mode: 'readwrite' });
      const entries: DiskFolderEntry[] = [];
      await scanDirectoryRecursive(dirHandle, '', 0, maxDepth, entries);
      sortDirectoryEntries(entries);
      openedDirectory = {
        entries,
        handle: dirHandle,
        name: dirHandle.name,
        usedNativePicker: true
      };
      emitChange();
      return openedDirectory;
    } catch (error) {
      if (isAbortError(error)) {
        return null;
      }
      throw error;
    }
  }

  if (typeof document === 'undefined') {
    throw new Error('Directory picker is unavailable outside a browser environment');
  }

  const fileList = await pickViaInputElement({ directory: true });
  if (!fileList) {
    return null;
  }

  const entries: DiskFolderEntry[] = [];
  let rootName = 'Workspace Folder';

  for (const file of Array.from(fileList)) {
    if (!isSupportedDiagramFileName(file.name)) {
      continue;
    }
    const relPath =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const slashIndex = relPath.indexOf('/');
    if (slashIndex > 0) {
      rootName = relPath.slice(0, slashIndex);
    }
    const displayPath = slashIndex > 0 ? relPath.slice(slashIndex + 1) : relPath;
    entries.push({
      handle: {
        getFile: () => Promise.resolve(file),
        kind: 'file',
        name: file.name
      },
      isMarkdown: isMarkdownFileName(file.name),
      kind: 'file',
      name: file.name,
      path: displayPath
    });
  }

  sortDirectoryEntries(entries);
  openedDirectory = {
    entries,
    name: rootName,
    usedNativePicker: false
  };
  emitChange();
  return openedDirectory;
};

/**
 * Re-scans the currently opened native directory handle for added or removed diagram files.
 */
export const refreshOpenedDirectory = async (maxDepth = 4): Promise<DiskFolderEntry[]> => {
  if (!openedDirectory?.handle) {
    return openedDirectory?.entries ?? [];
  }
  const entries: DiskFolderEntry[] = [];
  await scanDirectoryRecursive(openedDirectory.handle, '', 0, maxDepth, entries);
  sortDirectoryEntries(entries);
  openedDirectory = {
    ...openedDirectory,
    entries
  };
  emitChange();
  return entries;
};
