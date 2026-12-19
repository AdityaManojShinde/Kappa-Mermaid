import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const VIDEO_ROOT = resolve(SCRIPT_DIR, '..');
const INPUT_MP4 = resolve(VIDEO_ROOT, 'out', 'kappa-explainer.mp4');
const OUTPUT_WEBP = resolve(VIDEO_ROOT, 'out', 'kappa-teaser.webp');

function main(): void {
  if (!existsSync(INPUT_MP4)) {
    console.error(`Missing rendered video: ${INPUT_MP4}`);
    console.error('Run "bun run render" first to generate out/kappa-explainer.mp4.');
    process.exit(1);
  }

  mkdirSync(dirname(OUTPUT_WEBP), { recursive: true });

  const args = [
    '-y',
    '-i',
    INPUT_MP4,
    '-vf',
    'fps=15,scale=960:-1:flags=lanczos',
    '-c:v',
    'libwebp_anim',
    '-lossless',
    '0',
    '-quality',
    '74',
    '-compression_level',
    '6',
    '-preset',
    'picture',
    '-loop',
    '0',
    '-an',
    '-f',
    'webp',
    OUTPUT_WEBP,
  ];

  console.log(`Generating 960px 15fps animated WebP preview -> ${OUTPUT_WEBP}`);
  const result = spawnSync('ffmpeg', args, { stdio: 'inherit' });

  if (result.error) {
    console.error(`Failed to launch ffmpeg: ${result.error.message}`);
    process.exit(1);
  }

  if (result.status !== 0) {
    console.error(`ffmpeg exited with status ${result.status ?? 'unknown'}`);
    process.exit(result.status ?? 1);
  }

  const sizeBytes = statSync(OUTPUT_WEBP).size;
  const sizeMb = (sizeBytes / (1024 * 1024)).toFixed(2);
  console.log(`Created ${OUTPUT_WEBP} (${sizeMb} MB)`);
}

main();
