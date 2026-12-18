import { downloadBlob, triggerDownload } from '#lib/util/browserFile.js';
import { buildStandaloneHtml } from '#lib/util/standaloneHtml.js';
import {
  inputState,
  updateCodeStore,
  validatedState,
  waitForRender
} from '#lib/util/state.svelte.js';
import dayjs from 'dayjs';
import { toBase64 } from 'js-base64';

export type ImageSizeMode = 'auto' | 'width' | 'height';
export type AsciiCharset = 'ascii' | 'unicode';
export interface ImageSize {
  mode: ImageSizeMode;
  size: number;
  transparent?: boolean;
}
type Exporter = (context: CanvasRenderingContext2D, image: HTMLImageElement) => () => void;

const getFileName = (extension: string) =>
  `mermaid-diagram-${dayjs().format('YYYY-MM-DD-HHmmss')}.${extension}`;

const saveTextFile = (filename: string, content: string, mimeType: string): void => {
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    downloadBlob(filename, new Blob([content], { type: mimeType }));
    return;
  }
  triggerDownload(filename, `data:${mimeType},${encodeURIComponent(content)}`);
};

/**
 * Fix text clipping in exported SVG for hand-drawn (rough) mode.
 * svg2roughjs copies foreignObject elements but their height is often insufficient,
 * causing text bottom edges to be cut off regardless of language.
 */
const fixForeignObjectClipping = (svg: HTMLElement) => {
  const foreignObjects = svg.querySelectorAll('foreignObject');
  foreignObjects.forEach((foreignObj) => {
    const currentHeight = parseFloat(foreignObj.getAttribute('height') || '0');
    if (currentHeight <= 0) return;

    const currentY = parseFloat(foreignObj.getAttribute('y') || '0');
    const newHeight = currentHeight * 1.5;
    const heightDiff = newHeight - currentHeight;

    foreignObj.setAttribute('height', newHeight.toString());
    foreignObj.setAttribute('y', (currentY - heightDiff / 2).toString());

    // Ensure inner HTML elements are vertically centered within the expanded area
    const htmlElements = foreignObj.querySelectorAll('div, span, p');
    htmlElements.forEach((htmlEl) => {
      const el = htmlEl as HTMLElement;
      el.style.display = 'flex';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'center';
      el.style.height = '100%';
    });
  });
};

const getSvgElement = () => {
  const svgElement = document.querySelector('#container svg')?.cloneNode(true) as
    HTMLElement | undefined;
  if (!svgElement) {
    throw new Error('svg not found');
  }
  // Editor-only selection is transient, even when the source is included in the SVG.
  for (const el of svgElement.querySelectorAll('[data-source-highlight]'))
    el.removeAttribute('data-source-highlight');
  if (!svgElement.getAttribute('xmlns')) {
    svgElement.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }
  svgElement.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  return svgElement;
};

const getBase64SVG = (
  svg?: HTMLElement,
  width?: number,
  height?: number,
  transparent = false
): string => {
  if (svg) {
    // Prevents the SVG size of the interface from being changed
    svg = svg.cloneNode(true) as HTMLElement;
  }
  if (height) {
    svg?.setAttribute('height', `${height}px`);
  }
  if (width) {
    svg?.setAttribute('width', `${width}px`);
  }
  // Workaround https://stackoverflow.com/questions/28690643/firefox-error-rendering-an-svg-image-to-html5-canvas-with-drawimage

  if (!svg) {
    svg = getSvgElement();
  }

  if (validatedState.current.rough) {
    fixForeignObjectClipping(svg);
  }

  svg.style.backgroundColor = transparent
    ? 'transparent'
    : window.getComputedStyle(document.body).getPropertyValue('--background');

  const svgString = svg.outerHTML
    .replaceAll('<br>', '<br/>')
    .replaceAll(/<img([^>]*)>/g, (m, g: string) => `<img ${g} />`);

  return toBase64(`<?xml version="1.0" encoding="UTF-8"?>
${svgString}`);
};

const exportImage = async (exporter: Exporter, { mode, size, transparent = false }: ImageSize) => {
  updateCodeStore({ panZoom: false });
  try {
    await waitForRender();
    const canvas = document.createElement('canvas');
    const svg = document.querySelector<HTMLElement>('#container svg');
    if (!svg) {
      throw new Error('svg not found');
    }

    const box = svg.getBoundingClientRect();

    // In rough mode, SVG has width/height="100%" so getBoundingClientRect returns
    // the container size, not the actual diagram size. Use viewBox dimensions instead.
    const svgEl = svg as unknown as SVGSVGElement;
    const viewBox = svgEl.viewBox?.baseVal;
    const contentWidth = viewBox && viewBox.width > 0 ? viewBox.width : box.width;
    const contentHeight = viewBox && viewBox.height > 0 ? viewBox.height : box.height;

    if (mode === 'width') {
      const ratio = contentHeight / contentWidth;
      canvas.width = size;
      canvas.height = size * ratio;
    } else if (mode === 'height') {
      const ratio = contentWidth / contentHeight;
      canvas.width = size * ratio;
      canvas.height = size;
    } else {
      const multiplier = 2;
      canvas.width = contentWidth * multiplier;
      canvas.height = contentHeight * multiplier;
    }

    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('context not found');
    }

    if (transparent) {
      context.clearRect(0, 0, canvas.width, canvas.height);
    } else {
      context.fillStyle = window.getComputedStyle(document.body).getPropertyValue('--background');
      context.fillRect(0, 0, canvas.width, canvas.height);
    }

    const restorePanZoom = () => {
      if (!inputState.panZoom) {
        updateCodeStore({ panZoom: true });
      }
    };

    const image = new Image();
    image.addEventListener('load', () => {
      exporter(context, image)();
      restorePanZoom();
    });
    image.addEventListener('error', restorePanZoom);
    image.src = `data:image/svg+xml;base64,${getBase64SVG(svg, canvas.width, canvas.height, transparent)}`;
    // Fallback to set panZoom to true after 2 seconds
    // This is a workaround for the case when the image is not loaded
    setTimeout(restorePanZoom, 2000);
  } catch (error) {
    updateCodeStore({ panZoom: true });
    throw error;
  }
};

const downloadImage: Exporter = (context, image) => {
  return () => {
    const { canvas } = context;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    triggerDownload(
      getFileName('png'),
      canvas.toDataURL('image/png').replace('image/png', 'image/octet-stream')
    );
  };
};

const clipboardCopy: Exporter = (context, image) => {
  return () => {
    const { canvas } = context;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      try {
        if (!blob) {
          throw new Error('blob is empty');
        }
        void navigator.clipboard.write([
          new ClipboardItem({
            [blob.type]: blob
          })
        ]);
      } catch (error) {
        console.error(error);
      }
    });
  };
};

export const isClipboardAvailable = (): boolean =>
  Object.prototype.hasOwnProperty.call(window, 'ClipboardItem');

export const copyPNG = (size: ImageSize = { mode: 'auto', size: 0 }) =>
  exportImage(clipboardCopy, size);

export const downloadPNG = (size: ImageSize = { mode: 'auto', size: 0 }) =>
  exportImage(downloadImage, size);

// The diagram source, as the .mmd file mermaid's CLI and editor plugins use.
// Reads the input state so it never lags behind what the editor shows.
export const downloadMMD = () => {
  triggerDownload(
    getFileName('mmd'),
    `data:text/plain;charset=utf-8,${encodeURIComponent(inputState.code)}`
  );
};

export const downloadSVG = (options?: { transparent?: boolean }) => {
  triggerDownload(
    getFileName('svg'),
    `data:image/svg+xml;base64,${getBase64SVG(undefined, undefined, undefined, options?.transparent ?? false)}`
  );
};

/**
 * Formats the current diagram source as a fenced Markdown Mermaid snippet,
 * automatically choosing a longer fence when the diagram contains backticks.
 */
export const getMarkdownSnippet = (code = inputState.code): string => {
  const normalized = code.replaceAll('\r\n', '\n').replace(/\n$/, '');
  const fence = normalized.includes('```') ? '````' : '```';
  return `${fence}mermaid\n${normalized}\n${fence}`;
};

/** Downloads the current diagram wrapped in a Markdown file. */
export const downloadMarkdown = (title?: string): void => {
  const trimmedTitle = title?.trim();
  const snippet = getMarkdownSnippet();
  const markdown = trimmedTitle ? `# ${trimmedTitle}\n\n${snippet}\n` : `${snippet}\n`;
  saveTextFile(getFileName('md'), markdown, 'text/markdown;charset=utf-8');
};

/** Downloads a self-contained offline HTML viewer embedding the rendered SVG and source. */
export const downloadHTML = (title?: string): void => {
  const svg = getSvgElement();
  if (validatedState.current.rough) {
    fixForeignObjectClipping(svg);
  }
  const svgMarkup = svg.outerHTML
    .replaceAll('<br>', '<br/>')
    .replaceAll(/<img([^>]*)>/g, (_m, g: string) => `<img ${g} />`);
  const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  const html = buildStandaloneHtml({
    code: inputState.code,
    svg: svgMarkup,
    theme,
    title
  });
  saveTextFile(getFileName('html'), html, 'text/html;charset=utf-8');
};

/** Downloads rendered ASCII or Unicode text diagram output as a `.txt` file. */
export const downloadAsciiText = (text: string, charset: AsciiCharset = 'unicode'): void => {
  const filename = `mermaid-diagram-${charset}-${dayjs().format('YYYY-MM-DD-HHmmss')}.txt`;
  saveTextFile(filename, text, 'text/plain;charset=utf-8');
};

/** Opens the browser print dialog (styled via `@media print` for clean PDF/paper output). */
export const printDiagram = (): void => {
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }
};
