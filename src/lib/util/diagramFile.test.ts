import { afterEach, describe, expect, it, vi } from 'vitest';
import * as browserFile from './browserFile';
import { DIAGRAM_FILE_ACCEPT, loadDiagramFile, pickDiagramFile } from './diagramFile';
import { inputState, updateCodeStore } from './state.svelte';

const diagramFile = (code: string, name = 'diagram.mmd') =>
  new File([code], name, { type: 'text/plain' });

describe('loadDiagramFile', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('replaces the diagram code with the file contents', async () => {
    await loadDiagramFile(diagramFile('graph LR\n  Loaded --> FromFile'));

    expect(inputState.code).toBe('graph LR\n  Loaded --> FromFile');
  });

  it('resets pan and zoom like loading a sample does', async () => {
    updateCodeStore({ pan: { x: 12, y: 34 }, zoom: 2 });

    await loadDiagramFile(diagramFile('graph LR\n  A --> B'));

    expect(inputState.pan).toBeUndefined();
    expect(inputState.zoom).toBeUndefined();
  });

  it('extracts the first fenced mermaid block from .md files', async () => {
    const markdown = [
      '# Architecture',
      '',
      '```mermaid',
      'flowchart TD',
      '  API --> DB',
      '```'
    ].join('\n');

    await loadDiagramFile(diagramFile(markdown, 'README.md'));

    expect(inputState.code).toBe('flowchart TD\n  API --> DB');
  });

  it('falls back to raw text when a .md file has no fenced mermaid blocks', async () => {
    await loadDiagramFile(diagramFile('graph TD\n  Plain --> Text', 'notes.md'));

    expect(inputState.code).toBe('graph TD\n  Plain --> Text');
  });
});

describe('pickDiagramFile', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('passes .mmd,.mermaid,.md,.txt accept filter to pickFile', () => {
    expect(DIAGRAM_FILE_ACCEPT).toBe('.mmd,.mermaid,.md,.txt');
    const spy = vi.spyOn(browserFile, 'pickFile').mockImplementation(() => undefined);

    pickDiagramFile();

    expect(spy).toHaveBeenCalledWith('.mmd,.mermaid,.md,.txt', loadDiagramFile);
  });
});
