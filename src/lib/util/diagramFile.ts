import { pickFile } from './browserFile';
import { updateCode } from './state.svelte';

/** Replaces the diagram code with the file's contents, the same way loading a sample does. */
export const loadDiagramFile = async (file: File): Promise<void> => {
  updateCode(await file.text(), { resetPanZoom: true });
};

/** Opens the browser's file picker for a diagram file and loads the chosen one. */
export const pickDiagramFile = (): void => {
  pickFile('.mmd,.mermaid,.txt', loadDiagramFile);
};
