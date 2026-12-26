// What a repeating surface needs so that its tones do not repeat with it (Ed, 2026-12-26: "making wall, roof, floor, and
// other common textures less obviously repeating"). Which stone is dark and which is pale is what one sees of a wall
// from any distance, and so what gives its repeat away. A second, smaller picture therefore holds four patterns of light
// and dark over the very same stones: the lightness and the hue that the surface was painted with, and two spare ones.
// `variedMaterial.ts` takes the first two off and puts back a mix of all four that changes slowly over the wall.
// Plain data, no Three.js.
import { brushwork, type BrushworkLook } from './brushwork';
import { deriveSeed, hash01, lerp, noiseField, wrap } from './noise';
import type { Surface } from './surface';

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
/** Marks smaller than this many pixels stay as they are. */
const SMALLEST_MARK = 20;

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

const dot = (a: Float32Array, b: Float32Array): number => a.reduce((sum, value, i) => sum + value * b[i], 0) / a.length;

/** Moves a pattern to average 0 and scales it to a spread of 1. Gives the spread it had. */
function level(pattern: Float32Array): number {
  const mean = pattern.reduce((a, b) => a + b, 0) / pattern.length;
  for (let i = 0; i < pattern.length; i++) pattern[i] -= mean;
  const spread = Math.sqrt(dot(pattern, pattern));
  if (spread > 0) for (let i = 0; i < pattern.length; i++) pattern[i] /= spread;
  return spread;
}

/** Paints a surface with the brush, and works out its tones. Everything is measured at the size of the patterns, which is plenty for tones. */
export function brushworkWithTones(surface: Surface, seed: number, look: BrushworkLook): Surface {
  const { width, height, colour, pieces } = surface;
  if (!pieces || width !== height) throw new Error('Only a square surface made of stones, tiles or boards has tones to vary');
  const step = width / SIZE;
  const count = SIZE * SIZE;
  const pixelOf = Int32Array.from({ length: count }, (_, i) => Math.floor(i / SIZE) * step * width + (i % SIZE) * step);
  const pieceOf = pixelOf.map((pixel) => pieces.of[pixel]);
  const pieceCount = pieces.of.reduce((most, id) => Math.max(most, id), 0) + 1;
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
    const log = Float32Array.from(pixelOf, (pixel) => LOG_LIGHT[colour[pixel * 4 + c]]);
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
    return { stones, marks: blurred(log, inside, Math.round(SMALLEST_MARK / 2 / step)) };
  });

  // The brush spreads the stones' own tones along with the colours, so that both end in the same ragged edges.
  const spares = ['a', 'b'].map((label) => {
    const own = deriveSeed(seed, `spare stones ${label}`);
    return Float32Array.from({ length: pieceCount }, (_, id) => hash01(id, own) + hash01(id, own + 1) + hash01(id, own + 2) - 1.5);
  });
  let painted: Float32Array[] = [];
  brushwork(surface, seed, look, undefined, (paintAt) => {
    const paint = [...pixelOf].map(paintAt);
    const [first, second] = [paint.map((from) => pieces.of[from.first]), paint.map((from) => pieces.of[from.second])];
    painted = [...measured.map(({ stones }) => stones), ...spares].map((values) => Float32Array.from(pieceOf, (id, i) =>
      lerp(values[id], lerp(values[first[i]], values[second[i]], paint[i].share), look.strength)));
  });

  const tone = measured.map(({ marks }, c) => painted[c].map((value, i) => value + marks[i]));
  const lightness = tone[0].map((red, i) => 0.3 * red + 0.6 * tone[1][i] + 0.1 * tone[2][i]);
  level(lightness);
  // What each channel does along with the lightness, and then the main way the rest of its colour goes.
  const alongLightness = tone.map((channel) => dot(channel, lightness));
  const rest = tone.map((channel, c) => {
    const own = channel.map((value, i) => value - alongLightness[c] * lightness[i]);
    const mean = own.reduce((a, b) => a + b, 0) / count;
    return own.map((value) => value - mean);
  });
  const together = rest.map((a) => rest.map((b) => dot(a, b)));
  let way = [1, 0, -1];
  for (let turn = 0; turn < 12; turn++) {
    const next = together.map((row) => row[0] * way[0] + row[1] * way[1] + row[2] * way[2]);
    const size = Math.hypot(...next);
    if (size < 1e-12) break;
    way = next.map((value) => value / size);
  }
  const hue = rest[0].map((red, i) => red * way[0] + rest[1][i] * way[1] + rest[2][i] * way[2]);
  const hueSpread = level(hue);

  // The spare patterns are stones and stains in the same shares.
  const [stoneSpread, markSpread] = [level(painted[1]), level(measured[1].marks)];
  const spare = [3, 4].map((k) => {
    const stains = noiseField(SIZE, SIZE, deriveSeed(seed, `spare stains ${k}`), { cells: [4, 4], octaves: 3 });
    level(painted[k]);
    level(stains);
    const pattern = painted[k].map((value, i) => value * stoneSpread + stains[i] * markSpread);
    level(pattern);
    return pattern;
  });

  const patterns = new Uint8ClampedArray(count * 4);
  [lightness, hue, ...spare].forEach((pattern, k) => pattern.forEach((value, i) => { patterns[i * 4 + k] = (value / MOST_TONE / 2 + 0.5) * 255; }));
  surface.tones = { size: SIZE, patterns, lightness: alongLightness as [number, number, number], hue: way.map((value) => value * hueSpread) as [number, number, number] };
  return surface;
}

/** Four smooth random patterns, for the mix to wander by. */
export function wanderingNoise(size: number, seed: number): Uint8ClampedArray {
  return Uint8ClampedArray.from({ length: size * size * 4 }, (_, i) => hash01(i, seed) * 256);
}
