import type { EditorMode } from '#lib/types.js';
import { describeDiagram } from './diagramTypes';

const DEFAULT_DOCS_URL = 'https://mermaid.js.org';

const stripTrailingSlashes = (value: string) => value.replace(/\/+$/, '');

const joinDocsUrl = (base: string, path: string): string => {
  if (!path) {
    return base;
  }
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
};

export const getDiagramDocumentationUrl = (
  diagramType: string | undefined,
  editorMode: EditorMode,
  docsUrl = DEFAULT_DOCS_URL
): string => {
  const base = stripTrailingSlashes(docsUrl);
  const docs = describeDiagram(diagramType)?.docs;
  if (!docs) {
    return base;
  }
  return joinDocsUrl(base, docs[editorMode] ?? docs.code);
};
