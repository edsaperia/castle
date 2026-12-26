// What a repeating surface needs so that its tones do not repeat with it (Ed, 2026-12-26: "making wall, roof, floor, and
// other common textures less obviously repeating"). Which stone is dark and which is pale is what one sees of a wall
// from any distance, and so what gives its repeat away. A second, smaller picture therefore holds four patterns of light
// and dark over the very same stones: the lightness and the hue that the surface was painted with, and two spare ones.
// `variedMaterial.ts` takes the first two off and puts back a mix of all four that changes slowly over the wall.
// Plain data, no Three.js.
import { brushwork, type BrushworkLook } from './brushwork';
import { deriveSeed, hash01, lerp, noiseField, wrap } from './noise';
import type { Pieces, Surface } from './surface';

export type Triple = readonly [red: number, green: number, blue: number];

export interface Tones {
  size: number;
  /** Four patterns for each pixel. Each averages 0 with a spread of 1, and 0 to 255 stands for -`MOST_TONE` to `MOST_TONE`. */
  patterns: Uint8ClampedArray;
  /** How much one step of the lightness pattern changes the logarithm of the surface's red, green and blue light. */
  lightness: Triple;
  /** The same for the hue pattern. */
  hue: Triple;
}

/** Patterns are kept within this many spreads of their average. */
export const MOST_TONE = 3.2;
const SIZE = 256;
/** Pixels nearer than this to another stone are left out when a stone is measured: they are joint and shadow. */
const EDGE = 9;
/** Marks smaller than this many pixels stay as they are, and on smooth stone, where there is nothing but marks to see, smaller than this. */
const SMALLEST_MARK = 20;
const SMALLEST_MARK_ON_SMOOTH = 4;

/** The logarithm of the light that each of a picture's 256 steps stands for. */
const LOG_LIGHT = Float32Array.from({ length: 256 }, (_, i) => Math.log(Math.max(((i / 255 + 0.055) / 1.055) ** 2.4, 0.002)));

/** Each place's average with its neighbours, `weight` saying how much each counts, on a picture that repeats. */
function blurred(values: Float32Array, weight: Float32Array, radius: number): Float32Array {
  const [sums, weights] = [values.map((value, i) => value * weight[i]), weight.slice()];
  const line = new Float32Array(SIZE);
  const along = (field: Float32Array, start: number, step: number) => {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += field[start + wrap(k, SIZE) * step];
    for (let k = 0; k < SIZE; k++) {
      line[k] = sum;
      sum += field[start + ((k + radius + 1) % SIZE) * step] - field[start + ((k - radius + SIZE) % SIZE) * step];
    }
    for (let k = 0; k < SIZE; k++) field[start + k * step] = line[k];
  };
  for (const field of [sums, weights]) {
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < SIZE; y++) along(field, y * SIZE, 1);
      for (let x = 0; x < SIZE; x++) along(field, x, SIZE);
    }
  }
  return sums.map((sum, i) => (weights[i] > 0.5 ? sum / weights[i] : 0));
}

// Plain loops from here on: with a function call for each pixel, all this would take several times as long.
function dot(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum / a.length;
}

/** Adds patterns up, each multiplied by its share. */
function sumOf(...parts: readonly (readonly [Float32Array, number])[]): Float32Array {
  const sum = new Float32Array(parts[0][0].length);
  for (const [pattern, share] of parts) for (let i = 0; i < sum.length; i++) sum[i] += pattern[i] * share;
  return sum;
}

/** Moves a pattern to average 0 and scales it to a spread of 1. Gives the spread it had. */
function level(pattern: Float32Array): number {
  let mean = 0;
  for (let i = 0; i < pattern.length; i++) mean += pattern[i] / pattern.length;
  for (let i = 0; i < pattern.length; i++) pattern[i] -= mean;
  const spread = Math.sqrt(dot(pattern, pattern));
  if (spread > 0) for (let i = 0; i < pattern.length; i++) pattern[i] /= spread;
  return spread;
}

/** Paints a surface with the brush, and works out its tones. Everything is measured at the size of the patterns, which is plenty for tones. */
export function brushworkWithTones(surface: Surface, seed: number, look: BrushworkLook): Surface {
  const { width, height, colour } = surface;
  if (width !== height || width % SIZE) throw new Error('Tones are worked out for square surfaces of 256 or 512 pixels');
  // Smooth stone is all one piece.
  const pieces: Pieces = surface.pieces ?? { of: new Int32Array(width * height) };
  const smallest = surface.pieces ? SMALLEST_MARK : SMALLEST_MARK_ON_SMOOTH;
  const step = width / SIZE;
  const count = SIZE * SIZE;
  const [pixelOf, pieceOf] = [new Int32Array(count), new Int32Array(count)];
  for (let i = 0; i < count; i++) {
    pixelOf[i] = Math.floor(i / SIZE) * step * width + (i % SIZE) * step;
    pieceOf[i] = pieces.of[pixelOf[i]];
  }
  let pieceCount = 0;
  for (let i = 0; i < pieces.of.length; i++) pieceCount = Math.max(pieceCount, pieces.of[i] + 1);
  const kindOf = pieces.kinds ?? new Uint8Array(pieceCount);

  // Where a place is well inside its stone.
  const edge = Math.ceil(EDGE / step);
  const inside = new Float32Array(count);
  for (let y = 0; y < SIZE; y++) {
    const [row, below, above] = [y * SIZE, wrap(y - edge, SIZE) * SIZE, wrap(y + edge, SIZE) * SIZE];
    for (let x = 0; x < SIZE; x++) {
      const id = pieceOf[row + x];
      if (pieceOf[row + wrap(x - edge, SIZE)] === id && pieceOf[row + wrap(x + edge, SIZE)] === id && pieceOf[below + x] === id && pieceOf[above + x] === id) inside[row + x] = 1;
    }
  }

  // How far each place's light is from the average of its kind of stone, as logarithms: each stone's own part of it, and
  // the stains and clouds that lie across the stones.
  const kinds = Math.max(...kindOf) + 1;
  const measured = [0, 1, 2].map((c) => {
    const log = new Float32Array(count);
    for (let i = 0; i < count; i++) log[i] = LOG_LIGHT[colour[pixelOf[i] * 4 + c]];
    const [sum, size, kindSum, kindSize] = [pieceCount, pieceCount, kinds, kinds].map((length) => new Float32Array(length));
    for (let i = 0; i < count; i++) {
      if (!inside[i]) continue;
      const id = pieceOf[i];
      sum[id] += log[i];
      size[id]++;
      kindSum[kindOf[id]] += log[i];
      kindSize[kindOf[id]]++;
    }
    const kindMeans = kindSum.map((value, kind) => value / Math.max(kindSize[kind], 1));
    const stones = sum.map((value, id) => (size[id] ? value / size[id] - kindMeans[kindOf[id]] : 0));
    for (let i = 0; i < count; i++) log[i] -= stones[pieceOf[i]] + kindMeans[kindOf[pieceOf[i]]];
    // Nails and chips are far darker than any stain, and stay where they are.
    let [squares, places] = [0, 0];
    for (let i = 0; i < count; i++) if (inside[i]) { squares += log[i] ** 2; places++; }
    const most = 2 * Math.sqrt(squares / Math.max(places, 1));
    const weight = inside.map((value, i) => (Math.abs(log[i]) < most ? value : 0));
    return { stones, marks: blurred(log, weight, Math.round(smallest / 2 / step)) };
  });

  // The brush spreads the stones' own tones along with the colours, so that both end in the same ragged edges.
  const spares = ['a', 'b'].map((label) => {
    const own = deriveSeed(seed, `spare stones ${label}`);
    return Float32Array.from({ length: pieceCount }, (_, id) => hash01(id, own) + hash01(id, own + 1) + hash01(id, own + 2) - 1.5);
  });
  const byPiece = [...measured.map(({ stones }) => stones), ...spares];
  const painted = byPiece.map(() => new Float32Array(count));
  brushwork(surface, seed, look, undefined, ({ first, second, share }) => {
    byPiece.forEach((values, k) => {
      for (let i = 0; i < count; i++) {
        const pixel = pixelOf[i];
        const paint = lerp(values[pieces.of[first(pixel)]], values[pieces.of[second(pixel)]], share[pixel]);
        painted[k][i] = lerp(values[pieceOf[i]], paint, look.strength);
      }
    });
  });

  // Where there are two kinds, wear and colour that suit one look wrong on the other: pale wear taken off a dark tile
  // leaves a scorch. So there only the lightness of whole tiles changes.
  const isOneKind = kinds === 1;
  if (!isOneKind) for (const { marks } of measured) marks.fill(0);
  const tone = measured.map(({ marks }, c) => sumOf([painted[c], 1], [marks, 1]));
  const lightness = sumOf([tone[0], 0.3], [tone[1], 0.6], [tone[2], 0.1]);
  level(lightness);
  // What each channel does along with the lightness, and then the main way the rest of its colour goes.
  const alongLightness = tone.map((channel) => dot(isOneKind ? channel : tone[1], lightness));
  const rest = tone.map((channel, c) => {
    const own = sumOf([channel, 1], [lightness, -alongLightness[c]]);
    // Moved to average 0, at the spread it has.
    const spread = level(own);
    return sumOf([own, spread]);
  });
  const together = rest.map((a) => rest.map((b) => dot(a, b)));
  let way = [1, 0, -1];
  for (let turn = 0; turn < 12; turn++) {
    const next = together.map((row) => row[0] * way[0] + row[1] * way[1] + row[2] * way[2]);
    const size = Math.hypot(...next);
    if (size < 1e-12) break;
    way = next.map((value) => value / size);
  }
  const hue = sumOf([rest[0], way[0]], [rest[1], way[1]], [rest[2], way[2]]);
  const hueSpread = level(hue) * Number(isOneKind);

  // The spare patterns are stones and stains in the same shares.
  const [stoneSpread, markSpread] = [level(painted[1]), level(measured[1].marks)];
  const spare = [3, 4].map((k) => {
    const stains = noiseField(SIZE, SIZE, deriveSeed(seed, `spare stains ${k}`), { cells: [4, 4], octaves: 3 });
    level(painted[k]);
    level(stains);
    const pattern = sumOf([painted[k], stoneSpread], [stains, markSpread]);
    level(pattern);
    return pattern;
  });

  const patterns = new Uint8ClampedArray(count * 4);
  [lightness, hue, ...spare].forEach((pattern, k) => {
    for (let i = 0; i < count; i++) patterns[i * 4 + k] = (pattern[i] / MOST_TONE / 2 + 0.5) * 255;
  });
  // Done with, and too large to hand about for nothing.
  delete surface.pieces;
  surface.tones = { size: SIZE, patterns, lightness: alongLightness as [number, number, number], hue: way.map((value) => value * hueSpread) as [number, number, number] };
  return surface;
}
