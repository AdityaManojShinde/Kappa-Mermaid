import { diagramData } from '@mermaid-js/examples';
import { describe, expect, it } from 'vitest';
import {
  DIAGRAM_REFERENCE,
  DIAGRAM_REFERENCE_CATEGORIES,
  findDiagramReference,
  getAllDiagramReferenceIds,
  searchDiagramReference
} from './diagramReference';
import { getSampleDiagrams, parse } from '../util/mermaid';

describe('diagramReference', () => {
  it('covers every diagram type in @mermaid-js/examples plus Swimlane, ZenUML, Agentflow, and Config', () => {
    const sampleKeys = Object.keys(getSampleDiagrams());
    expect(DIAGRAM_REFERENCE.length).toBeGreaterThanOrEqual(diagramData.length + 3);

    for (const diagram of diagramData) {
      const found = findDiagramReference(diagram.id);
      expect(found, `missing reference for ${diagram.id} (${diagram.name})`).toBeDefined();
      expect(found?.examples.length, `no examples for ${diagram.id}`).toBeGreaterThan(0);
    }

    for (const key of ['swimlane', 'zenuml', 'agentflow', 'config']) {
      const found = findDiagramReference(key);
      expect(found, `missing reference for ${key}`).toBeDefined();
      expect(found?.examples.length, `no examples for ${key}`).toBeGreaterThan(0);
    }

    expect(sampleKeys).toContain('Swimlane');
    expect(findDiagramReference('Swimlane')?.id).toBe('swimlane');
  });

  it('includes complete metadata fields on every catalog entry', () => {
    const categories = new Set<string>(DIAGRAM_REFERENCE_CATEGORIES);
    for (const entry of DIAGRAM_REFERENCE) {
      expect(entry.id).toBeTruthy();
      expect(entry.title).toBeTruthy();
      expect(categories.has(entry.category)).toBe(true);
      expect(entry.summary.length).toBeGreaterThan(10);
      expect(entry.syntaxSnippets.length).toBeGreaterThan(0);
      expect(entry.v13Notes.length).toBeGreaterThan(0);
      expect(entry.examples.length).toBeGreaterThan(0);
      for (const snippet of entry.syntaxSnippets) {
        expect(snippet.label).toBeTruthy();
        expect(snippet.code).toBeTruthy();
      }
      for (const example of entry.examples) {
        expect(example.title).toBeTruthy();
        expect(example.code).toBeTruthy();
      }
    }
  });

  it('normalizes detected diagramType variants and aliases via findDiagramReference', () => {
    expect(findDiagramReference('flowchart-v2')?.id).toBe('flowchart');
    expect(findDiagramReference('flowchart-elk')?.id).toBe('flowchart');
    expect(findDiagramReference('graph')?.id).toBe('flowchart');
    expect(findDiagramReference('classDiagram')?.id).toBe('class');
    expect(findDiagramReference('stateDiagram')?.id).toBe('state');
    expect(findDiagramReference('c4beta')?.id).toBe('c4');
    expect(findDiagramReference('wardley-beta')?.id).toBe('wardley');
    expect(findDiagramReference(undefined)).toBeUndefined();
  });

  it('filters catalog entries cleanly via searchDiagramReference', () => {
    const all = searchDiagramReference('');
    expect(all.length).toBe(DIAGRAM_REFERENCE.length);

    const elkMatches = searchDiagramReference('elk');
    expect(elkMatches.some((e) => e.id === 'flowchart')).toBe(true);
    expect(elkMatches.some((e) => e.id === 'config')).toBe(true);

    const grammarOnly = searchDiagramReference('', 'Grammars & Data Formats');
    expect(grammarOnly.length).toBeGreaterThanOrEqual(6);
    expect(grammarOnly.every((e) => e.category === 'Grammars & Data Formats')).toBe(true);

    expect(getAllDiagramReferenceIds()).toContain('config');
  });

  it('ships valid parseable examples for Swimlane, ZenUML, Agentflow, and Config', async () => {
    for (const id of ['swimlane', 'zenuml', 'agentflow', 'config']) {
      const entry = findDiagramReference(id);
      expect(entry).toBeDefined();
      for (const example of entry?.examples ?? []) {
        await expect(parse(example.code)).resolves.toBeTruthy();
      }
    }
  }, 15_000);
});
