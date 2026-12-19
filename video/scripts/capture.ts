import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const VIDEO_DIR = resolve(SCRIPT_DIR, '..');
const ROOT_DIR = resolve(VIDEO_DIR, '..');
const DIST_EDIT_HTML = resolve(ROOT_DIR, 'dist', 'edit.html');
const CAPTURES_DIR = resolve(VIDEO_DIR, 'captures');
const RAW_CAPTURES_DIR = resolve(CAPTURES_DIR, 'raw');
const CLIPS_DIR = resolve(VIDEO_DIR, 'public', 'clips');
const METADATA_PATH = resolve(VIDEO_DIR, 'src', 'clipMetadata.generated.json');

const PORT = Number(process.env.KAPPA_PORT ?? 4174);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const VIEWPORT = { width: 1920, height: 1080 } as const;

type ClipId =
  | '01-live-coding-themes'
  | '02-v13-engine-ascii'
  | '03-workspace-disk'
  | '04-docs-tuner'
  | '05-offline-exports';

interface ClipMetadata {
  file: string;
  durationSec: number;
  framesAt60fps: number;
  width: number;
  height: number;
}

interface ClipDefinition {
  id: ClipId;
  setup: (page: Page, context: BrowserContext) => Promise<void>;
  act: (page: Page, context: BrowserContext) => Promise<void>;
}

const TID = {
  asciiPreview: 'ascii-preview',
  diagramDocumentationButton: 'diagram-documentation-button',
  offlineDocsDrawer: 'offline-docs-drawer',
  offlineDocsSearch: 'offline-docs-search',
  offlineStatusBadge: 'offline-status-badge',
  pngTransparentToggle: 'png-transparent-toggle',
  previewModeAscii: 'preview-mode-ascii',
  previewModeUnicode: 'preview-mode-unicode',
  studioLayoutPicker: 'studio-layout-picker',
  studioLookToggle: 'studio-look-toggle',
  themeToggleButton: 'theme-toggle-button',
  themeTunerApplyButton: 'theme-tuner-apply-button',
  themeTunerButton: 'theme-tuner-button',
  themeTunerDialog: 'theme-tuner-dialog',
  workspaceCreateButton: 'workspace-create-button',
  workspaceSearchInput: 'workspace-search-input',
  workspaceSidebar: 'workspace-sidebar',
  workspaceToggleButton: 'workspace-toggle-button'
} as const;

const runChecked = (command: string, args: string[], cwd: string): string => {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(' ')} failed (exit ${result.status}):\n${result.stderr || result.stdout}`
    );
  }
  return result.stdout.trim();
};

const isServerUp = async (): Promise<boolean> => {
  try {
    const res = await fetch(`${BASE_URL}/edit`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
};

const waitForServer = async (timeoutMs = 20_000): Promise<void> => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isServerUp()) {
      return;
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
  }
  throw new Error(`Timed out waiting for Kappa server at ${BASE_URL}`);
};

const stopProcessTree = (pid: number | undefined): void => {
  if (!pid) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try {
      process.kill(-pid, 'SIGTERM');
    } catch {
      try {
        process.kill(pid, 'SIGTERM');
      } catch {
        // Ignore already-exited process.
      }
    }
  }
};

const ensureBuildAndStartServer = async (): Promise<(() => void) | null> => {
  if (!existsSync(DIST_EDIT_HTML)) {
    console.log('dist/edit.html missing; building Kappa in repository root...');
    runChecked('bun', ['run', 'build'], ROOT_DIR);
  }

  if (await isServerUp()) {
    console.log(`Reusing active Kappa server at ${BASE_URL}`);
    return null;
  }

  console.log(`Starting Kappa offline server on ${BASE_URL}...`);
  const serverProc = spawn('bun', ['run', 'serve'], {
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      KAPPA_PORT: String(PORT)
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  serverProc.stderr?.on('data', (chunk) => {
    const msg = String(chunk).trim();
    if (msg) console.error(`[serve] ${msg}`);
  });

  await waitForServer();
  console.log(`Kappa offline server ready at ${BASE_URL}`);

  return () => {
    stopProcessTree(serverProc.pid);
  };
};

const waitForEditorReady = async (page: Page): Promise<void> => {
  await page.locator('.monaco-editor').waitFor({ state: 'visible', timeout: 20_000 });
  await page.locator('#view svg').waitFor({ state: 'visible', timeout: 20_000 });
  await page.waitForTimeout(350);
};

const waitForOfflineReady = async (page: Page): Promise<void> => {
  const badge = page.getByTestId(TID.offlineStatusBadge);
  await badge.waitFor({ state: 'visible', timeout: 20_000 });
  await badge.getByText('Offline Ready').waitFor({ state: 'visible', timeout: 25_000 });

  const deadline = Date.now() + 25_000;
  while (Date.now() < deadline) {
    const ready = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg.active?.state === 'activated' && navigator.serviceWorker.controller);
    });
    if (ready) {
      return;
    }
    await page.waitForTimeout(100);
  }
  throw new Error('Timed out waiting for Service Worker controller activation.');
};

const replaceEditorCode = async (page: Page, code: string, delay = 0): Promise<void> => {
  const editor = page.locator('.monaco-editor');
  await editor.click();
  await page.keyboard.press('Control+KeyA');
  await page.keyboard.press('Backspace');
  const lines = code.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    if (i > 0) {
      await page.keyboard.insertText('\n');
    }
    if (delay > 0) {
      await page.keyboard.type(lines[i], { delay });
    } else {
      await page.keyboard.insertText(lines[i]);
    }
  }
};

const typeEditorLines = async (page: Page, lines: string[], delay = 20): Promise<void> => {
  const editor = page.locator('.monaco-editor');
  await editor.click();
  await page.keyboard.press('Control+End');
  for (const line of lines) {
    await page.keyboard.insertText('\n');
    await page.keyboard.type(line, { delay });
  }
};

const probeMedia = (
  filePath: string
): { durationSec: number; width: number; height: number } => {
  const raw = runChecked(
    'ffprobe',
    [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=width,height:format=duration',
      '-of',
      'json',
      filePath
    ],
    VIDEO_DIR
  );
  const parsed = JSON.parse(raw) as {
    format?: { duration?: string };
    streams?: { width?: number; height?: number }[];
  };
  const durationSec = Number.parseFloat(parsed.format?.duration ?? '0');
  const stream = parsed.streams?.[0];
  return {
    durationSec: Number.isFinite(durationSec) ? durationSec : 0,
    height: stream?.height ?? 1080,
    width: stream?.width ?? 1920
  };
};

const CLIPS: ClipDefinition[] = [
  {
    id: '01-live-coding-themes',
    setup: async (page) => {
      await page.goto(`${BASE_URL}/edit`, { waitUntil: 'domcontentloaded' });
      await waitForEditorReady(page);
      await waitForOfflineReady(page);
      await replaceEditorCode(
        page,
        ['flowchart LR', '  User([Browser]) --> Studio[Kappa Studio]', '  Studio --> Engine[(Mermaid v13)]'].join(
          '\n'
        )
      );
      await page.locator('#view').getByText('Mermaid v13').waitFor({ state: 'visible' });
      await page.waitForTimeout(400);
    },
    act: async (page) => {
      await page.waitForTimeout(350);
      await typeEditorLines(
        page,
        ['  Engine --> Store[(IndexedDB)]', '  Engine --> Export([SVG / PNG / HTML])'],
        18
      );
      await page.locator('#view').getByText('IndexedDB').waitFor({ state: 'visible', timeout: 8000 });
      await page.waitForTimeout(750);

      // Toggle Light (kappa) -> Dark (kappa-dark)
      await page.getByTestId(TID.themeToggleButton).click();
      await page.waitForTimeout(1600);

      // Toggle back to Light Emerald (kappa)
      await page.getByTestId(TID.themeToggleButton).click();
      await page.waitForTimeout(900);
    }
  },
  {
    id: '02-v13-engine-ascii',
    setup: async (page) => {
      await page.goto(`${BASE_URL}/edit`, { waitUntil: 'domcontentloaded' });
      await waitForEditorReady(page);
      await page.locator('#view').getByText('Christmas').waitFor({ state: 'visible' });
      await page.waitForTimeout(350);
    },
    act: async (page) => {
      await page.waitForTimeout(350);
      // Switch layout to ELK
      await page.getByTestId(TID.studioLayoutPicker).selectOption('elk');
      await page.locator('#view svg').waitFor({ state: 'visible' });
      await page.waitForTimeout(950);

      // Toggle Hand-Drawn look
      await page.getByTestId(TID.studioLookToggle).click();
      await page.locator('#view svg').waitFor({ state: 'visible' });
      await page.waitForTimeout(1150);

      // Switch Preview Mode: SVG -> Unicode
      await page.getByTestId(TID.previewModeUnicode).click();
      const asciiPreview = page.getByTestId(TID.asciiPreview);
      await asciiPreview.waitFor({ state: 'visible' });
      await asciiPreview.getByText('Christmas').waitFor({ state: 'visible' });
      await page.waitForTimeout(1100);

      // Switch Unicode -> ASCII
      await page.getByTestId(TID.previewModeAscii).click();
      await asciiPreview.getByText('Christmas').waitFor({ state: 'visible' });
      await page.waitForTimeout(1200);
    }
  },
  {
    id: '03-workspace-disk',
    setup: async (page) => {
      await page.goto(`${BASE_URL}/edit`, { waitUntil: 'domcontentloaded' });
      await waitForEditorReady(page);
      await page.waitForTimeout(350);
    },
    act: async (page) => {
      await page.waitForTimeout(250);
      await page.getByTestId(TID.workspaceToggleButton).click();
      const sidebar = page.getByTestId(TID.workspaceSidebar);
      await sidebar.waitFor({ state: 'visible' });
      await page.waitForTimeout(550);

      // Create new diagram and rename it
      await sidebar.getByTestId(TID.workspaceCreateButton).click();
      await sidebar.getByText('Untitled Diagram').waitFor({ state: 'visible' });
      await sidebar.getByTitle('Rename').first().click();
      const renameInput = sidebar.getByLabel('Diagram title');
      await renameInput.fill('Airgap Mesh');
      await renameInput.press('Enter');
      await sidebar.getByText('Airgap Mesh').waitFor({ state: 'visible' });
      await page.waitForTimeout(450);

      // Give it crisp diagram code so live preview reflects the new workspace entry
      await replaceEditorCode(
        page,
        ['flowchart TD', '  Vault[(IndexedDB)] --> Mesh[Airgap Mesh]', '  Mesh --> Disk[Local Disk Sync]'].join(
          '\n'
        )
      );
      await page.locator('#view').getByText('Airgap Mesh').waitFor({ state: 'visible' });
      await page.waitForTimeout(500);

      // Filter with Search
      const search = sidebar.getByTestId(TID.workspaceSearchInput);
      await search.click();
      await page.keyboard.type('Airgap', { delay: 40 });
      await page.waitForTimeout(750);
      await search.fill('');
      await page.waitForTimeout(400);

      // Scroll sidebar to highlight Local Disk Sync & .kappa.json Backup controls
      await sidebar.locator('.overflow-y-auto').first().evaluate((el) => {
        el.scrollTo({ behavior: 'smooth', top: el.scrollHeight });
      });
      await page.waitForTimeout(1300);
    }
  },
  {
    id: '04-docs-tuner',
    setup: async (page) => {
      await page.goto(`${BASE_URL}/edit`, { waitUntil: 'domcontentloaded' });
      await waitForEditorReady(page);
      await replaceEditorCode(
        page,
        [
          'flowchart LR',
          '  A[Client App] --> B{API Gateway}',
          '  B -->|Auth| C[Token Service]',
          '  B -->|Data| D[(Emerald Vault)]'
        ].join('\n')
      );
      await page.locator('#view').getByText('Emerald Vault').waitFor({ state: 'visible' });
      await page.waitForTimeout(350);
    },
    act: async (page) => {
      await page.waitForTimeout(250);
      // Open Offline Docs Drawer and search
      await page.getByTestId(TID.diagramDocumentationButton).click();
      const drawer = page.getByTestId(TID.offlineDocsDrawer);
      await drawer.waitFor({ state: 'visible' });
      await page.waitForTimeout(450);

      const docsSearch = drawer.getByTestId(TID.offlineDocsSearch);
      await docsSearch.click();
      await page.keyboard.type('Sequence', { delay: 45 });
      await drawer.getByRole('button', { name: /Sequence/ }).first().click();
      await page.waitForTimeout(1150);

      // Close Docs Drawer and open Theme Tuner Dialog
      await page.keyboard.press('Escape');
      await drawer.waitFor({ state: 'hidden' });
      await page.waitForTimeout(300);

      await page.getByTestId(TID.themeTunerButton).click();
      const tuner = page.getByTestId(TID.themeTunerDialog);
      await tuner.waitFor({ state: 'visible' });
      await page.waitForTimeout(450);

      // Live adjust Primary Fill, Primary Text, and Edge / Line Color tokens
      const primaryColorInput = tuner
        .locator('label', { hasText: 'Primary Fill' })
        .locator('input[type="text"]');
      await primaryColorInput.fill('#10b981');
      await page.waitForTimeout(450);

      const primaryTextInput = tuner
        .locator('label', { hasText: 'Primary Text' })
        .locator('input[type="text"]');
      await primaryTextInput.fill('#ecfdf5');
      await page.waitForTimeout(450);

      const lineColorInput = tuner
        .locator('label', { hasText: 'Edge / Line Color' })
        .locator('input[type="text"]');
      await lineColorInput.fill('#065f46');
      await page.waitForTimeout(600);

      // Apply tokens to config & showcase updated emerald diagram
      await tuner.getByTestId(TID.themeTunerApplyButton).click();
      await tuner.waitFor({ state: 'hidden' });
      await page.waitForTimeout(1100);
    }
  },
  {
    id: '05-offline-exports',
    setup: async (page) => {
      await page.goto(`${BASE_URL}/edit`, { waitUntil: 'domcontentloaded' });
      await waitForEditorReady(page);
      await waitForOfflineReady(page);
      await page.waitForTimeout(350);
    },
    act: async (page, context) => {
      await page.waitForTimeout(400);
      // Prove 100% air-gapped offline reload (keep context offline until page closes)
      await context.setOffline(true);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForEditorReady(page);
      await page.getByTestId(TID.offlineStatusBadge).getByText('Offline Mode').waitFor({
        state: 'visible',
        timeout: 15_000
      });
      await page.waitForTimeout(900);

      // Open Privacy & Air-Gapped Verification dialog
      await page.getByRole('button', { name: '100% Air-Gapped & Offline Verification' }).click();
      await page.getByText('Zero Telemetry & Zero Network Policy').waitFor({ state: 'visible' });
      await page.waitForTimeout(1500);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(350);

      // Collapse Sample Diagrams so Actions export panel has full room
      await page.getByText('Sample Diagrams', { exact: true }).click();
      await page.getByText('Actions', { exact: true }).click();
      await page.getByTestId(TID.pngTransparentToggle).waitFor({ state: 'visible' });
      await page.waitForTimeout(400);
      await page.getByTestId(TID.pngTransparentToggle).click();
      await page.waitForTimeout(1000);
    }
  }
];

const recordAndTranscodeClip = async (
  browser: Browser,
  clip: ClipDefinition
): Promise<ClipMetadata> => {
  console.log(`\n=== Capturing ${clip.id} ===`);
  const context = await browser.newContext({
    deviceScaleFactor: 1,
    recordVideo: {
      dir: RAW_CAPTURES_DIR,
      size: VIEWPORT
    },
    viewport: VIEWPORT
  });

  const page = await context.newPage();
  const video = page.video();
  if (!video) {
    throw new Error('Playwright video recorder was not initialized.');
  }

  let actionStartMs = 0;
  let actionEndMs = 0;

  try {
    await clip.setup(page, context);
    // Force a tiny visual beat right at action start to anchor the screencast PTS
    await page.mouse.move(960, 540);
    await page.waitForTimeout(150);
    actionStartMs = Date.now();

    await clip.act(page, context);

    await page.mouse.move(962, 542);
    await page.waitForTimeout(200);
    actionEndMs = Date.now();
  } finally {
    await page.close();
    await context.close();
  }

  const closedAtMs = Date.now();
  const rawWebmPath = await video.path();
  const rawMeta = probeMedia(rawWebmPath);
  const actionSpanSec = Math.max(4.5, (actionEndMs - actionStartMs) / 1000);
  const closeTailSec = Math.max(0, (closedAtMs - actionEndMs) / 1000);
  const trimStartSec = Math.max(0, rawMeta.durationSec - actionSpanSec - Math.min(closeTailSec, 0.25));
  const targetDurationSec = Math.min(actionSpanSec, Math.max(0.5, rawMeta.durationSec - trimStartSec));

  const outputFile = `clips/${clip.id}.mp4`;
  const outputPath = resolve(CLIPS_DIR, `${clip.id}.mp4`);

  runChecked(
    'ffmpeg',
    [
      '-y',
      '-ss',
      trimStartSec.toFixed(3),
      '-i',
      rawWebmPath,
      '-t',
      targetDurationSec.toFixed(3),
      '-c:v',
      'libx264',
      '-g',
      '1',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      '-r',
      '60',
      '-an',
      outputPath
    ],
    VIDEO_DIR
  );

  const finalMeta = probeMedia(outputPath);
  const framesAt60fps = Math.round(finalMeta.durationSec * 60);

  console.log(
    `Captured ${clip.id}: raw=${rawMeta.durationSec.toFixed(2)}s, trimStart=${trimStartSec.toFixed(2)}s -> final=${finalMeta.durationSec.toFixed(3)}s (${framesAt60fps}f @ ${finalMeta.width}x${finalMeta.height})`
  );

  return {
    durationSec: Number(finalMeta.durationSec.toFixed(3)),
    file: outputFile,
    framesAt60fps,
    height: finalMeta.height,
    width: finalMeta.width
  };
};

const main = async (): Promise<void> => {
  mkdirSync(RAW_CAPTURES_DIR, { recursive: true });
  mkdirSync(CLIPS_DIR, { recursive: true });

  // Clean stale raw recordings before capturing fresh ones
  rmSync(RAW_CAPTURES_DIR, { force: true, recursive: true });
  mkdirSync(RAW_CAPTURES_DIR, { recursive: true });

  const stopServer = await ensureBuildAndStartServer();
  const browser = await chromium.launch({ headless: true });

  try {
    const metadata: Partial<Record<ClipId, ClipMetadata>> = {};
    for (const clip of CLIPS) {
      metadata[clip.id] = await recordAndTranscodeClip(browser, clip);
    }

    writeFileSync(METADATA_PATH, `${JSON.stringify(metadata, null, 2)}\n`, 'utf8');
    console.log(`\nWrote clip metadata to ${METADATA_PATH}`);
  } finally {
    await browser.close();
    stopServer?.();
  }
};

await main();
