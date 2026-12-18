import type { State } from './types';

export const TID = {
  contextMenuCopyCode: 'context-menu-copy-code',
  contextMenuCopyImage: 'context-menu-copy-image',
  contextMenuCopyLink: 'context-menu-copy-link',
  contextMenuCopySource: 'context-menu-copy-source',
  contextMenuDownloadMMD: 'context-menu-download-mmd',
  contextMenuDownloadPNG: 'context-menu-download-png',
  contextMenuDownloadSVG: 'context-menu-download-svg',
  contextMenuFindReferences: 'context-menu-find-references',
  contextMenuGoToSource: 'context-menu-go-to-source',
  contextMenuResetView: 'context-menu-reset-view',
  diagramContextMenuTrigger: 'diagram-context-menu-trigger',
  diagramDocumentationButton: 'diagram-documentation-button',
  downloadMMD: 'download-MMD',
  downloadPNG: 'download-PNG',
  downloadSVG: 'download-SVG',
  embedEditLink: 'embed-edit-link',
  embedErrorCard: 'embed-error-card',
  embedFooter: 'embed-footer',
  embedModeToggle: 'embed-mode-toggle',
  embedPreview: 'embed-preview',
  embedRenderError: 'embed-render-error',
  embedSnippet: 'embed-snippet',
  embedToolbar: 'embed-toolbar',
  errorContainer: 'error-container',
  livePreviewButton: 'live-preview-button',
  mainMenuButton: 'main-menu-button',
  menuOpenFile: 'menu-open-file',
  openFileButton: 'open-file-button',
  sourceLink: 'source-link',
  themeToggleButton: 'theme-toggle-button'
} as const;

export const C = {
  livePreviewParam: 'live',
  livePreviewSessionKey: 'mermaid-live-preview-session'
} as const;

export const MERMAID_THEMES = [
  'default',
  'neutral',
  'forest',
  'dark',
  'neo',
  'neo-dark',
  'redux',
  'redux-dark',
  'redux-color',
  'redux-dark-color'
] as const;

export const MERMAID_LOOKS = ['classic', 'handDrawn'] as const;

export const defaultState: State = {
  code: `flowchart TD
    A[Christmas] -->|Get money| B(Go shopping)
    B --> C{Let me think}
    C -->|One| D[Laptop]
    C -->|Two| E[iPhone]
    C -->|Three| F[fa:fa-car Car]
  `,
  grid: true,
  // Empty on purpose: mermaid picks its own theme, look and layout per diagram type.
  mermaid: '{}',
  panZoom: true,
  rough: false
};
