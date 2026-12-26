import { BOOKSHELF } from '../fitting';
import { createRng, type Rng } from '../rng';
import { brushwork } from './brushwork';
import { deriveSeed, hash01, lerp, noiseField, smoothstep } from './noise';
import { sheetOf, withEdgesOf, type Sheet } from './sheet';
import { createSurface, mix, pick, setPixel, type Colour, type Surface } from './surface';

export const BOOKSHELF_KINDS = ['Leather books', 'Great folios', 'Books and scrolls'] as const;
export type BookshelfKind = (typeof BOOKSHELF_KINDS)[number];

/** One shelf of one bay, in pixels. */
const WIDTH = 384;
const HEIGHT = Math.round((WIDTH * BOOKSHELF.shelf) / BOOKSHELF.bay);
/** Half of an upright stands at each side, and the shelf's own board runs along the bottom. */
const POST = 9;
const BOARD = 11;
/** The tallest book leaves this much dark above it. */
const CLEAR = 16;
export const BOOKSHELF_VERSIONS = 12;

const LEATHERS: readonly Colour[] = [
  [112, 52, 34], [84, 44, 30], [134, 82, 46], [102, 28, 32], [58, 40, 34], [44, 58, 48], [38, 48, 74], [146, 108, 66], [74, 32, 48], [156, 132, 92],
];
const VELLUM: Colour = [206, 190, 152];
const GOLD: Colour = [208, 166, 82];

/** Something on a shelf: which pixels it covers, and how it looks there. `x` and `y` are from its own bottom middle. */
interface Thing { left: number; right: number; at(x: number, y: number): { colour: Colour; relief: number } | undefined }

/** A book standing up, or leaning by `lean` pixels across for each pixel up. */
function book(rng: Rng, left: number, wide: number, tall: number, lean = 0): Thing {
  const colour = rng() < 0.1 ? VELLUM : pick(LEATHERS, rng());
  const bands = pick([0, 3, 4, 5], rng());
  const label = rng() < 0.45 ? pick(LEATHERS, rng()) : undefined;
  const isGilded = rng() < 0.4;
  const middle = left + wide / 2;
  return {
    left: left + Math.min(0, lean) * tall - 2, right: left + wide + Math.max(0, lean) * tall + 2,
    at(px, py) {
      const x = px - middle - lean * py;
      const across = (x / wide) * 2;
      if (Math.abs(across) > 0.96 || py < 0 || py > tall) return undefined;
      const up = py / tall;
      const round = Math.sqrt(1 - across * across);
      let relief = 4 + round * Math.min(6, wide * 0.35);
      let paint = colour;
      if (label && up > 0.66 && up < 0.82) paint = label;
      if (bands) {
        // Raised cords across the spine.
        const step = 0.86 / bands;
        const toBand = Math.abs(((up - 0.07) % step) - step / 2) * tall;
        if (up > 0.07 && up < 0.93 && toBand < 1.6) {
          relief += 1.6;
          paint = isGilded ? GOLD : mix(colour, [230, 200, 160], 0.2);
        }
      }
      if (isGilded && (Math.abs(up - 0.05) * tall < 1.2 || Math.abs(up - 0.95) * tall < 1.2)) paint = GOLD;
      // Rounded, so lit in the middle, and worn pale at the head.
      return { colour: mix(paint, [150, 120, 86], up > 0.97 ? 0.5 : 0), relief: relief * lerp(0.9, 1, round) };
    },
  };
}

/** Books lying flat in a pile, their spines outwards. */
function pile(rng: Rng, left: number, wide: number, tall: number): Thing {
  const books: { from: number; to: number; half: number; shift: number; colour: Colour }[] = [];
  for (let from = 0; from < tall - 8;) {
    const thick = 9 + rng() * 9;
    books.push({ from, to: from + thick, half: wide * (0.4 + rng() * 0.1), shift: (rng() - 0.5) * wide * 0.08, colour: pick(LEATHERS, rng()) });
    from += thick;
  }
  return {
    left, right: left + wide,
    at(px, py) {
      const lying = books.find(({ from, to }) => py >= from && py < to);
      const x = px - left - wide / 2 - (lying?.shift ?? 0);
      if (!lying || Math.abs(x) > lying.half) return undefined;
      const across = ((py - lying.from) / (lying.to - lying.from)) * 2 - 1;
      const isBand = Math.abs(Math.abs(x) - lying.half * 0.66) < 1.4;
      return { colour: isBand ? GOLD : lying.colour, relief: 4 + 4 * Math.sqrt(Math.max(0, 1 - across * across)) };
    },
  };
}

/** Rolled scrolls heaped up, seen end on. */
function scrolls(rng: Rng, left: number, wide: number): Thing {
  const radius = 9 + rng() * 2;
  const across = Math.max(1, Math.floor(wide / (radius * 2)));
  const rolls = Array.from({ length: across }, (_, row) => Array.from({ length: Math.max(0, across - row) }, (_, k) => ({
    x: left + radius + k * radius * 2 + row * radius, y: radius + row * radius * 1.74, paper: mix(VELLUM, [168, 140, 98], rng()), isTied: rng() < 0.25,
  }))).slice(0, 4).flat();
  return {
    left, right: left + wide,
    at(px, py) {
      for (const { x, y, paper, isTied } of rolls) {
        const r = Math.hypot(px - x, py - y) / radius;
        if (r > 0.98) continue;
        if (r < 0.2) return { colour: [40, 30, 24], relief: 1 };
        if (isTied && r > 0.86) return { colour: [128, 34, 36], relief: 6 };
        const layer = (r * 5 + Math.atan2(py - y, px - x) / (2 * Math.PI) + 1) % 1;
        return { colour: mix(paper, [116, 92, 62], layer < 0.25 ? 0.7 : 0), relief: 6 + 2 * (1 - r) };
      }
      return undefined;
    },
  };
}

/** Fills one shelf from the left, with a gap here and there. */
function fillShelf(kind: BookshelfKind, rng: Rng): Thing[] {
  const most = HEIGHT - BOARD - CLEAR;
  const big = kind === 'Great folios';
  const things: Thing[] = [];
  let x = POST + 1;
  const end = WIDTH - POST - 1;
  while (x < end - 8) {
    const room = end - x;
    const chance = rng();
    if (kind === 'Books and scrolls' && chance < 0.3 && room > 60) {
      const wide = Math.min(room, 58 + rng() * 50);
      things.push(scrolls(rng, x + 2, wide));
      x += wide + 6;
      continue;
    }
    if (chance > 0.88 && room > 80) {
      const wide = Math.min(room - 4, 62 + rng() * 30);
      things.push(pile(rng, x + 2, wide, most * (0.4 + rng() * 0.45)));
      x += wide + 6;
      continue;
    }
    // A run of books, often a set of much the same height, the last one sometimes leaning into the gap after it.
    const count = 2 + Math.floor(rng() * (big ? 4 : 9));
    const height = most * (big ? 0.8 + rng() * 0.2 : 0.66 + rng() * 0.3);
    for (let k = 0; k < count; k++) {
      const wide = big ? 17 + rng() * 17 : 7 + rng() * 11;
      if (x + wide > end) break;
      things.push(book(rng, x, wide, Math.min(most, height * (0.9 + rng() * 0.14))));
      x += wide + 0.6;
    }
    if (rng() < 0.4) {
      const wide = big ? 18 : 10;
      const lean = 0.16 + rng() * 0.12;
      const tall = height * 0.92;
      if (x + wide + lean * tall < end) {
        // It leans to the left, against the last of the run.
        things.push(book(rng, x + lean * tall, wide, tall, -lean));
        x += wide + lean * tall + 2 + rng() * 14;
      }
    }
    // Where too little is left for anything but dust.
    if (end - x < (big ? 17 : 7)) break;
  }
  return things;
}

/** A shelf of a wooden bookcase, one bay wide and one shelf high, in several versions. */
export function bookshelfSheet(kind: BookshelfKind, seed: number): Sheet {
  const grain = noiseField(WIDTH, HEIGHT, deriveSeed(seed, 'grain'), { cells: [4, 26], octaves: 3 });
  const upright = noiseField(WIDTH, HEIGHT, deriveSeed(seed, 'upright'), { cells: [96, 2], octaves: 2 });
  const shelf = (label: string, things: readonly Thing[]): Surface => {
    const surface = createSurface(WIDTH, HEIGHT, BOOKSHELF.bay, { roughness: 0.8 });
    const regions = new Int32Array(WIDTH * HEIGHT);
    const wear = noiseField(WIDTH, HEIGHT, deriveSeed(seed, `${kind} wear ${label}`), { cells: [24, 8], octaves: 3 });
    const oak = (n: number, light: number): [Colour, number] => [mix([126, 88, 56], [74, 48, 32], n), light];
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        const i = y * WIDTH + x;
        const fromSide = Math.min(x, WIDTH - 1 - x);
        const above = y - BOARD;
        if (fromSide < POST) {
          setPixel(surface.colour, i, ...oak(upright[i], 0.72 + 0.4 * upright[i]));
          surface.relief[i] = 14;
          continue;
        }
        if (above < 0) {
          setPixel(surface.colour, i, ...oak(grain[i], (0.74 + 0.4 * grain[i]) * (above === -1 ? 1.3 : 1)));
          surface.relief[i] = 14;
          continue;
        }
        // Deep in the case it is dark, darkest under the board above.
        const under = smoothstep(2, 34, HEIGHT - y);
        const k = things.findIndex((thing) => x >= thing.left && x <= thing.right && thing.at(x + 0.5, above + 0.5));
        const found = k < 0 ? undefined : things[k].at(x + 0.5, above + 0.5)!;
        if (!found) {
          setPixel(surface.colour, i, [46, 32, 24], 0.5 + 0.35 * grain[i]);
          surface.relief[i] = 0;
          continue;
        }
        regions[i] = k + 1;
        surface.relief[i] = found.relief + (wear[i] - 0.5) * 1.5;
        const own = 0.82 + 0.3 * hash01(k, deriveSeed(seed, label));
        setPixel(surface.colour, i, found.colour, own * (0.72 + 0.5 * wear[i]) * (0.45 + 0.55 * under) * (0.55 + 0.05 * Math.min(9, found.relief)));
      }
    }
    return brushwork(surface, deriveSeed(seed, 'brushwork'), { stroke: 6, strength: 0.45, broken: 0.8 }, regions);
  };
  const edges = shelf('edges', []);
  const versions = Array.from({ length: BOOKSHELF_VERSIONS }, (_, k) =>
    withEdgesOf(edges, shelf(String(k), fillShelf(kind, createRng(deriveSeed(seed, `${kind} ${k}`)))), 3));
  return sheetOf(versions, 2);
}
