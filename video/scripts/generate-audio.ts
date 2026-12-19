import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SAMPLE_RATE = 48_000;
const CHANNELS = 2;
const BITS_PER_SAMPLE = 16;

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const AUDIO_DIR = resolve(SCRIPT_DIR, '..', 'public', 'audio');

const TAU = Math.PI * 2;

const createSeededRandom = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

const fadeEnvelope = (t: number, duration: number, fadeIn: number, fadeOut: number): number => {
  const inGain = fadeIn > 0 ? smoothstep(0, fadeIn, t) : 1;
  const outGain = fadeOut > 0 ? smoothstep(0, fadeOut, duration - t) : 1;
  return inGain * outGain;
};

const encodeStereoWav = (left: Float32Array, right: Float32Array): Buffer => {
  const frameCount = left.length;
  const dataBytes = frameCount * CHANNELS * (BITS_PER_SAMPLE / 8);
  const buffer = Buffer.alloc(44 + dataBytes);

  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8, 'ascii');
  buffer.write('fmt ', 12, 'ascii');
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(CHANNELS, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * CHANNELS * (BITS_PER_SAMPLE / 8), 28);
  buffer.writeUInt16LE(CHANNELS * (BITS_PER_SAMPLE / 8), 32);
  buffer.writeUInt16LE(BITS_PER_SAMPLE, 34);
  buffer.write('data', 36, 'ascii');
  buffer.writeUInt32LE(dataBytes, 40);

  let offset = 44;
  for (let i = 0; i < frameCount; i += 1) {
    const l = Math.round(clamp(left[i], -0.98, 0.98) * 32_767);
    const r = Math.round(clamp(right[i], -0.98, 0.98) * 32_767);
    buffer.writeInt16LE(l, offset);
    buffer.writeInt16LE(r, offset + 2);
    offset += 4;
  }

  return buffer;
};

const writeStereoWav = (
  fileName: string,
  durationSec: number,
  render: (left: Float32Array, right: Float32Array, sampleCount: number) => void
): void => {
  const sampleCount = Math.round(durationSec * SAMPLE_RATE);
  const left = new Float32Array(sampleCount);
  const right = new Float32Array(sampleCount);
  render(left, right, sampleCount);

  const outputPath = resolve(AUDIO_DIR, fileName);
  const wavBuffer = encodeStereoWav(left, right);
  writeFileSync(outputPath, wavBuffer);
  console.log(
    `Generated ${fileName} (${durationSec.toFixed(2)}s, ${SAMPLE_RATE}Hz stereo, ${(wavBuffer.byteLength / 1024).toFixed(1)} KB)`
  );
};

/**
 * Warm ambient major-9th synth pad (Dmaj9: D3, A3, E4, F#4, C#5) with slow LFO shimmer.
 */
const generateAmbientPad = (
  fileName: string,
  durationSec: number,
  fadeInSec: number,
  fadeOutSec: number,
  resolveDrop = false
): void => {
  const voices: { freq: number; detuneHz: number; pan: number; amp: number }[] = [
    { freq: 146.83, detuneHz: 0.25, pan: -0.15, amp: 0.24 }, // D3
    { freq: 220.0, detuneHz: 0.4, pan: 0.2, amp: 0.18 }, // A3
    { freq: 329.63, detuneHz: 0.65, pan: -0.35, amp: 0.14 }, // E4 (9th)
    { freq: 369.99, detuneHz: 0.75, pan: 0.35, amp: 0.14 }, // F#4 (3rd)
    { freq: 554.37, detuneHz: 0.9, pan: -0.1, amp: 0.08 } // C#5 (maj7)
  ];

  writeStereoWav(fileName, durationSec, (left, right, sampleCount) => {
    for (let i = 0; i < sampleCount; i += 1) {
      const t = i / SAMPLE_RATE;
      const env = fadeEnvelope(t, durationSec, fadeInSec, fadeOutSec);
      const lfo = 0.85 + 0.15 * Math.sin(TAU * 0.38 * t);
      const brightness = resolveDrop ? 1 - 0.45 * smoothstep(0, durationSec, t) : 1;

      let lSum = 0;
      let rSum = 0;
      for (const voice of voices) {
        const lOsc =
          Math.sin(TAU * (voice.freq - voice.detuneHz) * t) +
          0.16 * brightness * Math.sin(TAU * (voice.freq * 2 - voice.detuneHz) * t);
        const rOsc =
          Math.sin(TAU * (voice.freq + voice.detuneHz) * t) +
          0.16 * brightness * Math.sin(TAU * (voice.freq * 2 + voice.detuneHz) * t);
        const panL = Math.cos(((voice.pan + 1) * Math.PI) / 4);
        const panR = Math.sin(((voice.pan + 1) * Math.PI) / 4);
        lSum += lOsc * voice.amp * panL;
        rSum += rOsc * voice.amp * panR;
      }

      const gain = 0.28 * env * lfo;
      left[i] = Math.tanh(lSum * gain);
      right[i] = Math.tanh(rSum * gain);
    }
  });
};

/**
 * Soft resonant bandpass-swept noise transition whoosh.
 */
const generateWhoosh = (): void => {
  const durationSec = 0.55;
  const randL = createSeededRandom(1337);
  const randR = createSeededRandom(4207);

  writeStereoWav('whoosh.wav', durationSec, (left, right, sampleCount) => {
    let bpL1 = 0;
    let bpL2 = 0;
    let bpR1 = 0;
    let bpR2 = 0;
    const q = 0.18;

    for (let i = 0; i < sampleCount; i += 1) {
      const t = i / SAMPLE_RATE;
      const progress = t / durationSec;
      const env = Math.sin(Math.PI * progress) ** 1.6;
      const centerHz = 260 + 1050 * Math.sin(Math.PI * progress) ** 1.2;
      const f = 2 * Math.sin((Math.PI * centerHz) / SAMPLE_RATE);

      const nL = randL() * 2 - 1;
      const nR = randR() * 2 - 1;

      bpL2 += f * bpL1;
      const hpL = nL - bpL2 - q * bpL1;
      bpL1 += f * hpL;

      bpR2 += f * bpR1;
      const hpR = nR - bpR2 - q * bpR1;
      bpR1 += f * hpR;

      const tailFade = fadeEnvelope(t, durationSec, 0.03, 0.08);
      const gain = 0.22 * env * tailFade;
      left[i] = Math.tanh(bpL1 * gain);
      right[i] = Math.tanh(bpR1 * gain);
    }
  });
};

/**
 * Gentle UI highlight pop (subtle upward pitch glide + crisp decay).
 */
const generatePop = (): void => {
  const durationSec = 0.16;

  writeStereoWav('pop.wav', durationSec, (left, right, sampleCount) => {
    let phaseL = 0;
    let phaseR = 0;

    for (let i = 0; i < sampleCount; i += 1) {
      const t = i / SAMPLE_RATE;
      const freq = 520 + 360 * (1 - Math.exp(-t * 48));
      phaseL += (TAU * (freq - 1.5)) / SAMPLE_RATE;
      phaseR += (TAU * (freq + 1.5)) / SAMPLE_RATE;

      const attack = smoothstep(0, 0.004, t);
      const decay = Math.exp(-t * 32);
      const env = attack * decay * fadeEnvelope(t, durationSec, 0.002, 0.03);

      const sparkle = 0.18 * Math.sin(phaseL * 2.0) * Math.exp(-t * 55);
      const gain = 0.34 * env;

      left[i] = (Math.sin(phaseL) * gain + sparkle * gain) * 0.95;
      right[i] = (Math.sin(phaseR) * gain + sparkle * gain) * 0.95;
    }
  });
};

/**
 * Crisp harmonic studio chime (D5 + A5 + E6 + F#6).
 */
const generateChime = (): void => {
  const durationSec = 1.15;
  const partials = [
    { freq: 587.33, amp: 0.42, decay: 3.4 }, // D5
    { freq: 880.0, amp: 0.28, decay: 4.1 }, // A5
    { freq: 1318.51, amp: 0.18, decay: 4.9 }, // E6
    { freq: 1479.98, amp: 0.12, decay: 5.8 } // F#6
  ];

  writeStereoWav('chime.wav', durationSec, (left, right, sampleCount) => {
    for (let i = 0; i < sampleCount; i += 1) {
      const t = i / SAMPLE_RATE;
      const attack = smoothstep(0, 0.008, t);
      const tail = fadeEnvelope(t, durationSec, 0.004, 0.25);

      let lSum = 0;
      let rSum = 0;
      for (let p = 0; p < partials.length; p += 1) {
        const part = partials[p];
        const env = Math.exp(-t * part.decay);
        const detune = 0.8 + p * 0.35;
        lSum += Math.sin(TAU * (part.freq - detune) * t) * part.amp * env;
        rSum += Math.sin(TAU * (part.freq + detune) * t) * part.amp * env;
      }

      const master = 0.26 * attack * tail;
      left[i] = Math.tanh(lSum * master);
      right[i] = Math.tanh(rSum * master);
    }
  });
};

const main = (): void => {
  mkdirSync(AUDIO_DIR, { recursive: true });
  generateAmbientPad('intro-bed.wav', 4.6, 0.55, 0.9, false);
  generateWhoosh();
  generatePop();
  generateChime();
  generateAmbientPad('outro-bed.wav', 4.2, 0.45, 1.35, true);
  console.log(`All audio stems written to ${AUDIO_DIR}`);
};

main();
