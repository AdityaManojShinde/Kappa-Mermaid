import type { State } from './types';

export const TID = {
  asciiCopyButton: 'ascii-copy-button',
  asciiDownloadButton: 'ascii-download-button',
  asciiPreview: 'ascii-preview',
  contextMenuCopyCode: 'context-menu-copy-code',
  contextMenuCopyImage: 'context-menu-copy-image',
  contextMenuCopyLink: 'context-menu-copy-link',
  contextMenuCopySource: 'context-menu-copy-source',
  contextMenuDownloadHTML: 'context-menu-download-html',
  contextMenuDownloadMMD: 'context-menu-download-mmd',
  contextMenuDownloadPNG: 'context-menu-download-png',
  contextMenuDownloadSVG: 'context-menu-download-svg',
  contextMenuFindReferences: 'context-menu-find-references',
  contextMenuGoToSource: 'context-menu-go-to-source',
  contextMenuResetView: 'context-menu-reset-view',
  diagramContextMenuTrigger: 'diagram-context-menu-trigger',
  diagramDocumentationButton: 'diagram-documentation-button',
  downloadHTML: 'download-HTML',
  downloadMMD: 'download-MMD',
  downloadMarkdown: 'download-markdown',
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
  engineSettingsButton: 'engine-settings-button',
  engineSettingsDialog: 'engine-settings-dialog',
  engineUncappedToggle: 'engine-uncapped-toggle',
  errorContainer: 'error-container',
  livePreviewButton: 'live-preview-button',
  mainMenuButton: 'main-menu-button',
  menuOpenFile: 'menu-open-file',
  offlineDocsDrawer: 'offline-docs-drawer',
  offlineDocsLoadExample: 'offline-docs-load-example',
  offlineDocsSearch: 'offline-docs-search',
  offlineStatusBadge: 'offline-status-badge',
  openFileButton: 'open-file-button',
  pngTransparentToggle: 'png-transparent-toggle',
  previewModeAscii: 'preview-mode-ascii',
  previewModeSvg: 'preview-mode-svg',
  previewModeSwitcher: 'preview-mode-switcher',
  previewModeUnicode: 'preview-mode-unicode',
  printDiagramButton: 'print-diagram-button',
  sourceLink: 'source-link',
  studioLayoutPicker: 'studio-layout-picker',
  studioLookToggle: 'studio-look-toggle',
  studioThemePicker: 'studio-theme-picker',
  studioToolbar: 'studio-toolbar',
  themeToggleButton: 'theme-toggle-button',
  themeTunerApplyButton: 'theme-tuner-apply-button',
  themeTunerButton: 'theme-tuner-button',
  themeTunerDialog: 'theme-tuner-dialog',
  themeTunerResetButton: 'theme-tuner-reset-button',
  workspaceCreateButton: 'workspace-create-button',
  workspaceDeleteButton: 'workspace-delete-button',
  workspaceExportButton: 'workspace-export-button',
  workspaceImportButton: 'workspace-import-button',
  workspaceSearchInput: 'workspace-search-input',
  workspaceSidebar: 'workspace-sidebar',
  workspaceToggleButton: 'workspace-toggle-button'
} as const;

export const C = {
  livePreviewParam: 'live',
  livePreviewSessionKey: 'mermaid-live-preview-session'
} as const;

export const KAPPA_THEMES = ['kappa', 'kappa-dark'] as const;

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

export const MERMAID_LAYOUTS = ['default', 'layered', 'elk', 'tidy-tree', 'grid'] as const;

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
