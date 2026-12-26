// The painterly style's brush (src/style.ts, docs/STYLE.md): bigger, bolder strokes than `brushwork`'s, laid one over
// another as a painter lays dabs, that follow the form; each of one simplified colour, broken into warm lights and cool
// shadows, with the marks of its bristles in its colour and in its relief. The same seed gives the same strokes.
import type { BrushworkLook, PaintSource } from './brushwork';
import { deriveSeed, hash01, noiseField, smoothstep, wrap } from './noise';
import type { Surface } from './surface';

export interface PainterlyLook { stroke: number; strength: number; broken: number; upright: boolean; along: boolean }

/** How much bigger and bolder than the look it is given a stroke is. */
export function painterlyLook({ stroke, strength, broken, upright, form }: BrushworkLook): PainterlyLook {
  return {
    stroke: Math.max(6, Math.round(stroke * 2)),
    strength: Math.min(0.92, 0.35 + strength * 0.9),
    broken: Math.min(1, broken * 1.3 + 0.05),
    upright: upright === true || form === 'up',
    along: form === 'along',
  };
}

/** Half a stroke's length and half its width, in strokes: each covers about twice its share, so that they overlap. */
const [HALF_LONG, HALF_WIDE] = [1.35, 0.5];
/** Pixels between one bristle's mark and the next. */
const BRISTLES = 2.6;
/** Pixels over which a stroke's edge fades into the paint under it. */
const EDGE = 1.6;

export function painterlyBrushwork(surface: Surface, seed: number, asked: BrushworkLook, regions?: Int32Array, onPainted?: (paint: PaintSource) => void): Surface {
  const { stroke, strength, broken, upright, along } = painterlyLook(asked);
  const { width, height, tiles } = surface;
  const across = Math.max(3, Math.round(width / stroke));
  const up = Math.max(3, Math.round(height / stroke));
  const [cellX, cellY] = [width / across, height / up];
  const size = Math.min(cellX, cellY);
  const [long, wide] = [HALF_LONG * size, HALF_WIDE * size];
  /** No stroke covers a pixel further than this from its middle, squared. */
  const outOfReach = long * long + wide * wide;
  const count = across * up;
  const middleX = Float32Array.from({ length: count }, (_, k) => ((k % across) + hash01(k, seed)) * cellX);
  const middleY = Float32Array.from({ length: count }, (_, k) => (Math.floor(k / across) + hash01(k, seed + 1)) * cellY);
  /** Where each stroke's bristles are, across it, for their marks and for its ragged ends. */
  const phase = Float32Array.from({ length: count }, (_, k) => hash01(k, seed + 4) * Math.PI * 2);
  /** The order the strokes are laid in: a later one lies over an earlier. */
  const order = Float32Array.from({ length: count }, (_, k) => hash01(k, seed + 5));
  // The way the strokes go: along the courses, up the grain or the slope, or turning slowly where nothing leads them.
  const coarse = Math.ceil(width / 4);
  const flow = noiseField(coarse, Math.ceil(height / 4), deriveSeed(seed, 'painterly flow'), { cells: [3, 3], octaves: 2 });
  const angle = flow.map((n) => (along ? (n - 0.5) * 0.5 : upright ? Math.PI / 2 + (n - 0.5) * 0.4 : n * Math.PI * 3));
  const [cos, sin] = [angle.map(Math.cos), angle.map(Math.sin)];
  /** The stroke on top at each pixel, the paint under it, and how much of that shows through at its edge. */
  const nearest = new Int32Array(width * height);
  const second = new Int32Array(width * height);
  const share = new Float32Array(width * height);
  /** Where across its stroke each pixel is, in pixels from the stroke's middle line. */
  const aside = new Float32Array(width * height);
  const [near, nearX, nearY, movedX, movedY] = [new Int32Array(25), new Float64Array(25), new Float64Array(25), new Float64Array(25), new Float64Array(25)];
  for (let row = 0, fromY = 0; fromY < height; row++) {
    let toY = fromY;
    while (toY < height && Math.floor(toY / cellY) === row) toY++;
    for (let column = 0, fromX = 0; fromX < width; column++) {
      let toX = fromX;
      while (toX < width && Math.floor(toX / cellX) === column) toX++;
      let found = 0;
      // A stroke reaches further than its own cell's neighbours, so two cells round are looked at.
      for (let r = row - 2; r <= row + 2; r++) {
        if (!tiles && (r < 0 || r >= up)) continue;
        const wrappedRow = (r + up) % up;
        for (let c = column - 2; c <= column + 2; c++) {
          if (!tiles && (c < 0 || c >= across)) continue;
          const wrappedColumn = (c + across) % across;
          const k = wrappedRow * across + wrappedColumn;
          const [x, y] = [middleX[k] + (c - wrappedColumn) * cellX, middleY[k] + (r - wrappedRow) * cellY];
          // Only strokes that reach some pixel of this cell. Its own stroke always does.
          const [outX, outY] = [Math.max(fromX - x, 0, x - toX + 1), Math.max(fromY - y, 0, y - toY + 1)];
          if (outX * outX + outY * outY >= outOfReach) continue;
          near[found] = k;
          nearX[found] = middleX[k];
          nearY[found] = middleY[k];
          movedX[found] = (c - wrappedColumn) * cellX;
          movedY[found++] = (r - wrappedRow) * cellY;
        }
      }
      for (let y = fromY; y < toY; y++) {
        for (let x = fromX; x < toX; x++) {
          const block = (y >> 2) * coarse + (x >> 2);
          const turnX = cos[block];
          const turnY = sin[block];
          // The two latest strokes that cover the pixel; failing those, the nearest. (Plain lets: this is the slow part.)
          let top = -1, topOrder = -1, topEdge = 0, topSide = 0;
          let under = -1, underOrder = -1;
          let closest = 0, closestReach = Infinity, closestSide = 0;
          for (let n = 0; n < found; n++) {
            const dx = x - nearX[n] - movedX[n];
            const dy = y - nearY[n] - movedY[n];
            // Most strokes are too far off to cover the pixel; the nearest is kept, for where none does.
            const apart = dx * dx + dy * dy;
            if (apart < closestReach) {
              closest = n;
              closestReach = apart;
              closestSide = dy * turnX - dx * turnY;
            }
            if (apart >= outOfReach) continue;
            const lengthwise = (dx * turnX + dy * turnY) / long;
            const sideways = dy * turnX - dx * turnY;
            // A flat brush's stroke: square-ish, with ends ragged where some bristles ran out of paint before others.
            const across = sideways / wide;
            const square = lengthwise * lengthwise * lengthwise * lengthwise + across * across * across * across;
            if (square >= 1) continue;
            const ragged = 0.22 * (0.5 + 0.5 * Math.sin((sideways / BRISTLES) * Math.PI * 2 + phase[near[n]])) * Math.abs(lengthwise);
            const reach = Math.sqrt(Math.sqrt(square)) + ragged;
            if (reach >= 1) continue;
            const laid = order[near[n]];
            if (laid > topOrder) {
              under = top;
              underOrder = topOrder;
              top = n;
              topOrder = laid;
              topEdge = (1 - reach) * wide;
              topSide = sideways;
            } else if (laid > underOrder) {
              under = n;
              underOrder = laid;
            }
          }
          const i = y * width + x;
          if (top < 0) {
            nearest[i] = second[i] = near[closest];
            aside[i] = closestSide;
            share[i] = 0;
            continue;
          }
          nearest[i] = near[top];
          second[i] = near[under < 0 ? closest : under];
          aside[i] = topSide;
          share[i] = topEdge >= EDGE ? 0 : 0.5 * (1 - smoothstep(0, EDGE, topEdge));
        }
      }
      fromX = toX;
    }
    fromY = toY;
  }
  const under = Int32Array.from({ length: count }, (_, k) =>
    wrap(Math.floor(middleY[k]), height) * width + wrap(Math.floor(middleX[k]), width));
  const bristles = new Float32Array(width * height);
  for (let i = 0; i < bristles.length; i++) bristles[i] = Math.sin((aside[i] / BRISTLES) * Math.PI * 2 + phase[nearest[i]]) * (1 - 2 * share[i]);
  // Each stroke's colour is that of a patch round its middle, not of one pixel, so the small marks are lost; but only
  // of its own stone or pane, so that each stone keeps its tone.
  const reach = Math.max(1, Math.floor(stroke / 4));
  const pieceOf = regions ?? surface.pieces?.of;
  for (const pixels of surface.glow ? [surface.colour, surface.glow] : [surface.colour]) {
    const before = pixels.slice();
    const paint = new Float32Array(count * 3);
    let lightness = 0;
    for (let k = 0; k < count; k++) {
      const [x0, y0] = [Math.floor(middleX[k]), Math.floor(middleY[k])];
      const sum = [0, 0, 0];
      let taken = 0;
      for (let dy = -reach; dy <= reach; dy += reach) {
        for (let dx = -reach; dx <= reach; dx += reach) {
          const [x, y] = tiles ? [wrap(x0 + dx, width), wrap(y0 + dy, height)] : [Math.min(Math.max(x0 + dx, 0), width - 1), Math.min(Math.max(y0 + dy, 0), height - 1)];
          const from = y * width + x;
          if (pieceOf && pieceOf[from] !== pieceOf[under[k]]) continue;
          for (let c = 0; c < 3; c++) sum[c] += before[from * 4 + c];
          taken++;
        }
      }
      for (let c = 0; c < 3; c++) paint[k * 3 + c] = sum[c] / taken;
      lightness += (0.3 * paint[k * 3] + 0.6 * paint[k * 3 + 1] + 0.1 * paint[k * 3 + 2]) / 255;
    }
    lightness /= count;
    const tilt = [0.5, 0.1, -0.5];
    for (let k = 0; k < count; k++) {
      const own = (0.3 * paint[k * 3] + 0.6 * paint[k * 3 + 1] + 0.1 * paint[k * 3 + 2]) / 255;
      const light = 1 + (hash01(k, seed + 2) - 0.5) * 0.3 * broken;
      // Lighter strokes are warmer and darker ones cooler, as an oil painter breaks a colour.
      const warmth = ((own - lightness) * 0.8 + (hash01(k, seed + 3) - 0.5) * 0.12) * broken;
      for (let c = 0; c < 3; c++) paint[k * 3 + c] *= light * (1 + warmth * tilt[c]);
    }
    for (let i = 0; i < nearest.length; i++) {
      const a = nearest[i] * 3;
      let b = second[i] * 3;
      if (regions) {
        if (regions[under[nearest[i]]] !== regions[i]) continue;
        if (regions[under[second[i]]] !== regions[i]) b = a;
      }
      const shared = share[i];
      // The bristles' marks, and a little shade where a stroke's edge lies on the paint under it.
      const marks = 1 + bristles[i] * 0.045 * broken - shared * 0.04 * broken;
      for (let c = 0; c < 3; c++) {
        const painted = (paint[a + c] + (paint[b + c] - paint[a + c]) * shared) * marks;
        pixels[i * 4 + c] = before[i * 4 + c] + (painted - before[i * 4 + c]) * strength;
      }
    }
  }
  // The paint stands a little proud along its bristles and at its edges, so that it catches the light.
  for (let i = 0; i < nearest.length; i++) {
    if (regions && regions[under[nearest[i]]] !== regions[i]) continue;
    surface.relief[i] += bristles[i] * 0.2 + share[i] * 0.6;
  }
  onPainted?.({ first: (i) => under[nearest[i]], second: (i) => under[second[i]], share });
  return surface;
}
