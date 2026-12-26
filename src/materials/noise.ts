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
 * They lie in [0, 1] and average about 0.5. (Gradient noise: each lattice corner has a random slope.)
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
    const slopeX = new Float32Array(across * up);
    const slopeY = new Float32Array(across * up);
    for (let i = 0; i < slopeX.length; i++) {
      const angle = rng() * 2 * Math.PI;
      slopeX[i] = Math.cos(angle) * strength;
      slopeY[i] = Math.sin(angle) * strength;
    }
    // Where each pixel of a row is in the lattice, which is the same for all rows.
    const column = new Int32Array(width);
    const right = new Float64Array(width);
    const blends = new Float64Array(width);
    for (let x = 0; x < width; x++) {
      const fx = ((x + 0.5) / width) * across;
      column[x] = Math.floor(fx);
      right[x] = fx - column[x];
      blends[x] = fade(right[x]);
    }
    // Along one row of pixels, each lattice column's value and its slope to the right.
    const value = new Float32Array(across + 1);
    const slope = new Float32Array(across + 1);
    for (let y = 0; y < height; y++) {
      const fy = ((y + 0.5) / height) * up;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      const blend = fade(ty);
      const below = y0 * across;
      const above = ((y0 + 1) % up) * across;
      for (let i = 0; i <= across; i++) {
        const c = i % across;
        value[i] = lerp(slopeY[below + c] * ty, slopeY[above + c] * (ty - 1), blend);
        slope[i] = lerp(slopeX[below + c], slopeX[above + c], blend);
      }
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const x0 = column[x];
        const tx = right[x];
        const from = value[x0] + slope[x0] * tx;
        const to = value[x0 + 1] + slope[x0 + 1] * (tx - 1);
        field[row + x] += from + (to - from) * blends[x];
      }
    }
  }
  for (let i = 0; i < field.length; i++) field[i] = clamp01(0.5 + field[i] / total);
  return field;
}

/** A blend from 0 to 1 that starts and ends level and without a bend. */
const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
