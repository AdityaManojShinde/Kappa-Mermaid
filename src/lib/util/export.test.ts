import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as browserFile from './browserFile';
import {
  copyPNG,
  downloadAsciiText,
  downloadHTML,
  downloadMMD,
  downloadMarkdown,
  downloadPNG,
  downloadSVG,
  getMarkdownSnippet,
  printDiagram
} from './export';
import * as stateModule from './state.svelte';

const setupContainerSvg = (
  markup = '<svg viewBox="0 0 100 50"><rect width="100" height="50" data-source-highlight="true"/></svg>'
) => {
  const container = document.createElement('div');
  container.id = 'container';
  container.innerHTML = markup;
  document.body.append(container);
  return container;
};

describe('export utilities', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.documentElement.classList.remove('dark');
    stateModule.updateCode('flowchart TD\n  A --> B');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('formats Markdown fenced snippets and chooses 4-backtick fences when code contains ```', () => {
    expect(getMarkdownSnippet('graph TD\n  A --> B\n')).toBe(
      '```mermaid\ngraph TD\n  A --> B\n```'
    );
    expect(getMarkdownSnippet('graph TD\n  A["```code```"] --> B')).toBe(
      '````mermaid\ngraph TD\n  A["```code```"] --> B\n````'
    );
  });

  it('downloads MMD and Markdown files cleanly', async () => {
    const triggerSpy = vi.spyOn(browserFile, 'triggerDownload').mockImplementation(() => undefined);
    const blobSpy = vi.spyOn(browserFile, 'downloadBlob').mockImplementation(() => undefined);

    downloadMMD();
    expect(triggerSpy).toHaveBeenCalledTimes(1);
    expect(triggerSpy.mock.calls[0]?.[0]).toMatch(/^mermaid-diagram-.*\.mmd$/);
    expect(decodeURIComponent(triggerSpy.mock.calls[0]?.[1] ?? '')).toContain(
      'flowchart TD\n  A --> B'
    );

    downloadMarkdown('System Architecture');
    if (blobSpy.mock.calls.length > 0) {
      const [filename, blob] = blobSpy.mock.calls[0];
      expect(filename).toMatch(/^mermaid-diagram-.*\.md$/);
      expect(await blob.text()).toBe(
        '# System Architecture\n\n```mermaid\nflowchart TD\n  A --> B\n```\n'
      );
    } else {
      const [filename, url] = triggerSpy.mock.calls[1];
      expect(filename).toMatch(/^mermaid-diagram-.*\.md$/);
      expect(decodeURIComponent(url)).toContain('# System Architecture');
    }
  });

  it('downloads SVG and strips transient data-source-highlight attributes', () => {
    setupContainerSvg();
    const triggerSpy = vi.spyOn(browserFile, 'triggerDownload').mockImplementation(() => undefined);

    downloadSVG();
    expect(triggerSpy).toHaveBeenCalledTimes(1);
    const [filename, href] = triggerSpy.mock.calls[0];
    expect(filename).toMatch(/^mermaid-diagram-.*\.svg$/);
    const base64 = href.replace('data:image/svg+xml;base64,', '');
    const svgText = Buffer.from(base64, 'base64').toString('utf8');
    expect(svgText).not.toContain('data-source-highlight');
    expect(svgText).toContain('xmlns:xlink="http://www.w3.org/1999/xlink"');
  });

  it('downloads self-contained standalone HTML reflecting dark mode and title', async () => {
    setupContainerSvg();
    document.documentElement.classList.add('dark');
    const blobSpy = vi.spyOn(browserFile, 'downloadBlob').mockImplementation(() => undefined);
    const triggerSpy = vi.spyOn(browserFile, 'triggerDownload').mockImplementation(() => undefined);

    downloadHTML('My Auth Diagram');

    let html: string;
    if (blobSpy.mock.calls.length > 0) {
      const [filename, blob] = blobSpy.mock.calls[0];
      expect(filename).toMatch(/^mermaid-diagram-.*\.html$/);
      html = await blob.text();
    } else {
      const [filename, url] = triggerSpy.mock.calls[0];
      expect(filename).toMatch(/^mermaid-diagram-.*\.html$/);
      html = decodeURIComponent(url.split(',')[1] ?? '');
    }

    expect(html).toContain('<html lang="en" data-theme="dark">');
    expect(html).toContain('<title>My Auth Diagram — Kappa</title>');
    expect(html).toContain('flowchart TD');
  });

  it('throws when downloadHTML is called without a rendered SVG', () => {
    expect(() => downloadHTML('Missing')).toThrow('svg not found');
  });

  it('downloads ASCII/Unicode text files with the matching charset in the filename', async () => {
    const blobSpy = vi.spyOn(browserFile, 'downloadBlob').mockImplementation(() => undefined);
    const triggerSpy = vi.spyOn(browserFile, 'triggerDownload').mockImplementation(() => undefined);

    downloadAsciiText('+---+\n| A |\n+---+', 'ascii');
    if (blobSpy.mock.calls.length > 0) {
      const [filename, blob] = blobSpy.mock.calls[0];
      expect(filename).toMatch(/^mermaid-diagram-ascii-.*\.txt$/);
      expect(await blob.text()).toBe('+---+\n| A |\n+---+');
    } else {
      expect(triggerSpy.mock.calls[0]?.[0]).toMatch(/^mermaid-diagram-ascii-.*\.txt$/);
    }
  });

  it('supports opaque and transparent PNG export via downloadPNG and copyPNG', async () => {
    setupContainerSvg();
    vi.spyOn(stateModule, 'waitForRender').mockResolvedValue(undefined);
    const triggerSpy = vi.spyOn(browserFile, 'triggerDownload').mockImplementation(() => undefined);

    const clearRect = vi.fn();
    const fillRect = vi.fn();
    const drawImage = vi.fn();
    const fakeCanvas = {
      getContext: () => ({
        canvas: {
          toBlob: (cb: (blob: Blob | null) => void) => cb(new Blob(['png'], { type: 'image/png' })),
          toDataURL: () => 'data:image/png;base64,AAAA'
        },
        clearRect,
        drawImage,
        fillRect,
        fillStyle: ''
      }),
      height: 0,
      width: 0
    };

    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') {
        return fakeCanvas as unknown as HTMLCanvasElement;
      }
      return origCreateElement(tag);
    });

    const loadedImages: { src: string }[] = [];
    class MockImage {
      private listeners: Record<string, (() => void)[]> = {};
      private _src = '';
      addEventListener(event: string, cb: () => void) {
        this.listeners[event] ??= [];
        this.listeners[event].push(cb);
      }
      set src(val: string) {
        this._src = val;
        loadedImages.push({ src: val });
        queueMicrotask(() => {
          for (const cb of this.listeners.load ?? []) cb();
        });
      }
      get src() {
        return this._src;
      }
    }
    vi.stubGlobal('Image', MockImage);
    const clipboardWrite = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { write: clipboardWrite }
    });
    vi.stubGlobal(
      'ClipboardItem',
      class MockClipboardItem {
        constructor(public items: Record<string, Blob>) {}
      }
    );

    await downloadPNG({ mode: 'width', size: 800, transparent: true });
    await vi.waitFor(() => expect(triggerSpy).toHaveBeenCalledTimes(1));
    expect(clearRect).toHaveBeenCalledTimes(1);
    expect(fillRect).not.toHaveBeenCalled();

    const transparentSvg = Buffer.from(
      loadedImages[0].src.replace('data:image/svg+xml;base64,', ''),
      'base64'
    ).toString('utf8');
    expect(transparentSvg).toContain('background-color: transparent');

    await copyPNG({ mode: 'auto', size: 0, transparent: false });
    await vi.waitFor(() => expect(clipboardWrite).toHaveBeenCalledTimes(1));
    expect(fillRect).toHaveBeenCalledTimes(1);
  });

  it('invokes window.print via printDiagram', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    printDiagram();
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});
