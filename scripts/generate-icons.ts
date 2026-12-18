/**
 * Pure TypeScript + node:zlib rasterizer generating Kappa's Graph-Node PNG and ICO assets
 * with zero external image tooling.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const PNG_SIGNATURE = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb8_8320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (bytes: Uint8Array): number => {
  let crc = 0xffff_ffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffff_ffff) >>> 0;
};

const makeChunk = (type: string, data: Uint8Array): Uint8Array => {
  const typeBytes = Buffer.from(type, 'ascii');
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length, false);
  chunk.set(typeBytes, 4);
  chunk.set(data, 8);
  const crcInput = chunk.subarray(4, 8 + data.length);
  view.setUint32(8 + data.length, crc32(crcInput), false);
  return chunk;
};

export const encodePng = (width: number, height: number, rgba: Uint8Array): Uint8Array => {
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // deflate compression
  ihdr[11] = 0; // adaptive filter
  ihdr[12] = 0; // no interlace

  const stride = width * 4;
  const raw = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOut = y * (stride + 1);
    const rowIn = y * stride;
    raw[rowOut] = 1; // Sub filter for compact lossless compression
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? rgba[rowIn + x - 4] : 0;
      raw[rowOut + 1 + x] = (rgba[rowIn + x] - left) & 0xff;
    }
  }

  const compressed = deflateSync(raw, { level: 9 });
  const chunks = [
    PNG_SIGNATURE,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', new Uint8Array(0))
  ];
  const totalLength = chunks.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of chunks) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};

export const encodeIco = (entries: { size: number; png: Uint8Array }[]): Uint8Array => {
  const headerSize = 6 + entries.length * 16;
  const totalSize = headerSize + entries.reduce((sum, item) => sum + item.png.length, 0);
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // icon type
  view.setUint16(4, entries.length, true);

  let dataOffset = headerSize;
  for (const [index, entry] of entries.entries()) {
    const dirOffset = 6 + index * 16;
    const dim = entry.size >= 256 ? 0 : entry.size;
    out[dirOffset] = dim;
    out[dirOffset + 1] = dim;
    out[dirOffset + 2] = 0; // palette colors
    out[dirOffset + 3] = 0; // reserved
    view.setUint16(dirOffset + 4, 1, true); // color planes
    view.setUint16(dirOffset + 6, 32, true); // bits per pixel
    view.setUint32(dirOffset + 8, entry.png.length, true);
    view.setUint32(dirOffset + 12, dataOffset, true);
    out.set(entry.png, dataOffset);
    dataOffset += entry.png.length;
  }
  return out;
};

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

const coverage = (sd: number, aa: number): number => 1 - smoothstep(-aa, aa, sd);

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const mixColor = (a: Rgba, b: Rgba, t: number): Rgba => ({
  r: lerp(a.r, b.r, t),
  g: lerp(a.g, b.g, t),
  b: lerp(a.b, b.b, t),
  a: lerp(a.a, b.a, t)
});

const over = (dst: Rgba, src: Rgba, alphaScale = 1): Rgba => {
  const sa = clamp01(src.a * alphaScale);
  if (sa <= 0) {
    return dst;
  }
  const outA = sa + dst.a * (1 - sa);
  if (outA <= 0) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  return {
    r: (src.r * sa + dst.r * dst.a * (1 - sa)) / outA,
    g: (src.g * sa + dst.g * dst.a * (1 - sa)) / outA,
    b: (src.b * sa + dst.b * dst.a * (1 - sa)) / outA,
    a: outA
  };
};

const hex = (value: number, a = 1): Rgba => ({
  r: (value >>> 16) & 0xff,
  g: (value >>> 8) & 0xff,
  b: value & 0xff,
  a
});

const sdRoundedBox = (px: number, py: number, halfW: number, halfH: number, r: number): number => {
  const qx = Math.abs(px) - halfW + r;
  const qy = Math.abs(py) - halfH + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};

const sdCircle = (px: number, py: number, cx: number, cy: number, r: number): number =>
  Math.hypot(px - cx, py - cy) - r;

const sdSegment = (
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  radius: number
): number => {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const denom = bax * bax + bay * bay;
  const h = denom === 0 ? 0 : clamp01((pax * bax + pay * bay) / denom);
  return Math.hypot(pax - bax * h, pay - bay * h) - radius;
};

const sdTriangle = (
  px: number,
  py: number,
  p0x: number,
  p0y: number,
  p1x: number,
  p1y: number,
  p2x: number,
  p2y: number
): number => {
  const e0x = p1x - p0x;
  const e0y = p1y - p0y;
  const e1x = p2x - p1x;
  const e1y = p2y - p1y;
  const e2x = p0x - p2x;
  const e2y = p0y - p2y;

  const v0x = px - p0x;
  const v0y = py - p0y;
  const v1x = px - p1x;
  const v1y = py - p1y;
  const v2x = px - p2x;
  const v2y = py - p2y;

  const t0 = clamp01((v0x * e0x + v0y * e0y) / (e0x * e0x + e0y * e0y));
  const pq0x = v0x - e0x * t0;
  const pq0y = v0y - e0y * t0;

  const t1 = clamp01((v1x * e1x + v1y * e1y) / (e1x * e1x + e1y * e1y));
  const pq1x = v1x - e1x * t1;
  const pq1y = v1y - e1y * t1;

  const t2 = clamp01((v2x * e2x + v2y * e2y) / (e2x * e2x + e2y * e2y));
  const pq2x = v2x - e2x * t2;
  const pq2y = v2y - e2y * t2;

  const s = Math.sign(e0x * e2y - e0y * e2x);
  const d0 = pq0x * pq0x + pq0y * pq0y;
  const d1 = pq1x * pq1x + pq1y * pq1y;
  const d2 = pq2x * pq2x + pq2y * pq2y;

  const s0 = s * (v0x * e0y - v0y * e0x);
  const s1 = s * (v1x * e1y - v1y * e1x);
  const s2 = s * (v2x * e2y - v2y * e2x);

  const minD = Math.min(d0, d1, d2);
  const minS = Math.min(s0, s1, s2);
  return -Math.sqrt(minD) * Math.sign(minS);
};

const COL_FOREST = hex(0x064e3b);
const COL_DEEP_EMERALD = hex(0x047857);
const COL_EMERALD = hex(0x10b981);
const COL_EMERALD_600 = hex(0x059669);
const COL_GLOW = hex(0x6ee7b7, 0.24);
const COL_MINT = hex(0xa7f3d0);
const COL_MINT_SOFT = hex(0xa7f3d0, 0.24);
const COL_MINT_HALO = hex(0xa7f3d0, 0.18);
const COL_MINT_DOT = hex(0xa7f3d0, 0.28);
const COL_WHITE = hex(0xffffff);
const COL_ICE_WHITE = hex(0xecfdf5);

const sampleKappaPixel = (u: number, v: number, aa: number): Rgba => {
  // Coordinates normalized to the 512x512 Graph-Node Kappa vector spec
  const x = u * 512;
  const y = v * 512;

  const tileSd = sdRoundedBox(x - 256, y - 256, 256, 256, 112);
  const tileAlpha = coverage(tileSd, aa);
  if (tileAlpha <= 0) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }

  const gradT = clamp01((u + v) * 0.5);
  const baseTile =
    gradT < 0.48
      ? mixColor(COL_FOREST, COL_DEEP_EMERALD, gradT / 0.48)
      : mixColor(COL_DEEP_EMERALD, COL_EMERALD, (gradT - 0.48) / 0.52);

  let color: Rgba = { ...baseTile, a: 1 };

  // Top-left radial glow
  const glowDist = clamp01(Math.hypot(x - 136, y - 120) / 360);
  color = over(color, COL_GLOW, 1 - glowDist);

  // Subtle inner rim highlight
  const borderSd = Math.abs(sdRoundedBox(x - 256, y - 256, 248, 248, 104)) - 2;
  color = over(color, COL_MINT_SOFT, coverage(borderSd, aa));

  // Corner studio grid dots
  const corners = [
    [88, 88],
    [424, 88],
    [88, 424],
    [424, 424]
  ] as const;
  for (const [cx, cy] of corners) {
    color = over(color, COL_MINT_DOT, coverage(sdCircle(x, y, cx, cy, 5), aa));
  }

  // Soft node halos
  color = over(color, COL_MINT_HALO, coverage(sdCircle(x, y, 154, 256, 52), aa));
  color = over(color, COL_MINT_HALO, coverage(sdCircle(x, y, 354, 132, 46), aa));
  color = over(color, COL_MINT_HALO, coverage(sdCircle(x, y, 358, 380, 46), aa));

  // Edges (stem + upper arm + lower arm)
  color = over(color, COL_ICE_WHITE, coverage(sdSegment(x, y, 154, 132, 154, 380, 15), aa));
  color = over(color, COL_ICE_WHITE, coverage(sdSegment(x, y, 154, 256, 354, 132, 14), aa));
  color = over(color, COL_MINT, coverage(sdSegment(x, y, 154, 256, 358, 380, 14), aa));

  // Directional arrowheads
  color = over(color, COL_ICE_WHITE, coverage(sdTriangle(x, y, 315, 156, 266, 154, 294, 199), aa));
  color = over(color, COL_MINT, coverage(sdTriangle(x, y, 319, 356, 297, 312, 270, 358), aa));

  // Stem top & bottom nodes (mint core + white ring)
  for (const cy of [132, 380]) {
    color = over(color, COL_WHITE, coverage(sdCircle(x, y, 154, cy, 35), aa));
    color = over(color, COL_MINT, coverage(sdCircle(x, y, 154, cy, 25), aa));
  }

  // Center junction hub node
  color = over(color, COL_WHITE, coverage(sdCircle(x, y, 154, 256, 38), aa));
  color = over(color, COL_DEEP_EMERALD, coverage(sdCircle(x, y, 154, 256, 15), aa));

  // Upper-right terminal node
  color = over(color, COL_WHITE, coverage(sdCircle(x, y, 354, 132, 34), aa));
  color = over(color, COL_EMERALD_600, coverage(sdCircle(x, y, 354, 132, 14), aa));

  // Lower-right terminal node
  color = over(color, COL_WHITE, coverage(sdCircle(x, y, 358, 380, 39), aa));
  color = over(color, COL_MINT, coverage(sdCircle(x, y, 358, 380, 29), aa));
  color = over(color, COL_FOREST, coverage(sdCircle(x, y, 358, 380, 11), aa));

  return {
    r: color.r,
    g: color.g,
    b: color.b,
    a: color.a * tileAlpha
  };
};

export const renderKappaIconRgba = (size: number): Uint8Array => {
  const rgba = new Uint8Array(size * size * 4);
  const subSamples = size <= 64 ? 4 : 2;
  const invSamples = 1 / (subSamples * subSamples);
  const aa = Math.max(0.9, 512 / size);

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < subSamples; sy++) {
        const v = (py + (sy + 0.5) / subSamples) / size;
        for (let sx = 0; sx < subSamples; sx++) {
          const u = (px + (sx + 0.5) / subSamples) / size;
          const sample = sampleKappaPixel(u, v, aa);
          r += sample.r * sample.a;
          g += sample.g * sample.a;
          b += sample.b * sample.a;
          a += sample.a;
        }
      }
      const avgA = a * invSamples;
      const idx = (py * size + px) * 4;
      if (avgA > 0) {
        rgba[idx] = Math.round(clamp01((r * invSamples) / avgA / 255) * 255);
        rgba[idx + 1] = Math.round(clamp01((g * invSamples) / avgA / 255) * 255);
        rgba[idx + 2] = Math.round(clamp01((b * invSamples) / avgA / 255) * 255);
        rgba[idx + 3] = Math.round(clamp01(avgA) * 255);
      }
    }
  }
  return rgba;
};

const main = () => {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const staticDir = resolve(scriptDir, '..', 'static');
  mkdirSync(staticDir, { recursive: true });

  const png32 = encodePng(32, 32, renderKappaIconRgba(32));
  const png180 = encodePng(180, 180, renderKappaIconRgba(180));
  const png192 = encodePng(192, 192, renderKappaIconRgba(192));
  const png512 = encodePng(512, 512, renderKappaIconRgba(512));
  const ico32 = encodeIco([{ png: png32, size: 32 }]);

  const outputs: [string, Uint8Array][] = [
    [resolve(staticDir, 'favicon.ico'), ico32],
    [resolve(staticDir, 'favicon.png'), png180],
    [resolve(staticDir, 'pwa-192.png'), png192],
    [resolve(staticDir, 'pwa-512.png'), png512]
  ];

  for (const [filePath, bytes] of outputs) {
    writeFileSync(filePath, bytes);
    console.log(`Generated ${filePath} (${bytes.length} bytes)`);
  }
};

if (import.meta.main) {
  main();
}
