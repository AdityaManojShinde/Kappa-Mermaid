# Kappa — Offline Mermaid Studio

**Kappa** is a 100% offline-first, unrestricted, open-source (MIT) diagramming workbench powered by **Mermaid v13** (`@mermaid-js/mermaid-max@13.0.0`, `@mermaid-js/examples@13.0.0`, and `@mermaid-js/language-service-*@13.0.0`).

Forked from [`mermaid-js/mermaid-live-editor`](https://github.com/mermaid-js/mermaid-live-editor) and rebuilt for completely air-gapped local use under **Bun**, Kappa removes all external renderers (`mermaid.ink`, Kroki), telemetry, remote Gist fetchers, commercial upsells, and remote JSON schema fetches so every editor feature runs locally in your browser or installed PWA.

## Core Capabilities

- **100% Air-Gapped Offline PWA**: SvelteKit Service Worker precaches all build chunks, fonts (`@fontsource-variable/recursive`), Monaco/CodeMirror workers, Iconify packs, and Mermaid v13 diagram/layout chunks—zero outbound network requests at runtime.
- **Unrestricted Mermaid v13 Engine**: Generous uncapped defaults (`maxSourceLength: 10_000_000`, `maxEdges: 100_000`, `maxNodes: 100_000`) configurable in local Engine Settings so large architecture diagrams parse and render without arbitrary limits.
- **Dual Preview (SVG + Native ASCII / Unicode)**: Switch seamlessly between interactive PanZoom/rough SVG rendering and Mermaid v13's native terminal `Unicode` / `ASCII` text renderer (`format: 'ascii'`).
- **Studio Controls & Emerald Technical Theme**: Built-in `kappa` and `kappa-dark` diagram themes synchronized with light/dark UI mode, layout engine selector (`default`, `layered`, `elk`, `tidy-tree`, `grid`), Classic/Hand-Drawn look toggle, live `--mermaid-*` Theme Tuner, and harmonized Monaco (`kappa-light` / `kappa-dark`) and CodeMirror editors.
- **Local IndexedDB Workspace & Direct Disk Sync**: Unlimited named diagrams, folders, search, unlimited local snapshot history, full `.kappa.json` backup/restore, and File System Access API integration (`showOpenFilePicker` / `showSaveFilePicker` / `showDirectoryPicker` with file/download fallbacks) for `.mmd`, `.mermaid`, `.md` (multi-block fenced Markdown editing), and `.txt` files.
- **Offline Syntax Reference & Config Autocomplete**: Built-in searchable reference catalog covering 34+ Mermaid v13 diagram types and local `kappa://schemas/mermaid-config.json` validation inside Monaco.
- **Local Exports**: Export standalone `.svg`, 2×/custom/transparent `.png`, `.mmd`, fenced Markdown `.md`, Unicode/ASCII `.txt`, self-contained offline `.html` viewer, and Print/PDF (`@media print`).

## Requirements

- [Bun](https://bun.sh/) `>= 1.2.0`
- [Node.js](https://nodejs.org/) `>= 20.19.0` (used by Vite/Vitest tooling as needed)

## Quickstart

```sh
# Install dependencies
bun install

# Start the development server (http://localhost:3000)
bun run dev

# Build the static offline bundle into dist/
bun run build

# Serve the static dist/ bundle completely offline (http://127.0.0.1:4173)
bun run serve
```

## Useful Scripts

- `bun run check` — Run `svelte-kit sync` and `svelte-check`
- `bun run lint` — Check Prettier formatting and ESLint rules
- `bun run lint:fix` — Format with Prettier and auto-fix ESLint issues
- `bun run test:unit -- --run` — Run Vitest unit tests
- `bun run test:e2e` — Run Playwright end-to-end tests
- `bun run scripts/generate-icons.ts` — Regenerate Graph-Node Kappa PNG and ICO icons from pure TypeScript

## Attribution & License

Kappa builds on the open-source [Mermaid](https://github.com/mermaid-js/mermaid) engine and [Mermaid Live Editor](https://github.com/mermaid-js/mermaid-live-editor) community project. Released under the [MIT License](LICENSE).
