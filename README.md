<div align="center">
  <img src="static/icons/kappa.svg" width="96" height="96" alt="Kappa — Offline Mermaid Studio" />
  <h1>Kappa — Offline Mermaid Studio</h1>
  <p>
    <strong>100% air-gapped, unrestricted, open-source Mermaid v13 diagramming workbench powered by Bun.</strong>
  </p>
  <p>
    <img src="https://img.shields.io/badge/Mermaid-v13.0.0-059669?style=flat-square" alt="Mermaid v13.0.0" />
    <img src="https://img.shields.io/badge/Runtime-Bun_%E2%89%A5_1.2.0-10b981?style=flat-square" alt="Bun >= 1.2.0" />
    <img src="https://img.shields.io/badge/Offline-100%25_Air--Gapped_PWA-047857?style=flat-square" alt="100% Air-Gapped PWA" />
    <img src="https://img.shields.io/badge/License-MIT-064e3b?style=flat-square" alt="MIT License" />
  </p>
</div>

**Kappa** is a local-first diagramming studio built on **Mermaid v13** (`@mermaid-js/mermaid-max@13.0.0`, `@mermaid-js/core@13.0.0`, `@mermaid-js/examples@13.0.0`, and `@mermaid-js/language-service-*@13.0.0`).

Forked from [`mermaid-js/mermaid-live-editor`](https://github.com/mermaid-js/mermaid-live-editor) and rebuilt for zero-network operation under **Bun**, Kappa removes all external renderers (`mermaid.ink`, Kroki), telemetry, remote Gist fetchers, commercial upsells, and remote JSON schema requests—so every editor capability, layout engine, icon pack, and exporter runs locally in your browser or installed PWA.

---

## Watch Explainer

<div align="center">
  <a href="video/out/kappa-explainer.mp4">
    <img src="video/out/kappa-teaser.webp" alt="Kappa — Offline Mermaid Studio 1080p60 Explainer Preview" width="960" />
  </a>
  <p>
    <a href="video/out/kappa-explainer.mp4"><strong>Watch Full 1080p60 Explainer (MP4)</strong></a> ·
    <a href="video/README.md">Video Studio &amp; Remotion Pipeline</a>
  </p>
</div>

---

## Screenshots

### Light & Dark Emerald Studio

Synchronized Emerald (`kappa` / `kappa-dark`) diagram themes, harmonized Monaco editor palettes, Studio controls, and live Service Worker status badge.

|                      Light Emerald Studio (`kappa`)                      |                   Dark Emerald Studio (`kappa-dark`)                   |
| :----------------------------------------------------------------------: | :--------------------------------------------------------------------: |
| ![Kappa Light Emerald Studio](assets/screenshots/kappa-light-studio.png) | ![Kappa Dark Emerald Studio](assets/screenshots/kappa-dark-studio.png) |

### Workspace & Direct Disk Sync / Native Unicode Output

Multi-diagram IndexedDB workspace (`kappa-workspace-v1`) with File System Access API disk sync alongside Mermaid v13's native terminal `Unicode` / `ASCII` renderer (`format: 'ascii'`).

|                          IndexedDB Workspace & Local Disk Sync                           |                   Native Mermaid v13 Unicode / ASCII Output                   |
| :--------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------: |
| ![Kappa Workspace Sidebar and Disk Sync](assets/screenshots/kappa-workspace-sidebar.png) | ![Kappa Native Unicode Preview](assets/screenshots/kappa-unicode-preview.png) |

### Offline Syntax Reference & Live Theme Tuner

Built-in zero-network syntax reference covering 39 Mermaid v13 diagram & config entries alongside the Live Theme Tuner (`--mermaid-*` CSS variables) and Actions export suite.

|                        Offline Mermaid v13 Syntax Reference                         |                     Live Theme Tuner & Actions Export Suite                     |
| :---------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------: |
| ![Kappa Offline Syntax Reference Drawer](assets/screenshots/kappa-offline-docs.png) | ![Kappa Live Theme Tuner and Actions](assets/screenshots/kappa-theme-tuner.png) |

---

## Features

### 100% Air-Gapped Offline PWA

- **Full Precaching Service Worker**: [`src/service-worker/index.ts`](src/service-worker/index.ts) precaches all immutable SvelteKit chunks, prerendered routes (`/edit`, `/view`, `/embed`, `/`, `404.html`), bundled `@fontsource-variable/recursive` fonts, Monaco and CodeMirror workers, Iconify packs (`logos`, `material-icon-theme`, `fa7-solid`, `fa7-regular`, `fa7-brands`), and Mermaid v13 diagram/layout chunks into `kappa-cache-<version>`.
- **Zero Telemetry & Zero Outbound Requests**: No analytics trackers, external renderers (`mermaid.ink`, Kroki), remote Gist loaders, or CDN fonts/schemas exist in the runtime.
- **Built-in Offline Verification**: Click the shield icon in the bottom-right toolbar to inspect live Service Worker registration (`Active & Precached`), cached asset count, online/offline indicator (`Offline Ready` / `Offline Mode` badge), and local storage policy.
- **Local Config JSON Schema**: Monaco validates the **Config** tab against the offline [`kappa://schemas/mermaid-config.json`](src/lib/util/mermaidConfigSchema.ts) schema (`enableSchemaRequest: false`) with autocomplete for Mermaid v13 diagram sections, `themeVariables`, `ascii`, `limits`, `elk`, `tidyTree`, and `grid`.

### Unrestricted Mermaid v13 Engine

- **34+ Diagram Types (38 Diagrams + Config Spec)**: Includes Flowcharts, Sequence, Class, State, Entity Relationship, C4 Model, Architecture, Block, Requirement, Gantt, Timeline, User Journey, Kanban, Git Graph, Mindmap, Pie, XY Chart, Quadrant Chart, plus Mermaid v13 additions such as **Agentflow**, **Event Modeling**, **Swimlane**, **Use Case**, **Ishikawa (Fishbone)**, **Cynefin Framework**, **Wardley Maps**, **Radar**, **Sankey**, **Treemap**, **Venn**, **Packet**, **TreeView**, **JSON**, **YAML**, **ZenUML**, and four **Railroad** grammar visualizers (`IR`, `EBNF`, `ABNF`, `PEG`).
- **5 Layout Engines**: Switch directly in the Studio toolbar between `default` (Auto), `layered`, `elk` (`@mermaid-js/layout-elk`), `tidy-tree`, and `grid`.
- **Uncapped Default Resource Limits**: [`src/lib/util/engineSettings.svelte.ts`](src/lib/util/engineSettings.svelte.ts) defaults to `maxSourceLength: 10,000,000`, `maxEdges: 100,000`, and `maxNodes: 100,000` (bypassing standard `50,000` / `5,000` / `10,000` caps). Customize or toggle **Uncapped Engine Limits** anytime via the **Mermaid v13 Engine Settings** modal (`Sliders` button in the bottom-right toolbar).
- **Classic & Hand-Drawn Looks**: Toggle between crisp vector `Classic` rendering and sketchy `Hand-Drawn` (`@mermaid-js/plugin-hand-drawn` / `svg2roughjs`) output, plus canvas dot-grid toggle.
- **Native Unicode / ASCII Text Preview**: Switch preview mode between **SVG**, **Unicode** (box-drawing glyphs), and **ASCII** (`+ - |`). Customize `Compact` / `Roomy` padding and `Max cols` width, inspect `columns × rows` dimensions, copy text, or download `.txt`.
- **Offline Syntax Reference**: Open the **Docs** drawer from the editor header or main menu to search across 39 catalog entries (6 categories), copy syntax snippets, read v13 notes, and load runnable offline examples.

### Emerald Technical Studio & Live Theme Tuner

- **Synchronized `kappa` & `kappa-dark` Themes**: Built-in Emerald Technical themes automatically track Light/Dark mode while preserving explicit theme selections (including `default`, `neutral`, `forest`, `dark`, `neo`, `neo-dark`, `redux`, `redux-dark`, `redux-color`, `redux-dark-color`, and `base`).
- **Live Theme Tuner**: Adjust 12 core palette tokens (`Primary Fill`, `Primary Text`, `Primary Border`, `Secondary Fill`, `Tertiary Fill`, `Canvas Background`, `Edge / Line Color`, `Body Text`, `Subgraph Fill`, `Subgraph Border`, `Note Fill`, `Note Border`), `Font Family` presets (`Recursive`, `System Sans`, `Monospace`), and `Font Size`. Changes preview instantaneously via **29 `--mermaid-*` CSS custom properties** before writing to `themeVariables` in your diagram config.
- **Harmonized Code Editors & Structured Diagnostics**: Desktop **Monaco Editor** (`kappa-light` / `kappa-dark`) and mobile **CodeMirror 6** (`kappaLightTheme` / `kappaDarkTheme`) feature semantic Mermaid highlighting, bidirectional **Link diagram to source** highlighting/navigation, and structured error banners displaying error codes, hints, and clickable **Jump to line** (`Line X:Y`) buttons.
- **Presentation (`/view`) & Isolated Embeds (`/embed`)**:
  - **`/view`**: Clean fullscreen-ready viewer supporting live cross-tab preview sync (`?live=<session>` via `BroadcastChannel`), Reset View, Fullscreen Presentation (`F` / `Esc`), and Back to Editor.
  - **`/embed`**: Store-free isolated embed route (zero shared `localStorage` access) with optional controls, light/dark toggle, grid toggle, and copyable `<iframe>` and `<mermaid-embed>` Web Component (`embed.js`) snippets in the **Share** dialog.

### IndexedDB Multi-Diagram Workspace & Direct Disk Sync

- **Local IndexedDB Workspace (`kappa-workspace-v1`)**: Create unlimited diagrams, organize with folders, duplicate, rename, move across folders, search by title/tags/code/folder/filename, and filter by folder or diagram type.
- **Unlimited Snapshot History**: Local **Timeline** (auto-saves every 60 seconds) and **Saved** bookmarks persist in IndexedDB alongside `.json` history export/import.
- **Full `.kappa.json` Backup & Restore**: Export your entire workspace (diagrams, folders, and history) to a validated `.kappa.json` archive and merge-import it on another machine.
- **Direct Disk Sync**: Open files (`.mmd`, `.mermaid`, `.md`, `.txt`) or entire local directories (ignoring `.git`, `.svelte-kit`, `dist`, `node_modules`) using the browser **File System Access API** (`showOpenFilePicker`, `showSaveFilePicker`, `showDirectoryPicker`) with seamless `<input type="file">`, `webkitdirectory`, and Blob download fallbacks.
- **Multi-Block Markdown (`.md`) Editing**: Opening a Markdown file with multiple fenced ` ```mermaid ` or `~~~mermaid` blocks displays a block picker so you can edit each block independently while **Save** updates only the active fenced block in place.

### Complete Local Export Suite

Available from the **Actions** card, canvas **Right-Click Context Menu**, **AsciiPreview** toolbar, and **Share** dialog:

| Format                            | Options & Capabilities                                                                                                                                           |
| :-------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SVG** (`.svg`)                  | Vector download with optional transparent background and hand-drawn `<foreignObject>` clipping fix                                                               |
| **PNG** (`.png`)                  | `Auto` (2× scale), custom `Width`, or custom `Height` (3–10,000 px), optional transparent background, plus **Copy Image** to clipboard                           |
| **Standalone HTML** (`.html`)     | Single-file, zero-network offline viewer bundling sanitized SVG, zoom/pan/fit/reset controls (`+`, `-`, `0`), light/dark toggle, and collapsible copyable source |
| **Markdown** (`.md`)              | Download fenced `.md` file or **Copy Markdown** snippet (auto-adjusts fence length if code contains backticks)                                                   |
| **Unicode / ASCII Text** (`.txt`) | Download or copy native Mermaid v13 box-drawing Unicode or ASCII output from Text Preview                                                                        |
| **Mermaid Source** (`.mmd`)       | Download raw `.mmd` source or copy diagram code                                                                                                                  |
| **Print / PDF**                   | Browser print dialog styled with `@media print` to hide all studio chrome                                                                                        |
| **Offline Link & Embed**          | Compressed `#pako:` hash snapshot URL, `<iframe>` snippet, and `<mermaid-embed>` Web Component snippet                                                           |

---

## Keyboard Shortcuts & Canvas Controls

| Context                    | Shortcut / Action                | Behavior                                                                                                                  |
| :------------------------- | :------------------------------- | :------------------------------------------------------------------------------------------------------------------------ |
| **Presentation (`/view`)** | `F`                              | Toggle fullscreen presentation mode                                                                                       |
| **Presentation (`/view`)** | `Esc`                            | Exit fullscreen mode                                                                                                      |
| **Code Editor (Monaco)**   | `Ctrl + /`                       | Toggle line comment                                                                                                       |
| **Workspace / History**    | `Enter` / `Esc`                  | Commit or cancel inline rename                                                                                            |
| **Modals & Drawers**       | `Esc`                            | Close active dialog (`OfflineDocsDrawer`, `ThemeTunerDialog`, `EngineSettingsDialog`, `Share`)                            |
| **Diagram Canvas**         | `Right-click`                    | Context menu (`Go to source`, `Find references`, `Copy source`, `Copy` & `Download` actions, `Print / PDF`, `Reset View`) |
| **Standalone HTML Export** | `+` / `-` / `0` / `Double-click` | Zoom in, zoom out, reset view (`100%`)                                                                                    |

---

## Requirements

- [Bun](https://bun.sh/) `>= 1.2.0`
- [Node.js](https://nodejs.org/) `>= 20.19.0` (used by Vite / Vitest tooling)

---

## Quickstart

```sh
# 1. Install dependencies
bun install

# 2. Start the development server (http://localhost:3000)
bun run dev

# 3. Build the static offline bundle into dist/
bun run build

# 4. Serve the built static dist/ bundle completely offline (http://127.0.0.1:4173)
bun run serve
```

> **Environment variables**: `KAPPA_PORT` (or `PORT`, default `4173`) and `HOST` (default `127.0.0.1`) configure `bun run serve`. `KAPPA_BASE_PATH` sets a custom SvelteKit base path during `bun run build`.

---

## Installing as a Desktop / Mobile PWA

1. Build and start the offline production server (or host `dist/` over HTTPS or `localhost`):

   ```sh
   bun run build && bun run serve
   ```

2. Open `http://127.0.0.1:4173/edit` in Chromium, Chrome, Edge, or Safari.
3. Wait for the bottom-right status badge to display **Offline Ready** (confirming `service-worker.js` has precached all `kappa-cache-*` assets from [`static/manifest.json`](static/manifest.json)).
4. Click your browser's **Install** icon in the address bar (or _Menu → Install Kappa_) to run Kappa as a standalone offline application launching at `/edit`.

---

## Docker & Static Self-Hosting

Kappa builds a 100% static bundle into `dist/` via `@sveltejs/adapter-static`. You can serve `dist/` directly with [`bun run serve`](scripts/serve-offline.ts) or any static web server (such as Nginx using [`nginx.conf`](nginx.conf) on port `8080`, copying `dist/` into `/usr/share/nginx/html` with SPA fallback to `index.html`).

> **Note on repository Docker files**: [`docker-compose.yml`](docker-compose.yml) (exposing ports `3000` and `24678` for target `mermaid-dev`) and [`Dockerfile`](Dockerfile) remain from the upstream `mermaid-live-editor` template and still reference `pnpm-lock.yaml` / `/app/docs` rather than Kappa's `bun.lock` / `dist/` pipeline. For local containerization, build `dist/` with Bun first or serve `dist/` in an Nginx container with [`nginx.conf`](nginx.conf).

---

## Scripts

| Command                             | Description                                                                                                   |
| :---------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| `bun run dev`                       | Build `static/embed.js` and start Vite dev server (`http://localhost:3000`)                                   |
| `bun run dev:force`                 | Start dev server with `KAPPA_LOCAL=true` and `--force`                                                        |
| `bun run build`                     | Bundle `static/embed.js` and build static offline site + `service-worker.js` to `dist/`                       |
| `bun run build:embed`               | Build standalone `<mermaid-embed>` script (`src/embed-loader.ts` → `static/embed.js`)                         |
| `bun run preview`                   | Preview built `dist/` bundle via Vite (`http://localhost:3000`)                                               |
| `bun run serve`                     | Serve `dist/` offline via Bun (`scripts/serve-offline.ts` at `http://127.0.0.1:4173`)                         |
| `bun run check`                     | Run `svelte-kit sync` and `svelte-check` TypeScript/Svelte diagnostics                                        |
| `bun run check:watch`               | Run `svelte-check` in watch mode                                                                              |
| `bun run lint`                      | Check formatting (`prettier --check --cache .`) and lint rules (`eslint .`)                                   |
| `bun run lint:fix`                  | Auto-format with Prettier and fix ESLint issues                                                               |
| `bun run format`                    | Format repository files with Prettier                                                                         |
| `bun run test`                      | Run Vitest unit suite and Playwright E2E suite                                                                |
| `bun run test:unit -- --run`        | Run Vitest unit tests (`test:unit:ui` and `test:unit:coverage` also available)                                |
| `bun run test:e2e`                  | Run Playwright end-to-end tests against `bun run preview` (`test:e2e:ui` and `test:e2e:debug` also available) |
| `bun run scripts/generate-icons.ts` | Regenerate Graph-Node Kappa PNG and ICO icons from pure TypeScript                                            |

---

## Attribution & License

Kappa builds on the open-source [Mermaid](https://github.com/mermaid-js/mermaid) engine and the [Mermaid Live Editor](https://github.com/mermaid-js/mermaid-live-editor) community project. Released under the [MIT License](LICENSE).
