export type HtmlThemeMode = 'light' | 'dark';

export interface StandaloneHtmlOptions {
  /** Mermaid diagram source code (HTML-escaped in the collapsible source panel). */
  code: string;
  /** Optional export timestamp label (defaults to current UTC/local string). */
  exportedAt?: string;
  /** Rendered SVG markup to embed directly in the viewer. */
  svg: string;
  /** Initial UI theme mode ('light' | 'dark'). */
  theme?: HtmlThemeMode;
  /** Optional page and header title (HTML-escaped). */
  title?: string;
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '"': '&quot;',
  '&': '&amp;',
  "'": '&#39;',
  '<': '&lt;',
  '>': '&gt;'
};

/** Escapes special HTML characters for safe interpolation into text and attributes. */
export const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char]);

const BLOCKED_TAGS_RE = /<(script|iframe|object|embed|applet|base)\b[^>]*>[\s\S]*?<\/\1>/gi;
const BLOCKED_VOID_TAGS_RE = /<(script|iframe|object|embed|applet|base)\b[^>]*\/?>/gi;
const TAG_RE = /<([a-zA-Z][^\s/>]*)((?:[^>"']|"[^"]*"|'[^']*')*)(\/?)>/g;
const EVENT_HANDLER_ATTR_RE = /(?:^|\s)on[a-zA-Z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+)/gi;
const UNSAFE_URI_ATTR_RE =
  /(?:^|\s)(?:href|xlink:href|src|action|formaction)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^']*'|(?:javascript|vbscript):[^\s>]*)/gi;

/**
 * Sanitizes rendered SVG markup so it can be embedded safely in a standalone HTML
 * document without `<script>` tags, inline `on*` handlers, or `javascript:` URLs,
 * while preserving Mermaid styles, defs, markers, and `<foreignObject>` labels.
 */
export const sanitizeSvgMarkup = (rawSvg: string): string => {
  const withoutProlog = rawSvg
    .replace(/^\s*<\?xml[\s\S]*?\?>\s*/i, '')
    .replace(/^\s*<!DOCTYPE[\s\S]*?>\s*/i, '');

  const withoutBlockedTags = withoutProlog
    .replace(BLOCKED_TAGS_RE, '')
    .replace(BLOCKED_VOID_TAGS_RE, '');

  return withoutBlockedTags.replace(
    TAG_RE,
    (_full, tagName: string, attrs: string, selfClose: string) => {
      const cleanedAttrs = attrs.replace(EVENT_HANDLER_ATTR_RE, '').replace(UNSAFE_URI_ATTR_RE, '');
      return `<${tagName}${cleanedAttrs}${selfClose}>`;
    }
  );
};

/**
 * Generates a 100% self-contained, zero-network offline HTML document embedding
 * the sanitized SVG, Kappa emerald theme CSS, vanilla JS zoom/pan/reset controls,
 * light/dark theme toggle, and a collapsible Mermaid source viewer.
 */
export const buildStandaloneHtml = ({
  code,
  exportedAt,
  svg,
  theme = 'light',
  title = 'Kappa Diagram'
}: StandaloneHtmlOptions): string => {
  const safeTitle = escapeHtml(title.trim() || 'Kappa Diagram');
  const safeCode = escapeHtml(code);
  const safeTheme: HtmlThemeMode = theme === 'dark' ? 'dark' : 'light';
  const safeSvg = sanitizeSvgMarkup(svg);
  const timestamp = escapeHtml(
    exportedAt ?? new Date().toISOString().slice(0, 19).replace('T', ' ')
  );

  return `<!DOCTYPE html>
<html lang="en" data-theme="${safeTheme}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle} — Kappa</title>
  <style>
    :root {
      --bg: #f7fbf8;
      --surface: #ffffff;
      --surface-muted: #ebf4ee;
      --border: #d1e4d8;
      --fg: #0a1f15;
      --fg-muted: #456556;
      --accent: #059669;
      --accent-soft: #dcf2e4;
      --dot: rgba(16, 185, 129, 0.16);
      --code-bg: #f0f7f3;
    }
    html[data-theme='dark'] {
      --bg: #0b1410;
      --surface: #101d17;
      --surface-muted: #152820;
      --border: #1f3b2e;
      --fg: #ecfdf5;
      --fg-muted: #8bb8a2;
      --accent: #10b981;
      --accent-soft: #163a2b;
      --dot: rgba(52, 211, 153, 0.14);
      --code-bg: #0d1914;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      background: var(--bg);
      color: var(--fg);
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    .app {
      display: flex;
      flex-direction: column;
      height: 100vh;
      overflow: hidden;
    }
    .toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 16px;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      flex-wrap: wrap;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .brand-mark {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      flex-shrink: 0;
    }
    .title-group {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    h1 {
      margin: 0;
      font-size: 0.95rem;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .meta {
      font-size: 0.72rem;
      color: var(--fg-muted);
    }
    .controls {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    button {
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface-muted);
      color: var(--fg);
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 0.8rem;
      font-weight: 500;
      cursor: pointer;
      transition: background-color 120ms ease, border-color 120ms ease;
    }
    button:hover {
      border-color: var(--accent);
      background: var(--accent-soft);
    }
    .zoom-readout {
      min-width: 48px;
      text-align: center;
      font-size: 0.78rem;
      font-variant-numeric: tabular-nums;
      color: var(--fg-muted);
    }
    .stage {
      position: relative;
      flex: 1;
      overflow: hidden;
      cursor: grab;
      touch-action: none;
      background-image: radial-gradient(circle, var(--dot) 1.5px, transparent 1.5px);
      background-size: 24px 24px;
    }
    .stage.dragging {
      cursor: grabbing;
    }
    .viewport {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      transform-origin: 0 0;
      will-change: transform;
    }
    .viewport svg {
      max-width: none;
      max-height: none;
      user-select: none;
    }
    .source-panel {
      background: var(--surface);
      border-top: 1px solid var(--border);
      max-height: 40vh;
      overflow: auto;
    }
    .source-panel summary {
      cursor: pointer;
      padding: 10px 16px;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--fg-muted);
      user-select: none;
    }
    .source-panel summary:hover {
      color: var(--accent);
    }
    .source-actions {
      display: flex;
      justify-content: flex-end;
      padding: 0 16px 8px;
    }
    pre {
      margin: 0;
      padding: 12px 16px 16px;
      background: var(--code-bg);
      border-top: 1px solid var(--border);
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.8rem;
      line-height: 1.5;
      overflow-x: auto;
      white-space: pre;
    }
    @media print {
      .toolbar, .source-panel { display: none !important; }
      .app { height: auto; overflow: visible; }
      .stage { background: none; overflow: visible; }
      .viewport { transform: none !important; width: 100%; height: auto; }
      .viewport svg { max-width: 100%; height: auto; }
    }
  </style>
</head>
<body>
  <div class="app">
    <header class="toolbar">
      <div class="brand">
        <svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
          <defs>
            <linearGradient id="kappa-badge" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#047857" />
              <stop offset="100%" stop-color="#10b981" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" rx="8" fill="url(#kappa-badge)" />
          <path d="M10 8v16M10 16l10-7M10 16l10 8" stroke="#ecfdf5" stroke-width="2.6" stroke-linecap="round" fill="none" />
          <circle cx="10" cy="8" r="2.2" fill="#a7f3d0" />
          <circle cx="10" cy="24" r="2.2" fill="#a7f3d0" />
          <circle cx="21" cy="9" r="2.2" fill="#ffffff" />
          <circle cx="21" cy="24" r="2.2" fill="#ffffff" />
        </svg>
        <div class="title-group">
          <h1>${safeTitle}</h1>
          <span class="meta">Kappa Offline Export &bull; ${timestamp}</span>
        </div>
      </div>
      <div class="controls">
        <button type="button" id="zoom-out" title="Zoom out (-)">&minus;</button>
        <span class="zoom-readout" id="zoom-label">100%</span>
        <button type="button" id="zoom-in" title="Zoom in (+)">+</button>
        <button type="button" id="zoom-reset" title="Reset view (0)">Reset</button>
        <button type="button" id="zoom-fit" title="Fit diagram to window">Fit</button>
        <button type="button" id="theme-toggle" title="Toggle light/dark theme">Theme</button>
      </div>
    </header>
    <main class="stage" id="stage" aria-label="Diagram canvas">
      <div class="viewport" id="viewport">${safeSvg}</div>
    </main>
    <details class="source-panel">
      <summary>Mermaid Source</summary>
      <div class="source-actions">
        <button type="button" id="copy-source">Copy Source</button>
      </div>
      <pre><code id="source-code">${safeCode}</code></pre>
    </details>
  </div>
  <script>
    (() => {
      const root = document.documentElement;
      const stage = document.getElementById('stage');
      const viewport = document.getElementById('viewport');
      const zoomLabel = document.getElementById('zoom-label');
      const themeToggle = document.getElementById('theme-toggle');
      const copyBtn = document.getElementById('copy-source');
      const sourceEl = document.getElementById('source-code');

      let scale = 1;
      let tx = 0;
      let ty = 0;
      let dragging = false;
      let startX = 0;
      let startY = 0;

      const applyTransform = () => {
        viewport.style.transform = 'translate(' + tx + 'px, ' + ty + 'px) scale(' + scale + ')';
        zoomLabel.textContent = Math.round(scale * 100) + '%';
      };

      const clampScale = (next) => Math.min(8, Math.max(0.1, next));

      const zoomAround = (factor, clientX, clientY) => {
        const rect = stage.getBoundingClientRect();
        const cx = clientX - rect.left;
        const cy = clientY - rect.top;
        const nextScale = clampScale(scale * factor);
        const ratio = nextScale / scale;
        tx = cx - (cx - tx) * ratio;
        ty = cy - (cy - ty) * ratio;
        scale = nextScale;
        applyTransform();
      };

      const resetView = () => {
        scale = 1;
        tx = 0;
        ty = 0;
        applyTransform();
      };

      const fitView = () => {
        const svgEl = viewport.querySelector('svg');
        if (!svgEl) return resetView();
        resetView();
        const stageRect = stage.getBoundingClientRect();
        const svgRect = svgEl.getBoundingClientRect();
        if (svgRect.width <= 0 || svgRect.height <= 0) return;
        const fitScale = clampScale(
          Math.min((stageRect.width * 0.9) / svgRect.width, (stageRect.height * 0.9) / svgRect.height)
        );
        scale = fitScale;
        tx = (stageRect.width - stageRect.width * fitScale) / 2;
        ty = (stageRect.height - stageRect.height * fitScale) / 2;
        applyTransform();
      };

      const updateThemeLabel = () => {
        const isDark = root.getAttribute('data-theme') === 'dark';
        themeToggle.textContent = isDark ? 'Light Mode' : 'Dark Mode';
      };

      themeToggle.addEventListener('click', () => {
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        updateThemeLabel();
      });

      document.getElementById('zoom-in').addEventListener('click', () => {
        const r = stage.getBoundingClientRect();
        zoomAround(1.2, r.left + r.width / 2, r.top + r.height / 2);
      });
      document.getElementById('zoom-out').addEventListener('click', () => {
        const r = stage.getBoundingClientRect();
        zoomAround(1 / 1.2, r.left + r.width / 2, r.top + r.height / 2);
      });
      document.getElementById('zoom-reset').addEventListener('click', resetView);
      document.getElementById('zoom-fit').addEventListener('click', fitView);

      stage.addEventListener('wheel', (event) => {
        event.preventDefault();
        const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
        zoomAround(factor, event.clientX, event.clientY);
      }, { passive: false });

      stage.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        dragging = true;
        startX = event.clientX - tx;
        startY = event.clientY - ty;
        stage.classList.add('dragging');
        stage.setPointerCapture(event.pointerId);
      });
      stage.addEventListener('pointermove', (event) => {
        if (!dragging) return;
        tx = event.clientX - startX;
        ty = event.clientY - startY;
        applyTransform();
      });
      const stopDrag = () => {
        dragging = false;
        stage.classList.remove('dragging');
      };
      stage.addEventListener('pointerup', stopDrag);
      stage.addEventListener('pointercancel', stopDrag);
      stage.addEventListener('dblclick', resetView);

      window.addEventListener('keydown', (event) => {
        if (event.key === '+' || event.key === '=') {
          const r = stage.getBoundingClientRect();
          zoomAround(1.2, r.left + r.width / 2, r.top + r.height / 2);
        } else if (event.key === '-') {
          const r = stage.getBoundingClientRect();
          zoomAround(1 / 1.2, r.left + r.width / 2, r.top + r.height / 2);
        } else if (event.key === '0') {
          resetView();
        }
      });

      copyBtn.addEventListener('click', async () => {
        const text = sourceEl.textContent || '';
        try {
          await navigator.clipboard.writeText(text);
          copyBtn.textContent = 'Copied!';
        } catch {
          copyBtn.textContent = 'Select & Ctrl+C';
        }
        setTimeout(() => {
          copyBtn.textContent = 'Copy Source';
        }, 1500);
      });

      updateThemeLabel();
      applyTransform();
    })();
  </script>
</body>
</html>
`;
};
