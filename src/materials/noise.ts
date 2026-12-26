import { createRng } from '../rng';

/** A separate seed for each named use of a seed, so that changing one material never changes another. */
export function deriveSeed(seed: number, label: string): number {
  let hash = (seed ^ 0x811c9dc5) >>> 0;
  for (let i = 0; i < label.length; i++) hash = Math.imul(hash ^ label.charCodeAt(i), 0x01000193) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  return (hash ^ (hash >>> 13)) >>> 0;
}

/** A number in [0, 1) that depends only on the whole numbers given. */
export function hash01(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function smoothstep(from: number, to: number, x: number): number {
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** `x` wrapped into [0, size). */
export const wrap = (x: number, size: number): number => ((x % size) + size) % size;

export interface NoiseOptions {
  /** How many bumps fit across and up the picture. Whole numbers, so the noise repeats exactly at the edges. */
  cells: readonly [number, number];
  /** Each octave doubles the cells and halves the strength. */
  octaves?: number;
}

/**
 * Smooth random values, one per pixel, that continue across opposite edges.
 * They lie in [0, 1] and average about 0.5.
 */
export function noiseField(width: number, height: number, seed: number, { cells, octaves = 4 }: NoiseOptions): Float32Array {
  const field = new Float32Array(width * height);
  const rng = createRng(seed);
  let strength = 1;
  let total = 0;
  for (let octave = 0; octave < octaves; octave++, strength /= 2) {
    const across = cells[0] << octave;
    const up = cells[1] << octave;
    // Finer than the pixels would only be speckle.
    if (octave > 0 && (across > width / 2 || up > height / 2)) break;
    total += strength;
    const lattice = Float32Array.from({ length: across * up }, () => rng() * strength);
    const row = new Float32Array(across + 1);
    for (let y = 0; y < height; y++) {
      const fy = (y / height) * up;
      const y0 = Math.floor(fy);
      const y1 = (y0 + 1) % up;
      const ty = smoothstep(0, 1, fy - y0);
      for (let i = 0; i <= across; i++) {
        const c = i % across;
        row[i] = lerp(lattice[y0 * across + c], lattice[y1 * across + c], ty);
      }
      for (let x = 0; x < width; x++) {
        const fx = (x / width) * across;
        const x0 = Math.floor(fx);
        const t = fx - x0;
        field[y * width + x] += row[x0] + (row[x0 + 1] - row[x0]) * t * t * (3 - 2 * t);
      }
    }
  }
  for (let i = 0; i < field.length; i++) field[i] /= total;
  return field;
}
