// The slow parts of painting a surface in their plainest form, to compare the fast ones with: they must give the very same
// numbers, or every texture would change. As they were before 2026-12-26's work on loading speed.
import type { BrushworkLook, PaintSource } from '../../src/materials/brushwork';
import { clamp01, deriveSeed, hash01, lerp, smoothstep, wrap, type NoiseOptions } from '../../src/materials/noise';
import type { Surface } from '../../src/materials/surface';
import { createRng } from '../../src/rng';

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
      for (let x = 0; x < width; x++) {
        const fx = ((x + 0.5) / width) * across;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const left = value[x0] + slope[x0] * tx;
        const right = value[x0 + 1] + slope[x0 + 1] * (tx - 1);
        field[y * width + x] += left + (right - left) * fade(tx);
      }
    }
  }
  for (let i = 0; i < field.length; i++) field[i] = clamp01(0.5 + field[i] / total);
  return field;
}

/** A blend from 0 to 1 that starts and ends level and without a bend. */
const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

export function brushwork(surface: Surface, seed: number, { stroke, strength, broken, upright = false }: BrushworkLook, regions?: Int32Array, onPainted?: (paint: PaintSource) => void): Surface {
  const { width, height, tiles } = surface;
  const across = Math.max(3, Math.round(width / stroke));
  const up = Math.max(3, Math.round(height / stroke));
  const [cellX, cellY] = [width / across, height / up];
  const count = across * up;
  const middleX = Float32Array.from({ length: count }, (_, k) => ((k % across) + hash01(k, seed)) * cellX);
  const middleY = Float32Array.from({ length: count }, (_, k) => (Math.floor(k / across) + hash01(k, seed + 1)) * cellY);
  // The strokes turn slowly, so one direction for each block of 4 by 4 pixels is enough.
  const coarse = Math.ceil(width / 4);
  const flow = noiseField(coarse, Math.ceil(height / 4), deriveSeed(seed, 'flow'), { cells: [3, 3], octaves: 2 });
  const cos = flow.map((n) => upright ? 0 : Math.cos(n * Math.PI * 3));
  const sin = flow.map((n) => upright ? 1 : Math.sin(n * Math.PI * 3));
  const nearest = new Int32Array(width * height);
  // Where two strokes meet they blend over a pixel or two, so that their edges are soft.
  const second = new Int32Array(width * height);
  const share = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / cellY);
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const column = Math.floor(x / cellX);
      const block = (y >> 2) * coarse + (x >> 2);
      const [turnX, turnY] = [cos[block], sin[block]];
      let best = Infinity;
      let next = Infinity;
      for (let r = row - 1; r <= row + 1; r++) {
        if (!tiles && (r < 0 || r >= up)) continue;
        const wrappedRow = r < 0 ? r + up : r >= up ? r - up : r;
        for (let c = column - 1; c <= column + 1; c++) {
          if (!tiles && (c < 0 || c >= across)) continue;
          const wrappedColumn = c < 0 ? c + across : c >= across ? c - across : c;
          const k = wrappedRow * across + wrappedColumn;
          const dx = x - middleX[k] - (c - wrappedColumn) * cellX;
          const dy = y - middleY[k] - (r - wrappedRow) * cellY;
          const along = (dx * turnX + dy * turnY) * 0.5;
          const aside = dy * turnX - dx * turnY;
          const distance = along * along + aside * aside;
          if (distance < best) {
            next = best;
            second[i] = nearest[i];
            best = distance;
            nearest[i] = k;
          } else if (distance < next) {
            next = distance;
            second[i] = k;
          }
        }
      }
      share[i] = 0.5 * (1 - smoothstep(0, 2.5, Math.sqrt(next) - Math.sqrt(best)));
    }
  }
  const under = Int32Array.from({ length: count }, (_, k) =>
    wrap(Math.floor(middleY[k]), height) * width + wrap(Math.floor(middleX[k]), width));
  for (const pixels of surface.glow ? [surface.colour, surface.glow] : [surface.colour]) {
    const before = pixels.slice();
    const paint = new Float32Array(count * 3);
    for (let k = 0; k < count; k++) {
      const from = under[k] * 4;
      const light = 1 + (hash01(k, seed + 2) - 0.5) * 0.3 * broken;
      const warmth = (hash01(k, seed + 3) - 0.5) * 0.1 * broken;
      for (let c = 0; c < 3; c++) paint[k * 3 + c] = before[from + c] * (light + warmth * (1 - c));
    }
    for (let i = 0; i < nearest.length; i++) {
      const a = nearest[i] * 3;
      let b = second[i] * 3;
      if (regions) {
        if (regions[under[nearest[i]]] !== regions[i]) continue;
        if (regions[under[second[i]]] !== regions[i]) b = a;
      }
      for (let c = 0; c < 3; c++) {
        const painted = paint[a + c] + (paint[b + c] - paint[a + c]) * share[i];
        pixels[i * 4 + c] = before[i * 4 + c] + (painted - before[i * 4 + c]) * strength;
      }
    }
  }
  onPainted?.({ first: (i) => under[nearest[i]], second: (i) => under[second[i]], share });
  return surface;
}

export function normalMap({ width, height, relief, tiles }: Surface): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4);
  const beside = (i: number, size: number) => (tiles ? wrap(i, size) : Math.min(Math.max(i, 0), size - 1));
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const below = beside(y - 1, height) * width;
    const above = beside(y + 1, height) * width;
    for (let x = 0; x < width; x++) {
      const dx = (relief[row + beside(x + 1, width)] - relief[row + beside(x - 1, width)]) / 2;
      const dy = (relief[above + x] - relief[below + x]) / 2;
      const scale = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (row + x) * 4;
      pixels[i] = 127.5 - dx * scale;
      pixels[i + 1] = 127.5 - dy * scale;
      pixels[i + 2] = 127.5 + scale;
      pixels[i + 3] = 255;
    }
  }
  return pixels;
}
