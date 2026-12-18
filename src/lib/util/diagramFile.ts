import { pickFile } from './browserFile';
import { extractMermaidBlocks } from './markdownBlocks';
import { updateCode } from './state.svelte';

export const DIAGRAM_FILE_ACCEPT = '.mmd,.mermaid,.md,.txt';

const isMarkdownFile = (name: string): boolean => /\.(?:md|markdown)$/i.test(name);

/**
 * Replaces the diagram code with the file's contents. For Markdown files containing
 * fenced Mermaid blocks, extracts the first block; otherwise loads the raw text.
 */
export const loadDiagramFile = async (file: File): Promise<void> => {
  const text = await file.text();
  if (isMarkdownFile(file.name)) {
    const blocks = extractMermaidBlocks(text);
    if (blocks.length > 0) {
      updateCode(blocks[0].code, { resetPanZoom: true });
      return;
    }
  }
  updateCode(text, { resetPanZoom: true });
};

/** Opens the browser's file picker for `.mmd`, `.mermaid`, `.md`, and `.txt` files. */
export const pickDiagramFile = (): void => {
  pickFile(DIAGRAM_FILE_ACCEPT, loadDiagramFile);
};
