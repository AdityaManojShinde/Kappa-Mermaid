import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as browserFile from './browserFile';
import {
  clearActiveDiskFile,
  clearOpenedDirectory,
  DIAGRAM_FILE_ACCEPT,
  getActiveDiskFile,
  getOpenedDirectory,
  hasDirectoryPicker,
  hasFileSystemAccess,
  isMarkdownFileName,
  isSupportedDiagramFileName,
  openDiskDirectory,
  openDiskFile,
  openDiskFileFromHandle,
  refreshOpenedDirectory,
  saveDiskFile,
  selectActiveMarkdownBlock,
  subscribeDiskSync,
  type FileSystemDirectoryHandleLike,
  type FileSystemFileHandleLike
} from './diskSync';

const makeMockFileHandle = (
  name: string,
  initialText: string
): {
  getWritten: () => string[];
  handle: FileSystemFileHandleLike;
} => {
  let content = initialText;
  const written: string[] = [];
  const handle: FileSystemFileHandleLike = {
    createWritable: () =>
      Promise.resolve({
        close: () => Promise.resolve(),
        write: (data) => {
          const text = typeof data === 'string' ? data : String(data);
          content = text;
          written.push(text);
          return Promise.resolve();
        }
      }),
    getFile: () => Promise.resolve(new File([content], name, { type: 'text/plain' })),
    kind: 'file',
    name
  };
  return { getWritten: () => written, handle };
};

const clearFsWindowApis = () => {
  const win = window as unknown as Record<string, unknown>;
  delete win.showOpenFilePicker;
  delete win.showSaveFilePicker;
  delete win.showDirectoryPicker;
};

describe('diskSync helpers', () => {
  beforeEach(() => {
    clearActiveDiskFile();
    clearOpenedDirectory();
    clearFsWindowApis();
  });

  afterEach(() => {
    clearFsWindowApis();
    vi.restoreAllMocks();
  });

  it('detects supported extensions and File System Access API availability', () => {
    expect(isSupportedDiagramFileName('flow.mmd')).toBe(true);
    expect(isSupportedDiagramFileName('arch.MERMAID')).toBe(true);
    expect(isSupportedDiagramFileName('README.md')).toBe(true);
    expect(isSupportedDiagramFileName('notes.txt')).toBe(true);
    expect(isSupportedDiagramFileName('image.png')).toBe(false);
    expect(isMarkdownFileName('spec.md')).toBe(true);
    expect(isMarkdownFileName('flow.mmd')).toBe(false);

    expect(hasFileSystemAccess()).toBe(false);
    expect(hasDirectoryPicker()).toBe(false);

    (window as unknown as Record<string, unknown>).showOpenFilePicker = vi.fn();
    (window as unknown as Record<string, unknown>).showDirectoryPicker = vi.fn();
    expect(hasFileSystemAccess()).toBe(true);
    expect(hasDirectoryPicker()).toBe(true);
  });

  it('opens .mmd files via showOpenFilePicker and saves in place via createWritable', async () => {
    const mock = makeMockFileHandle('architecture.mmd', 'flowchart TD\n  A --> B');
    const showOpenFilePicker = vi.fn().mockResolvedValue([mock.handle]);
    (window as unknown as Record<string, unknown>).showOpenFilePicker = showOpenFilePicker;

    const listener = vi.fn();
    const unsub = subscribeDiskSync(listener);

    const opened = await openDiskFile();
    expect(opened).not.toBeNull();
    expect(opened?.fileName).toBe('architecture.mmd');
    expect(opened?.code).toBe('flowchart TD\n  A --> B');
    expect(opened?.usedNativePicker).toBe(true);
    expect(getActiveDiskFile()?.name).toBe('architecture.mmd');
    expect(listener).toHaveBeenCalledTimes(1);

    const saved = await saveDiskFile('flowchart LR\n  A --> C');
    expect(saved?.wroteInPlace).toBe(true);
    expect(saved?.savedWithNativeApi).toBe(true);
    expect(mock.getWritten()).toEqual(['flowchart LR\n  A --> C']);
    unsub();
  });

  it('opens multi-block .md files, switches blocks, and surgically writes back only the active block', async () => {
    const mdContent = [
      '# Docs',
      '',
      '```mermaid',
      'graph TD',
      '  First --> Block',
      '```',
      '',
      'Middle prose.',
      '',
      '~~~mermaid',
      'sequenceDiagram',
      '  A->>B: Second',
      '~~~',
      ''
    ].join('\n');

    const mock = makeMockFileHandle('guide.md', mdContent);
    (window as unknown as Record<string, unknown>).showOpenFilePicker = vi
      .fn()
      .mockResolvedValue([mock.handle]);

    const opened = await openDiskFile();
    expect(opened?.isMarkdown).toBe(true);
    expect(opened?.blocks).toHaveLength(2);
    expect(opened?.activeBlockIndex).toBe(0);
    expect(opened?.code).toBe('graph TD\n  First --> Block');

    const second = selectActiveMarkdownBlock(1);
    expect(second.code).toBe('sequenceDiagram\n  A->>B: Second');

    await saveDiskFile('sequenceDiagram\n  A->>B: Updated');
    expect(mock.getWritten()[0]).toBe(
      [
        '# Docs',
        '',
        '```mermaid',
        'graph TD',
        '  First --> Block',
        '```',
        '',
        'Middle prose.',
        '',
        '~~~mermaid',
        'sequenceDiagram',
        '  A->>B: Updated',
        '~~~',
        ''
      ].join('\n')
    );
  });

  it('returns null on AbortError from native file pickers', async () => {
    const abortErr = Object.assign(new Error('Aborted'), { name: 'AbortError' });
    (window as unknown as Record<string, unknown>).showOpenFilePicker = vi
      .fn()
      .mockRejectedValue(abortErr);
    (window as unknown as Record<string, unknown>).showSaveFilePicker = vi
      .fn()
      .mockRejectedValue(abortErr);
    (window as unknown as Record<string, unknown>).showDirectoryPicker = vi
      .fn()
      .mockRejectedValue(abortErr);

    expect(await openDiskFile()).toBeNull();
    expect(await saveDiskFile('graph TD\n A-->B')).toBeNull();
    expect(await openDiskDirectory()).toBeNull();
  });

  it('falls back to <input type="file"> and downloadBlob when native APIs are absent', async () => {
    const downloadSpy = vi.spyOn(browserFile, 'downloadBlob').mockImplementation(() => undefined);
    const originalCreate = document.createElement.bind(document);

    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = originalCreate(tagName);
      if (tagName === 'input') {
        const input = el as HTMLInputElement;
        vi.spyOn(input, 'click').mockImplementation(() => {
          expect(input.accept).toBe(DIAGRAM_FILE_ACCEPT);
          const file = new File(['graph LR\n  Fallback --> Input'], 'fallback.mermaid', {
            type: 'text/plain'
          });
          Object.defineProperty(input, 'files', { value: [file] });
          input.dispatchEvent(new Event('change'));
        });
      }
      return el;
    });

    const opened = await openDiskFile();
    expect(opened?.usedNativePicker).toBe(false);
    expect(opened?.fileName).toBe('fallback.mermaid');
    expect(opened?.code).toBe('graph LR\n  Fallback --> Input');

    const saved = await saveDiskFile('graph LR\n  Saved --> Fallback');
    expect(saved?.savedWithNativeApi).toBe(false);
    expect(saved?.wroteInPlace).toBe(false);
    expect(saved?.fileName).toBe('fallback.mermaid');
    expect(downloadSpy).toHaveBeenCalledTimes(1);
    expect(downloadSpy.mock.calls[0]?.[0]).toBe('fallback.mermaid');
  });

  it('uses showSaveFilePicker for Save As even when an active handle exists', async () => {
    const orig = makeMockFileHandle('orig.mmd', 'A-->B');
    const copy = makeMockFileHandle('copy.md', '');
    await openDiskFileFromHandle(orig.handle);

    (window as unknown as Record<string, unknown>).showSaveFilePicker = vi
      .fn()
      .mockResolvedValue(copy.handle);

    const result = await saveDiskFile('flowchart TD\n  X --> Y', {
      fileName: 'copy.md',
      forceSaveAs: true
    });
    expect(result?.fileName).toBe('copy.md');
    expect(result?.wroteInPlace).toBe(false);
    expect(copy.getWritten()[0]).toBe('```mermaid\nflowchart TD\n  X --> Y\n```\n');
    expect(orig.getWritten()).toEqual([]);
  });

  it('opens a directory via showDirectoryPicker, filters entries, and refreshes cleanly', async () => {
    const mmd = makeMockFileHandle('diagram.mmd', 'graph TD\n A-->B').handle;
    const nestedMd = makeMockFileHandle('arch.md', '```mermaid\npie\n "A":1\n```').handle;
    const ignoredImg = makeMockFileHandle('logo.png', 'binary').handle;

    let dynamicEntries: (FileSystemFileHandleLike | FileSystemDirectoryHandleLike)[] = [
      mmd,
      ignoredImg,
      {
        kind: 'directory',
        name: 'node_modules',
        values: async function* () {
          yield makeMockFileHandle('bad.mmd', '').handle;
        }
      },
      {
        kind: 'directory',
        name: 'docs',
        values: async function* () {
          yield nestedMd;
        }
      }
    ];

    const rootDir: FileSystemDirectoryHandleLike = {
      kind: 'directory',
      name: 'my-repo',
      values: async function* () {
        for (const item of dynamicEntries) {
          yield item;
        }
      }
    };

    (window as unknown as Record<string, unknown>).showDirectoryPicker = vi
      .fn()
      .mockResolvedValue(rootDir);

    const opened = await openDiskDirectory();
    expect(opened?.name).toBe('my-repo');
    expect(opened?.usedNativePicker).toBe(true);
    expect(opened?.entries.map((e) => e.path)).toEqual(['diagram.mmd', 'docs/arch.md']);
    expect(getOpenedDirectory()?.entries).toHaveLength(2);

    const extraTxt = makeMockFileHandle('notes.txt', 'graph LR\n N1 --> N2').handle;
    dynamicEntries = [...dynamicEntries, extraTxt];
    const refreshed = await refreshOpenedDirectory();
    expect(refreshed.map((e) => e.path)).toEqual(['diagram.mmd', 'docs/arch.md', 'notes.txt']);
  });
});
