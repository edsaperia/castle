import { createRng } from '../rng';
import { metres } from '../scale';
import { clamp01, deriveSeed, hash01, lerp, noiseField, smoothstep, wrap } from './noise';
import { USUAL_STONE, type HouseStone } from './houseStone';
import { fleurDeLis, quatrefoil } from './heraldry';
import { createSurface, mix, pick, setPixel, type Colour, type Surface } from './surface';

const SIZE = 512;

/** The growth lines of sawn wood, from 0 to 1, running up the picture. `knots` bend them round. */
function growthLines(seed: number, knots: number): Float32Array {
  const rng = createRng(deriveSeed(seed, 'knots'));
  const slow = noiseField(SIZE, SIZE, deriveSeed(seed, 'growth'), { cells: [5, 1], octaves: 3 });
  const places = Array.from({ length: knots }, () => ({ x: rng() * SIZE, y: rng() * SIZE, size: 14 + rng() * 14 }));
  return slow.map((n, i) => {
    let value = n * 9;
    for (const { x, y, size } of places) {
      // The shorter way round, since the picture repeats.
      const dx = wrap((i % SIZE) - x + SIZE / 2, SIZE) - SIZE / 2;
      const dy = (wrap(Math.floor(i / SIZE) - y + SIZE / 2, SIZE) - SIZE / 2) / 2.2;
      value += 4 * Math.exp(-(dx * dx + dy * dy) / (size * size));
    }
    // Slow to darken, quick to lighten again, as real rings are.
    const ring = value - Math.floor(value);
    return smoothstep(0, 0.75, ring) * (1 - smoothstep(0.8, 1, ring));
  });
}

/** One broad baulk of oak, adze marks and drying cracks and all. The grain runs up the picture. */
export function roughTimber(seed: number): Surface {
  const surface = createSurface(SIZE, SIZE, metres(0.6), { roughness: 0.85 });
  const lines = growthLines(seed, 3);
  const fibres = noiseField(SIZE, SIZE, deriveSeed(seed, 'fibres'), { cells: [110, 5], octaves: 2 });
  const adze = noiseField(SIZE, SIZE, deriveSeed(seed, 'adze'), { cells: [4, 9], octaves: 2 });
  const cracks = noiseField(SIZE, SIZE, deriveSeed(seed, 'cracks'), { cells: [18, 1], octaves: 2 });
  for (let i = 0; i < lines.length; i++) {
    const crack = 1 - smoothstep(0, 0.018, Math.abs(cracks[i] - 0.27));
    surface.relief[i] = (adze[i] - 0.5) * 5 + (fibres[i] - 0.5) * 2.5 - lines[i] * 1.2 - crack * 4;
    const colour = mix([138, 100, 64], [88, 58, 36], lines[i] * 0.75);
    setPixel(surface.colour, i, colour, (0.72 + 0.4 * fibres[i] + 0.2 * adze[i]) * (1 - 0.6 * crack));
  }
  return surface;
}

/** Long floorboards with staggered ends and iron nails. The boards run up the picture. */
export function plankFloor(seed: number, { planks: { boards, wood: pale, grain: dark } }: HouseStone = USUAL_STONE): Surface {
  const width = SIZE / boards;
  const surface = createSurface(SIZE, SIZE, metres(1.5), { roughness: 0.75 });
  const pieces = new Int32Array(SIZE * SIZE);
  surface.pieces = { of: pieces };
  const lines = growthLines(seed, 2);
  const fibres = noiseField(SIZE, SIZE, deriveSeed(seed, 'fibres'), { cells: [100, 6], octaves: 2 });
  const wear = noiseField(SIZE, SIZE, deriveSeed(seed, 'wear'), { cells: [4, 3], octaves: 4 });
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const along = wrap(x + width / 2, SIZE);
      const board = Math.floor(along / width);
      const across = along - board * width;
      // Each board's ends fall somewhere of their own, two to a repeat.
      const up = wrap(y + hash01(board, seed) * SIZE, SIZE);
      const length = (0.42 + 0.16 * hash01(board, seed + 1)) * SIZE;
      const second = up >= length ? 1 : 0;
      const id = board * 2 + second;
      pieces[i] = id;
      const fromEnd = second ? Math.min(up - length, SIZE - up) : Math.min(up, length - up);
      const fromSide = Math.min(across, width - across);
      const face = smoothstep(0.8, 4, Math.min(fromEnd, fromSide) + (fibres[i] - 0.5) * 2);
      // Every board shows a different stretch of the same grain.
      const grain = Math.floor(hash01(id, seed + 2) * SIZE);
      const j = wrap(y + grain, SIZE) * SIZE + wrap(x + grain * 3, SIZE);
      const nail = Math.hypot(fromEnd - 14, Math.abs(across - width / 2) - width * 0.27);
      const iron = 1 - smoothstep(3.2, 4.6, nail);
      surface.relief[i] = face * 5 + (fibres[j] - 0.5) * 1.6 - lines[j] * 0.8 + iron * 1.2 + (wear[i] - 0.5) * 2;
      const wood = mix(pale, dark, lines[j] * 0.7);
      const light = (0.72 + 0.3 * fibres[j] + 0.26 * wear[i]) * (0.82 + 0.34 * hash01(id, seed + 3)) * lerp(0.3, 1, face);
      setPixel(surface.colour, i, mix(wood, [58, 54, 52], iron), light);
    }
  }
  return surface;
}

function hammered(seed: number, size: number, span: number, metal: Colour, tarnish: Colour, dents: number): Surface {
  const surface = createSurface(size, size, span, { roughness: 0.5, metalness: 0.35 });
  const dent = noiseField(size, size, deriveSeed(seed, 'dents'), { cells: [14, 14], octaves: 2 });
  const age = noiseField(size, size, deriveSeed(seed, 'age'), { cells: [4, 4], octaves: 6 });
  for (let i = 0; i < size * size; i++) {
    surface.relief[i] = (dent[i] - 0.5) * dents + (age[i] - 0.5) * 2;
    setPixel(surface.colour, i, mix(metal, tarnish, smoothstep(0.5, 0.8, age[i])), 0.8 + 0.4 * dent[i]);
  }
  return surface;
}

/** Black iron with hammer marks and a little rust. */
export const wroughtIron = (seed: number): Surface => hammered(seed, 256, metres(0.4), [82, 82, 88], [74, 62, 58], 5);

/** Gold leaf, rubbed thin in places so that the red ground shows. */
export const gilding = (seed: number): Surface => hammered(seed, 256, metres(0.3), [232, 184, 84], [190, 130, 62], 3);

/** A woven hanging: a net of lozenges holding fleurs-de-lis and four-petalled flowers. */
export function tapestry(seed: number): Surface {
  const surface = createSurface(SIZE, SIZE, metres(1.2), { roughness: 1 });
  const schemes: readonly { ground: Colour; other: Colour; figure: Colour; flower: Colour }[] = [
    { ground: [122, 34, 38], other: [98, 26, 36], figure: [206, 164, 84], flower: [212, 190, 150] },
    { ground: [36, 58, 98], other: [28, 44, 80], figure: [208, 170, 92], flower: [186, 84, 66] },
    { ground: [44, 78, 58], other: [34, 62, 50], figure: [210, 178, 104], flower: [196, 96, 74] },
  ];
  const { ground, other, figure, flower } = pick(schemes, createRng(deriveSeed(seed, 'scheme'))());
  const fade = noiseField(SIZE, SIZE, deriveSeed(seed, 'fade'), { cells: [3, 3], octaves: 5 });
  const slub = noiseField(SIZE, SIZE, deriveSeed(seed, 'slub'), { cells: [20, 128], octaves: 1 });
  const thread = 4;
  const repeats = 2;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      // The design changes thread by thread, never within a thread.
      const u = ((Math.floor(x / thread) + 0.5) * thread / SIZE) * repeats;
      const v = ((Math.floor(y / thread) + 0.5) * thread / SIZE) * repeats;
      const [a, b] = [u + v, u - v];
      const [column, row] = [Math.floor(a), Math.floor(b)];
      const toLine = Math.min(a - column, column + 1 - a, b - row, row + 1 - b);
      // The middle of this lozenge, and the thread's place in it.
      const [px, py] = [u - (column + row + 1) / 2, v - (column - row) / 2];
      const even = wrap(column, 2) === 0;
      let colour = even ? ground : other;
      if (toLine < 0.035) colour = figure;
      else if (toLine > 0.06 && toLine < 0.08) colour = flower;
      else if (even ? fleurDeLis(px / 0.27, py / 0.27) : quatrefoil(px / 0.2, py / 0.2)) colour = even ? figure : flower;
      else if (!even && Math.hypot(px, py) < 0.24) colour = ground;
      const warp = Math.abs(Math.sin((x / thread) * Math.PI));
      const weft = Math.abs(Math.sin((y / thread) * Math.PI));
      const over = (Math.floor(x / thread) + Math.floor(y / thread)) % 2 === 0 ? warp : weft;
      surface.relief[i] = over * 1.6 + (slub[i] - 0.5) * 1.5;
      const faded = mix(colour, [150, 128, 98], clamp01(fade[i] - 0.3) * 0.5);
      setPixel(surface.colour, i, faded, (0.7 + 0.3 * over) * (0.82 + 0.36 * slub[i]));
    }
  }
  return surface;
}
