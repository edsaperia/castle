import { CARPET_BORDER, CARPET_FIELD, type CarpetKind } from '../fitting';
import { createRng } from '../rng';
import { brushwork } from './brushwork';
import { cross, fleurDeLis, quatrefoil, star, tower } from './heraldry';
import { clamp01, deriveSeed, noiseField, wrap } from './noise';
import { sheetOf, withEdgesOf, type Sheet } from './sheet';
import { createSurface, mix, pick, setPixel, type Colour, type Surface } from './surface';

export const CARPET_DESIGNS = ['Medallion', 'Lattice', 'Floral', 'Heraldic'] as const;
export type CarpetDesign = (typeof CARPET_DESIGNS)[number];

/** Pixels across one field unit, and the same scale for the border. */
const FIELD = 256;
const PER_UNIT = FIELD / CARPET_FIELD;
/** Two border units run along one field unit, so that a border always has whole repeats. */
const BORDER_LONG = FIELD / 2;
/** Every thread of wool is this many pixels wide, and one colour. */
const THREAD = 4;
export const FIELD_VERSIONS = 6;
export const BORDER_VERSIONS = 4;

export interface Dyes { ground: Colour; second: Colour; figure: Colour; accents: readonly Colour[]; dark: Colour }
const DYES: readonly Dyes[] = [
  { ground: [136, 34, 40], second: [36, 50, 92], figure: [214, 172, 94], accents: [[206, 190, 156], [62, 98, 82], [186, 84, 58]], dark: [48, 24, 34] },
  { ground: [34, 56, 104], second: [128, 36, 44], figure: [212, 176, 100], accents: [[214, 200, 168], [176, 78, 60], [86, 122, 142]], dark: [22, 28, 50] },
  { ground: [44, 82, 62], second: [118, 40, 46], figure: [216, 184, 108], accents: [[212, 198, 160], [184, 98, 62], [58, 82, 120]], dark: [24, 42, 38] },
  { ground: [92, 44, 84], second: [38, 70, 92], figure: [214, 178, 104], accents: [[212, 196, 170], [178, 76, 72], [92, 120, 88]], dark: [40, 24, 42] },
];

/** The dyes one carpet or tapestry is made of. Its field and its border are given the same seed, so that they match. */
export const dyesOf = (seed: number): Dyes => pick(DYES, createRng(deriveSeed(seed, 'dyes'))());

/** How fine a cloth is woven: pixels to one grid unit, and to one thread. */
export interface Weave { perUnit: number; thread: number }

/** How much lower the pile is along the edges of the pattern, in pixels, and how much darker. */
const GROOVE = { deep: 1.6, dark: 0.8 } as const;

/** Weaves a picture thread by thread, each thread one colour, and then paints it over. `colourAt` is given the thread's middle, in pixels. */
export function weave(width: number, height: number, tiles: boolean, seed: number, colourAt: (x: number, y: number) => Colour, { perUnit, thread }: Weave = { perUnit: PER_UNIT, thread: THREAD }): Surface {
  const surface = createSurface(width, height, width / perUnit, { tiles, roughness: 1 });
  const cells = (each: number): [number, number] => [Math.max(1, Math.round(width / each)), Math.max(1, Math.round(height / each))];
  const fade = noiseField(width, height, deriveSeed(seed, 'fade'), { cells: cells(64), octaves: 4 });
  const slub = noiseField(width, height, deriveSeed(seed, 'slub'), { cells: [cells(20)[0], cells(4)[1]], octaves: 1 });
  const [across, up] = [Math.ceil(width / thread), Math.ceil(height / thread)];
  const threads = Array.from({ length: across * up }, (_, k) => colourAt(((k % across) + 0.5) * thread, (Math.floor(k / across) + 0.5) * thread));
  // The pile is cut lower where one colour meets another, so that light picks out the pattern.
  const isGroove = threads.map((colour, k) => {
    const isOther = (next: Colour | undefined) => next !== undefined && Math.abs(next[0] - colour[0]) + Math.abs(next[1] - colour[1]) + Math.abs(next[2] - colour[2]) > 60;
    return isOther(k % across < across - 1 ? threads[k + 1] : undefined) || isOther(threads[k + across]);
  });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const isLow = isGroove[Math.floor(y / thread) * across + Math.floor(x / thread)];
      const colour = threads[Math.floor(y / thread) * across + Math.floor(x / thread)];
      const pile = 0.5 + 0.5 * Math.sin(((x + 0.5) / thread) * Math.PI) ** 2 * Math.sin(((y + 0.5) / thread) * Math.PI) ** 2;
      surface.relief[i] = pile * 1.2 + (slub[i] - 0.5) * 1.6 - (isLow ? GROOVE.deep : 0);
      setPixel(surface.colour, i, mix(colour, [150, 128, 104], clamp01(fade[i] - 0.35) * 0.45), (0.84 + 0.16 * pile) * (0.84 + 0.34 * slub[i]) * (isLow ? GROOVE.dark : 1));
    }
  }
  return brushwork(surface, deriveSeed(seed, 'brushwork'), { stroke: 7, strength: 0.5, broken: 0.7 });
}

/** What one version of a field unit has in its middle. Its edges are the same in every version. */
interface Middle { petals: number; inner: Colour; outer: Colour; charges: readonly ((x: number, y: number) => boolean)[]; turn: number }

/** A flower of petals `deep`: 1 or less inside it. */
export const flower = (x: number, y: number, petals: number, turn: number, deep = 0.22): number =>
  Math.hypot(x, y) / (1 - deep + deep * Math.cos((Math.atan2(y, x) + turn) * petals));

type FieldPattern = (u: number, v: number, dyes: Dyes, middle: Middle) => Colour;

/** Each fills a unit from 0, 0 to 1, 1. Only what is well inside the unit may look at `middle`. */
const FIELD_PATTERNS: Record<CarpetDesign, FieldPattern> = {
  Medallion(u, v, { ground, second, figure, accents, dark }, { petals, inner, outer, turn }) {
    const [x, y] = [u * 2 - 1, v * 2 - 1];
    const middle = flower(x / 0.8, y / 0.8, 8, 0, 0.07);
    if (middle < 1) {
      if (middle > 0.93) return figure;
      if (middle > 0.88) return dark;
      const [px, py] = [x / 0.47, y / 0.47];
      const petal = flower(px, py, petals, turn);
      if (petal < 0.28) return figure;
      if (petal < 0.86) return inner;
      if (petal < 1) return figure;
      // Buds round the inner flower.
      const step = Math.PI / 4;
      const angle = wrap(Math.atan2(y, x), step) - step / 2;
      const r = Math.hypot(x, y);
      return Math.hypot(r * Math.cos(angle) - 0.58, r * Math.sin(angle)) < 0.06 ? outer : second;
    }
    // A quarter of a smaller medallion in each corner.
    const [cx, cy] = [1 - Math.abs(x), 1 - Math.abs(y)];
    const corner = flower(cx / 0.36, cy / 0.36, 4, 0);
    if (corner < 1) return corner < 0.3 ? figure : corner < 0.72 ? accents[0] : corner < 0.84 ? figure : dark;
    // A bar joins each medallion to the next.
    if (Math.min(cx, cy) < 0.27 && Math.min(Math.abs(x), Math.abs(y)) < 0.05) return figure;
    return Math.hypot(Math.abs(x) - 0.62, Math.abs(y) - 0.62) < 0.06 ? accents[1] : ground;
  },
  Lattice(u, v, { ground, second, figure, accents, dark }, { petals, inner, outer, charges, turn }) {
    const [x, y] = [u * 2 - 1, v * 2 - 1];
    // A lozenge in the middle, its points on the middles of the sides, and a quarter of another in each corner.
    const out = Math.abs(x) + Math.abs(y);
    const toLine = Math.abs(out - 1);
    if (toLine < 0.05) return figure;
    if (toLine < 0.085) return dark;
    if (toLine > 0.15 && toLine < 0.185) return accents[0];
    if (out < 1) {
      const r = Math.hypot(x, y);
      if (charges[0](x / 0.4, (y - 0.02) / 0.4)) return figure;
      return r < 0.47 && flower(x / 0.5, y / 0.5, petals, turn) < 0.95 ? inner : r > 0.52 && r < 0.56 ? outer : ground;
    }
    const [cx, cy] = [1 - Math.abs(x), 1 - Math.abs(y)];
    return quatrefoil(cx / 0.42, cy / 0.42) ? accents[2] : second;
  },
  Floral(u, v, { ground, second, figure, accents, dark }, { petals, inner, outer, turn }) {
    const [x, y] = [u * 2 - 1, v * 2 - 1];
    const main = flower(x / 0.5, y / 0.5, petals, turn);
    if (main < 1) return main < 0.24 ? figure : main < 0.34 ? dark : main < 0.62 ? outer : main < 0.9 ? inner : dark;
    // The corners' flowers.
    const [cx, cy] = [1 - Math.abs(x), 1 - Math.abs(y)];
    const corner = flower(cx / 0.34, cy / 0.34, 4, Math.PI / 4);
    if (corner < 1) return corner < 0.3 ? figure : corner < 0.85 ? accents[0] : dark;
    // Stems that wave from unit to unit, some across and some up, with leaves on both sides.
    for (const [a, b, colour] of [[x, y, accents[1]], [y, -x, second]] as const) {
      if (Math.abs(b - 0.62 * Math.sin(a * Math.PI)) < 0.055) return figure;
      const leaf = (la: number, lb: number, lean: number) => {
        const [long, wide] = [(a - la) * Math.cos(lean) + (b - lb) * Math.sin(lean), (b - lb) * Math.cos(lean) - (a - la) * Math.sin(lean)];
        return (long / 0.17) ** 2 + (wide / 0.08) ** 2 < 1;
      };
      for (const way of [-1, 1]) if (leaf(way * 0.62, way * 0.33, -0.5) || leaf(way * 0.3, way * 0.76, 0.5)) return colour;
    }
    return ground;
  },
  Heraldic(u, v, { ground, second, figure, accents, dark }, { inner, charges }) {
    // Four squares, two of each colour, each with a charge.
    const [column, row] = [u < 0.5 ? 0 : 1, v < 0.5 ? 0 : 1];
    const [x, y] = [wrap(u * 2, 1) * 2 - 1, wrap(v * 2, 1) * 2 - 1];
    const out = Math.max(Math.abs(x), Math.abs(y));
    if (out > 0.93) return figure;
    if (out > 0.86) return dark;
    const isGround = column === row;
    // Small corners cut off by a line.
    const cut = Math.abs(x) + Math.abs(y);
    if (cut > 1.42) return accents[0];
    if (cut > 1.34) return dark;
    if (charges[row * 2 + column](x / 0.66, y / 0.66)) return isGround ? figure : inner;
    return isGround ? ground : second;
  },
};

const CHARGES = [fleurDeLis, tower, star, cross, quatrefoil];

/** A carpet's field: one square unit, `CARPET_FIELD` wide, in several versions. */
export function carpetField(design: CarpetDesign, seed: number): Sheet {
  const dyes = dyesOf(seed);
  const rng = createRng(deriveSeed(seed, `${design} field`));
  const light = [dyes.figure, dyes.accents[0]];
  const version = (k: number): Surface => {
    // A heraldic carpet keeps two charges, so that it reads as one family's; the others change more freely.
    const middle: Middle = {
      petals: pick([5, 6, 8], rng()), inner: pick(design === 'Heraldic' ? light : dyes.accents, rng()), outer: pick(light, rng()),
      charges: Array.from({ length: 4 }, () => pick(CHARGES, rng())), turn: pick([0, Math.PI / 2], rng()),
    };
    return weave(FIELD, FIELD, true, deriveSeed(seed, `${design} ${k}`), (x, y) => FIELD_PATTERNS[design](x / FIELD, y / FIELD, dyes, middle));
  };
  const edges = version(0);
  const versions = Array.from({ length: FIELD_VERSIONS }, (_, k) => withEdgesOf(edges, version(k + 1), 10));
  return sheetOf(versions, 3);
}

/** How far in from the carpet's outer edge each stripe of the border starts, as a share of its width. */
const BAND = { from: 0.21, to: 0.75 };

/** The stripes that run along the border whatever its pattern, or nothing in the broad band between them. */
function stripes(d: number, { ground, second, figure, dark, accents }: Dyes, isRunner: boolean): Colour | undefined {
  if (d < 0.085) return dark;
  if (d < 0.17) return isRunner ? second : ground;
  if (d < BAND.from) return figure;
  if (d < BAND.to) return undefined;
  if (d < 0.8) return figure;
  if (d < 0.92) return isRunner ? ground : accents[0];
  return dark;
}

type BorderPattern = (u: number, b: number, dyes: Dyes, accent: Colour) => Colour;
/** Each fills the broad band: `u` along one unit, from -1 to 1, and `b` across it, from -1 to 1. All are the same read backwards. */
const BORDER_PATTERNS: Record<CarpetDesign, BorderPattern> = {
  Medallion(u, b, { second, figure, dark }, accent) {
    const rose = flower(u / 0.52, b / 0.72, 8, 0);
    if (rose < 1) return rose < 0.35 ? figure : rose < 0.85 ? accent : dark;
    return Math.hypot((1 - Math.abs(u)) / 0.2, b / 0.4) < 1 ? figure : second;
  },
  Lattice(u, b, { second, figure, accents }, accent) {
    const wave = Math.abs(b) - (1 - Math.abs(u));
    if (Math.abs(wave) < 0.14) return figure;
    return wave < 0 ? (Math.abs(u) + Math.abs(b) < 0.42 ? accents[0] : accent) : second;
  },
  Floral(u, b, { second, figure, accents, dark }, accent) {
    const bloom = flower(u / 0.42, b / 0.8, 4, 0);
    if (bloom < 1) return bloom < 0.35 ? figure : bloom < 0.85 ? accent : dark;
    if (Math.abs(b) < 0.1) return figure;
    return Math.hypot((Math.abs(u) - 0.7) / 0.2, (Math.abs(b) - 0.45) / 0.35) < 1 ? accents[1] : second;
  },
  Heraldic(u, b, { second, figure, dark }, accent) {
    const lozenge = Math.abs(u) / 0.62 + Math.abs(b) / 0.92;
    if (lozenge < 1) return lozenge < 0.42 ? figure : lozenge < 0.86 ? accent : dark;
    return Math.abs(u) > 0.9 ? figure : second;
  },
};

export interface CarpetBorder {
  /** One border unit, half a field unit long, in several versions. Its bottom row is the carpet's outer edge. */
  strip: Sheet;
  /** A square corner, its bottom left the carpet's own corner. It carries on into a strip to its right and one above it. */
  corner: Surface;
}

/** A border for a field of the same design and seed. */
export function carpetBorder(design: CarpetDesign, seed: number, kind: CarpetKind): CarpetBorder {
  const dyes = dyesOf(seed);
  const isRunner = kind === 'Runner';
  const wide = Math.round(CARPET_BORDER[kind] * PER_UNIT);
  const rng = createRng(deriveSeed(seed, `${design} border`));
  const bandAt = (d: number) => ((d - BAND.from) / (BAND.to - BAND.from)) * 2 - 1;
  const strip = (label: string, accent: Colour) => weave(BORDER_LONG, wide, true, deriveSeed(seed, `${design} border ${label}`), (x, y) =>
    stripes(y / wide, dyes, isRunner) ?? BORDER_PATTERNS[design]((x / BORDER_LONG) * 2 - 1, bandAt(y / wide), dyes, accent));

  const edges = strip('edges', dyes.accents[0]);
  // The same read backwards, to the pixel: so it carries on into a corner at either end, whichever way it runs.
  for (let y = 0; y < wide; y++) {
    for (let x = 0; x < BORDER_LONG / 2; x++) {
      const [from, to] = [y * BORDER_LONG + x, (y + 1) * BORDER_LONG - 1 - x];
      for (let c = 0; c < 3; c++) edges.colour[to * 4 + c] = edges.colour[from * 4 + c];
      edges.relief[to] = edges.relief[from];
    }
  }
  const versions = Array.from({ length: BORDER_VERSIONS }, (_, k) => withEdgesOf(edges, strip(String(k), pick(dyes.accents, rng())), 5, 'left and right'));

  // The two strips carry on to meet along the corner's diagonal, and a square with a star of its own covers the band where they do.
  const block = weave(wide, wide, false, deriveSeed(seed, `${design} corner`), (x, y) => {
    const [a, b] = [bandAt(x / wide), bandAt(y / wide)];
    if (Math.max(Math.abs(a), Math.abs(b)) > 0.86) return dyes.figure;
    const rose = flower(a / 0.74, b / 0.74, 8, 0);
    return rose < 0.3 ? dyes.figure : rose < 0.85 ? dyes.accents[0] : rose < 1 ? dyes.dark : dyes.ground;
  });
  const corner = createSurface(wide, wide, wide / PER_UNIT, { tiles: false, roughness: 1 });
  for (let y = 0; y < wide; y++) {
    for (let x = 0; x < wide; x++) {
      const isBlock = Math.min(x, y) / wide >= BAND.from && Math.max(x, y) / wide < BAND.to;
      const [source, from] = isBlock ? [block, Math.min(x, y) * wide + Math.max(x, y)] : [edges, Math.min(x, y) * BORDER_LONG + wrap(Math.max(x, y) - wide, BORDER_LONG)];
      const to = y * wide + x;
      for (let c = 0; c < 3; c++) corner.colour[to * 4 + c] = source.colour[from * 4 + c];
      corner.relief[to] = source.relief[from];
    }
  }
  return { strip: sheetOf(versions, BORDER_VERSIONS), corner };
}
