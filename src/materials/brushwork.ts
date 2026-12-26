import { deriveSeed, hash01, noiseField, smoothstep, wrap } from './noise';
import { paintStyle } from '../style';
import { painterlyBrushwork } from './painterly';
import type { Surface } from './surface';

export interface BrushworkLook {
  /** The width of a stroke, in pixels, as near as fits a whole number of strokes across. */
  stroke: number;
  /** How much of the paint shows: 0 leaves the picture as it was, 1 is nothing but strokes. */
  strength: number;
  /** How much one stroke differs from the next in lightness and warmth, from 0 to 1. */
  broken: number;
  /** Whether every stroke runs up the picture, along the grain of wood, rather than wandering. */
  upright?: boolean;
  /** In the painterly style only: the strokes run across the picture, along a wall's courses, or up it, along a roof's slope. */
  form?: 'along' | 'up';
}

/** The two pixels that each pixel's paint was taken from, and how much of it is the second's. */
export interface PaintSource { first(pixel: number): number; second(pixel: number): number; share: Float32Array }

/**
 * Goes over a surface's colours with a brush: short strokes that follow a slowly turning direction, each one
 * colour, taken from the picture under its middle (Ed, 2026-12-26: "a bit of a painterly look"). A picture that
 * repeats still does. The relief is left alone, so smooth stone stays smooth. If `regions` numbers each pixel's
 * region, such as a pane of glass, no stroke carries paint out of the region under its middle. `onPainted` is
 * told where each pixel's paint came from, so that other values can be spread the same way. In the painterly style
 * (`src/style.ts`) the strokes are those of `painterly.ts` instead.
 */
export function brushwork(surface: Surface, seed: number, look: BrushworkLook, regions?: Int32Array, onPainted?: (paint: PaintSource) => void): Surface {
  if (paintStyle() === 'painterly') return painterlyBrushwork(surface, seed, look, regions, onPainted);
  const { stroke, strength, broken, upright = false } = look;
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
  // All that the pixels of one cell share is worked out once for each cell: this is most of the time a texture takes.
  const [near, nearX, nearY, movedX, movedY] = [new Int32Array(9), new Float64Array(9), new Float64Array(9), new Float64Array(9), new Float64Array(9)];
  for (let row = 0, fromY = 0; fromY < height; row++) {
    let toY = fromY;
    while (toY < height && Math.floor(toY / cellY) === row) toY++;
    for (let column = 0, fromX = 0; fromX < width; column++) {
      let toX = fromX;
      while (toX < width && Math.floor(toX / cellX) === column) toX++;
      let count = 0;
      for (let r = row - 1; r <= row + 1; r++) {
        if (!tiles && (r < 0 || r >= up)) continue;
        const wrappedRow = r < 0 ? r + up : r >= up ? r - up : r;
        for (let c = column - 1; c <= column + 1; c++) {
          if (!tiles && (c < 0 || c >= across)) continue;
          const wrappedColumn = c < 0 ? c + across : c >= across ? c - across : c;
          const k = wrappedRow * across + wrappedColumn;
          near[count] = k;
          nearX[count] = middleX[k];
          nearY[count] = middleY[k];
          movedX[count] = (c - wrappedColumn) * cellX;
          movedY[count++] = (r - wrappedRow) * cellY;
        }
      }
      for (let y = fromY; y < toY; y++) {
        for (let x = fromX; x < toX; x++) {
          const block = (y >> 2) * coarse + (x >> 2);
          const turnX = cos[block];
          const turnY = sin[block];
          let best = Infinity;
          let next = Infinity;
          let first = 0;
          let other = 0;
          for (let n = 0; n < count; n++) {
            const dx = x - nearX[n] - movedX[n];
            const dy = y - nearY[n] - movedY[n];
            const along = (dx * turnX + dy * turnY) * 0.5;
            const aside = dy * turnX - dx * turnY;
            const distance = along * along + aside * aside;
            if (distance < best) {
              next = best;
              other = first;
              best = distance;
              first = n;
            } else if (distance < next) {
              next = distance;
              other = n;
            }
          }
          const i = y * width + x;
          nearest[i] = near[first];
          second[i] = near[other];
          const apart = Math.sqrt(next) - Math.sqrt(best);
          // Most pixels are well inside a stroke.
          share[i] = apart >= 2.5 ? 0 : 0.5 * (1 - smoothstep(0, 2.5, apart));
        }
      }
      fromX = toX;
    }
    fromY = toY;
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
      const shared = share[i];
      for (let c = 0; c < 3; c++) {
        const painted = paint[a + c] + (paint[b + c] - paint[a + c]) * shared;
        pixels[i * 4 + c] = before[i * 4 + c] + (painted - before[i * 4 + c]) * strength;
      }
    }
  }
  onPainted?.({ first: (i) => under[nearest[i]], second: (i) => under[second[i]], share });
  return surface;
}
