# CLAUDE.md

## Commands

Uses **Bun** (`>= 1.2.0`) and Node.js (`>= 20.19.0`).

- `bun run dev` — builds `static/embed.js` and starts the Vite dev server on `http://localhost:3000`
- `bun run build` — builds `static/embed.js` and emits the static site to `dist/`
- `bun run build:embed` — builds `static/embed.js` via `vite.embed.config.js`
- `bun run serve` — runs `scripts/serve-offline.ts` to serve `dist/` locally on `http://127.0.0.1:4173` (configurable via `KAPPA_PORT` / `PORT` / `HOST`) with `Service-Worker-Allowed: /` and SPA fallback
- `bun run check` — `svelte-kit sync` + `svelte-check --tsconfig ./tsconfig.json`
- `bun run lint` / `bun run lint:fix` — Prettier + ESLint
- `bun run test:unit` — Vitest in watch mode; `bun run test:unit -- --run` for a single pass
- Single unit test: `bunx vitest run src/lib/util/serde.test.ts` (note: on Windows, use `bunx vitest` rather than `bunx --bun vitest`, which hits a Bun worker-fork path bug)
- `bun run test:e2e` — Playwright tests in `tests/` (`:ui` / `:debug` for interactive runs)
- `bun run test` — unit tests + Playwright e2e
- `bun run scripts/generate-icons.ts` — pure TypeScript + `node:zlib` generator for `static/favicon.ico`, `static/favicon.png`, `static/pwa-192.png`, and `static/pwa-512.png`

Gotchas:

- Do not use `bunx --bun vitest` on Windows; use `bunx vitest` (matching `package.json` `test:unit`).
- Local Playwright runs can be flaky under parallel workers; retry or pass `--workers=1` before assuming a real failure.
- Line endings follow `.gitattributes` (`* text=auto eol=lf`).

## Architecture

SvelteKit 3 + Svelte 5 (runes) SPA using `@sveltejs/adapter-static` with **zero runtime network dependencies**. **`dist/` is build output** — never edit it. Routes: `/` (redirects), `/edit` (main studio), `/view` (presentation/live-preview viewer), `/embed` (standalone embeddable frame).

### Air-gapped & Offline Service Worker

- `src/service-worker/index.ts` (with `src/service-worker/tsconfig.json`, excluded from root `tsconfig.json`) uses SvelteKit 3's `$app/manifest` (`immutable`, `assets`, `prerendered`), `$app/env`, `$app/paths`, and `$app/service-worker` to precache all build and static assets under `kappa-cache-${version}` and serve offline navigations cache-first.
- `src/lib/util/offlineStatus.svelte.ts` tracks `isOnline`, `swState`, and `cachedAssetsCount` for the Navbar status badge and Privacy & Offline Verification dialog.
- Env vars use the `KAPPA_` prefix (`vite.config.js`, `src/lib/util/env.ts`) and hold only local metadata (`basePath`, `appVersion`). All external renderers (`mermaid.ink`, Kroki), Gist loaders, Plausible analytics, and Mermaid.ai integrations are removed.

### State Flow & Kappa Themes

`src/lib/util/state.svelte.ts` is the reactive source of truth for the active diagram:

- `inputState` — `$state` rune holding `State` (`code`, `mermaid` config JSON, `pan`, `zoom`, `rough`, `grid`, `editorMode`), persisted to `localStorage` key `codeStore` (except on `/view`). All writes go through `update()` (`updateCode`, `updateCodeStore`, `updateConfig`, `replaceInputState`, etc.), wrapped in `untrack` so calling effects do not subscribe to `inputState`.
- `validatedState` — read-only validated snapshot (`error`, `serialized`, `diagramType`).
- Managed themes (`syncManagedTheme`): when `config.theme` is unset (`{}`), `'kappa'`, or `'kappa-dark'`, it stays synced with site mode (`kappa` / `kappa-dark`); when `config.theme` is `'default'` or `'dark'`, it syncs `'default'` / `'dark'`; any explicit user theme (`forest`, `redux-color`, etc.) is left untouched.
- `src/lib/util/kappaThemes.ts` defines `KAPPA_LIGHT_THEME_CONFIG`, `KAPPA_DARK_THEME_CONFIG` (built on Mermaid's `base` theme + Emerald Technical Studio `themeVariables`), and `KAPPA_CSS_VARIABLE_KEYS` (`--mermaid-*`). Both `renderView.ts` and `state.svelte.ts` register `'kappa'` and `'kappa-dark'` via `registerCustomThemePreset` from `mermaid.ts`.
- Serialized state is mirrored into the URL hash (`#pako:...`) for local snapshots/embeds; external/URL loads pass through `sanitize.ts` while local edits allow `limits` and `themeVariables`.

### Local Workspace, Disk Sync & History

- `src/lib/util/workspaceDb.ts` — IndexedDB (`kappa-workspace-v1`: `diagrams`, `folders`, `history` stores) with automatic in-memory fallback when `indexedDB` is unavailable and `.kappa.json` backup export/import.
- `src/lib/util/workspaceState.svelte.ts` — Svelte 5 workspace store managing diagrams, folders, search/type filters, debounced auto-save, and legacy `localStorage` history migration.
- `src/lib/components/History/historyState.svelte.ts` — unlimited auto/manual snapshot timeline synced to IndexedDB.
- `src/lib/util/markdownBlocks.ts` & `src/lib/util/diskSync.ts` — File System Access API (`showOpenFilePicker`, `showSaveFilePicker`, `showDirectoryPicker`) + file/download fallbacks for `.mmd`, `.mermaid`, `.md` (surgical replacement of individual ` ```mermaid ` / `~~~mermaid` fenced blocks), and `.txt`.

### Rendering & Studio Features

- `src/lib/util/mermaid.ts` wraps `@mermaid-js/mermaid-max` with uncapped defaults from `src/lib/util/engineSettings.svelte.ts` (`maxSourceLength: 10_000_000`, `maxEdges: 100_000`, `maxNodes: 100_000`), registers bundled Iconify packs (`logos`, `material-icon-theme`, `fa`, `fas`, `far`, `fab`), exposes `renderText` for Mermaid v13 native `Unicode` / `ASCII` text output, and supports `default`, `layered`, `elk`, `tidy-tree`, and `grid` layouts.
- `View.svelte` / `DiagramCanvas.svelte` / `renderView.ts` handle SVG rendering (`svg-pan-zoom` + `svg2roughjs` hand-drawn mode) and `AsciiPreview.svelte`.
- `src/lib/data/diagramReference.ts` powers the searchable Offline Syntax Reference drawer backed by `@mermaid-js/examples`.
- `src/lib/util/standaloneHtml.ts` & `src/lib/util/export.ts` power local SVG, Hi-Res/Transparent PNG, `.mmd`, Markdown `.md`, ASCII `.txt`, self-contained `.html`, and Print/PDF (`@media print`) exports.

### Editors & Styling

- `DesktopEditor.svelte` (Monaco + `@mermaid-js/language-service-monaco`, custom `kappa-light`/`kappa-dark` themes, and local Draft-07 JSON Schema from `src/lib/util/mermaidConfigSchema.ts` with `enableSchemaRequest: false`) and `MobileEditor.svelte` (CodeMirror + `@mermaid-js/language-service-codemirror` with harmonized Emerald Technical surfaces), wrapped by `Editor.svelte` with structured Mermaid v13 diagnostics and jump-to-line support.
- Emerald Technical Studio CSS tokens live in `src/app.css` (Tailwind CSS 4 via `@tailwindcss/vite`); vendored shadcn-svelte components live in `src/lib/components/ui/`.
- Custom SVG icons in `static/icons/` load via `unplugin-icons` (`~icons/custom/*`), including `static/icons/kappa.svg`. Internal module imports use `#lib/*` (`package.json` `imports`).

## Conventions

- ESLint enforces alphabetically sorted object keys in `src/` for objects with 5+ keys (`sort-keys/sort-keys-fix`), plus `typescript-eslint` strict and `unicorn` rules.
- Unit tests are colocated with source (`*.test.ts` in `src/`); Vitest runs with `jsdom`. Playwright E2E specs live in `tests/` and use `data-testid` constants from `src/lib/constants.ts` (`TID`).
