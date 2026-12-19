import rawClipMetadata from './clipMetadata.generated.json';

export type ClipId =
  | '01-live-coding-themes'
  | '02-v13-engine-ascii'
  | '03-workspace-disk'
  | '04-docs-tuner'
  | '05-offline-exports';

export interface ClipMetadata {
  file: string;
  durationSec: number;
  framesAt60fps: number;
  width: number;
  height: number;
}

export interface ZoomFocusCue {
  /** Normalized position within the beat [0..1]. */
  atRatio: number;
  /** Camera scale >= 1.0. */
  scale: number;
  /** Transform origin X percentage [0..100]. */
  originX: number;
  /** Transform origin Y percentage [0..100]. */
  originY: number;
}

export type TransitionKind = 'fade' | 'slide' | 'wipe';

export interface ShowcaseBeatConfig {
  clipId: ClipId;
  badge: string;
  title: string;
  subtitle: string;
  calloutChips: readonly string[];
  transitionFromPrev: TransitionKind;
  highlightCueRatio: number;
  highlightSound: 'pop' | 'chime';
  zoomCues: readonly ZoomFocusCue[];
}

export interface ShowcaseBeat extends ShowcaseBeatConfig {
  chapterIndex: number;
  totalChapters: number;
  clip: ClipMetadata;
  durationInFrames: number;
  startFrame: number;
}

export const VIDEO_WIDTH = 1920;
export const VIDEO_HEIGHT = 1080;
export const VIDEO_FPS = 60;

export const TRANSITION_DURATION_FRAMES = 20;
export const INTRO_DURATION_FRAMES = 270;
export const OUTRO_DURATION_FRAMES = 240;

/** Emerald Technical Studio palette synchronized with src/app.css (.dark) & kappa.svg. */
export const STUDIO_TOKENS = {
  bg: '#0b1410',
  surface: '#101d17',
  surfaceElevated: '#152820',
  border: '#1f3b2e',
  borderBright: '#2c5241',
  emeraldDeep: '#064e3b',
  emeraldDark: '#047857',
  emerald: '#059669',
  emeraldBright: '#10b981',
  emeraldGlow: '#34d399',
  mintSoft: '#6ee7b7',
  mint: '#a7f3d0',
  text: '#ecfdf5',
  textMuted: '#8bb8a2',
  textSubtle: '#5c8773',
  glassBg: 'rgba(11, 20, 16, 0.86)',
  badgeBg: 'rgba(16, 29, 23, 0.94)',
} as const;

export const FONTS = {
  sans: "'Recursive Variable', 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif",
  mono: "'Cascadia Code', 'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Consolas, monospace",
} as const;

export const SPRINGS = {
  snappy: { damping: 16, stiffness: 180, mass: 0.8 },
  smooth: { damping: 20, stiffness: 110, mass: 1 },
  gentle: { damping: 24, stiffness: 80, mass: 1.2 },
  bounce: { damping: 12, stiffness: 200, mass: 0.7 },
} as const;

export const BRAND_INTRO_COPY = {
  eyebrow: 'OFFLINE MERMAID V13 STUDIO',
  title: 'Kappa',
  subtitle: 'Diagrams. Zero Network. Zero Limits.',
  pillars: [
    'Mermaid v13.0.0',
    'ELK & Hand-Drawn',
    'IndexedDB Workspace',
    '100% Air-Gapped PWA',
  ],
} as const;

export const FEATURE_OUTRO_COPY = {
  title: 'Kappa — Open-Source MIT · Build & Run Offline',
  brandTitle: 'Kappa',
  brandSubtitle: 'Offline Mermaid Studio',
  pills: ['Mermaid v13.0.0', '100% Air-Gapped PWA', 'MIT Open Source'] as const,
  command: 'bun run build && bun run serve',
  urlHint: 'http://localhost:4173',
} as const;

export const FALLBACK_CLIP_METADATA: Record<ClipId, ClipMetadata> = {
  '01-live-coding-themes': {
    file: 'clips/01-live-coding-themes.mp4',
    durationSec: 6.5,
    framesAt60fps: 390,
    width: 1920,
    height: 1080,
  },
  '02-v13-engine-ascii': {
    file: 'clips/02-v13-engine-ascii.mp4',
    durationSec: 6.5,
    framesAt60fps: 390,
    width: 1920,
    height: 1080,
  },
  '03-workspace-disk': {
    file: 'clips/03-workspace-disk.mp4',
    durationSec: 6.0,
    framesAt60fps: 360,
    width: 1920,
    height: 1080,
  },
  '04-docs-tuner': {
    file: 'clips/04-docs-tuner.mp4',
    durationSec: 5.5,
    framesAt60fps: 330,
    width: 1920,
    height: 1080,
  },
  '05-offline-exports': {
    file: 'clips/05-offline-exports.mp4',
    durationSec: 5.0,
    framesAt60fps: 300,
    width: 1920,
    height: 1080,
  },
};

function resolveClipMetadata(id: ClipId): ClipMetadata {
  const fallback = FALLBACK_CLIP_METADATA[id];
  const candidate = (rawClipMetadata as Partial<Record<ClipId, Partial<ClipMetadata>>> | undefined)?.[
    id
  ];
  if (!candidate) {
    return fallback;
  }

  const framesAt60fps =
    typeof candidate.framesAt60fps === 'number' &&
    Number.isFinite(candidate.framesAt60fps) &&
    candidate.framesAt60fps > 0
      ? Math.round(candidate.framesAt60fps)
      : fallback.framesAt60fps;

  const durationSec =
    typeof candidate.durationSec === 'number' &&
    Number.isFinite(candidate.durationSec) &&
    candidate.durationSec > 0
      ? candidate.durationSec
      : framesAt60fps / VIDEO_FPS;

  return {
    file: typeof candidate.file === 'string' && candidate.file.length > 0 ? candidate.file : fallback.file,
    durationSec,
    framesAt60fps,
    width: typeof candidate.width === 'number' && candidate.width > 0 ? candidate.width : fallback.width,
    height:
      typeof candidate.height === 'number' && candidate.height > 0 ? candidate.height : fallback.height,
  };
}

const SHOWCASE_BEAT_CONFIGS: readonly ShowcaseBeatConfig[] = [
  {
    clipId: '01-live-coding-themes',
    badge: '01 · LIVE STUDIO',
    title: 'Real-Time Mermaid v13 · Light & Dark Emerald',
    subtitle: 'Harmonized Monaco editor with instant SVG preview & synced kappa / kappa-dark themes',
    calloutChips: ['Monaco Editor', 'kappa / kappa-dark'],
    transitionFromPrev: 'fade',
    highlightCueRatio: 0.35,
    highlightSound: 'pop',
    zoomCues: [
      { atRatio: 0, scale: 1.0, originX: 50, originY: 50 },
      { atRatio: 0.24, scale: 1.08, originX: 8, originY: 14 },
      { atRatio: 0.62, scale: 1.06, originX: 50, originY: 38 },
      { atRatio: 1, scale: 1.02, originX: 50, originY: 50 },
    ],
  },
  {
    clipId: '02-v13-engine-ascii',
    badge: '02 · V13 ENGINE & TEXT',
    title: 'ELK Layouts · Hand-Drawn · Native Unicode/ASCII',
    subtitle: 'Switch ELK & Tidy-Tree layouts, sketchy look, or box-drawing terminal output',
    calloutChips: ['ELK Layout', 'Hand-Drawn', 'Unicode / ASCII'],
    transitionFromPrev: 'slide',
    highlightCueRatio: 0.32,
    highlightSound: 'pop',
    zoomCues: [
      { atRatio: 0, scale: 1.02, originX: 46, originY: 18 },
      { atRatio: 0.28, scale: 1.12, originX: 42, originY: 4 },
      { atRatio: 0.65, scale: 1.07, originX: 44, originY: 22 },
      { atRatio: 1, scale: 1.03, originX: 48, originY: 32 },
    ],
  },
  {
    clipId: '03-workspace-disk',
    badge: '03 · LOCAL WORKSPACE',
    title: 'Unlimited IndexedDB Workspace & Disk Sync',
    subtitle: 'Folders, full-text search, .kappa.json backups & direct File System Access sync',
    calloutChips: ['IndexedDB', 'Disk Sync', '.kappa.json'],
    transitionFromPrev: 'wipe',
    highlightCueRatio: 0.3,
    highlightSound: 'pop',
    zoomCues: [
      { atRatio: 0, scale: 1.0, originX: 25, originY: 40 },
      { atRatio: 0.28, scale: 1.2, originX: 2, originY: 20 },
      { atRatio: 0.72, scale: 1.18, originX: 2, originY: 44 },
      { atRatio: 1, scale: 1.04, originX: 30, originY: 44 },
    ],
  },
  {
    clipId: '04-docs-tuner',
    badge: '04 · DOCS & THEME TUNER',
    title: '39 Offline Docs · Live --mermaid-* Tuner',
    subtitle: 'Zero-network syntax reference & real-time 29-token CSS custom property tuner',
    calloutChips: ['39 Docs Entries', '29 --mermaid-* Tokens'],
    transitionFromPrev: 'slide',
    highlightCueRatio: 0.4,
    highlightSound: 'chime',
    zoomCues: [
      { atRatio: 0, scale: 1.02, originX: 50, originY: 50 },
      { atRatio: 0.3, scale: 1.13, originX: 50, originY: 44 },
      { atRatio: 0.68, scale: 1.16, originX: 50, originY: 46 },
      { atRatio: 1, scale: 1.04, originX: 54, originY: 46 },
    ],
  },
  {
    clipId: '05-offline-exports',
    badge: '05 · AIR-GAPPED EXPORTS',
    title: '100% Air-Gapped PWA · HTML / PNG / SVG / PDF',
    subtitle: 'Verified Service Worker offline mode with complete local diagram export suite',
    calloutChips: ['Offline Verified', 'HTML / PNG / SVG / PDF'],
    transitionFromPrev: 'fade',
    highlightCueRatio: 0.38,
    highlightSound: 'chime',
    zoomCues: [
      { atRatio: 0, scale: 1.04, originX: 80, originY: 80 },
      { atRatio: 0.2, scale: 1.2, originX: 98, originY: 96 },
      { atRatio: 0.44, scale: 1.13, originX: 50, originY: 50 },
      { atRatio: 0.78, scale: 1.18, originX: 2, originY: 94 },
      { atRatio: 1, scale: 1.04, originX: 40, originY: 64 },
    ],
  },
];

function buildShowcaseBeats(): readonly ShowcaseBeat[] {
  let cursor = INTRO_DURATION_FRAMES - TRANSITION_DURATION_FRAMES;
  const totalChapters = SHOWCASE_BEAT_CONFIGS.length;

  return SHOWCASE_BEAT_CONFIGS.map((config, idx) => {
    const clip = resolveClipMetadata(config.clipId);
    const durationInFrames = clip.framesAt60fps;
    const startFrame = cursor;
    cursor = startFrame + durationInFrames - TRANSITION_DURATION_FRAMES;

    return {
      ...config,
      chapterIndex: idx + 1,
      totalChapters,
      clip,
      durationInFrames,
      startFrame,
    };
  });
}

export const SHOWCASE_BEATS: readonly ShowcaseBeat[] = buildShowcaseBeats();

export const OUTRO_START_FRAME = (() => {
  const last = SHOWCASE_BEATS[SHOWCASE_BEATS.length - 1];
  return last ? last.startFrame + last.durationInFrames - TRANSITION_DURATION_FRAMES : 0;
})();

export const OUTRO_TRANSITION: TransitionKind = 'fade';

export const TRANSITION_START_FRAMES: readonly number[] = [
  ...SHOWCASE_BEATS.map((beat) => beat.startFrame),
  OUTRO_START_FRAME,
];

export const TOTAL_DURATION_FRAMES = OUTRO_START_FRAME + OUTRO_DURATION_FRAMES;
