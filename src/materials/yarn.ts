// The yarn that a house can afford (#213; Ed, 2026-12-29: "I think with Mousehold we can have carpets and tapestries but
// they're in loose cloth and in cream/grey/yellow/brown, as they can't afford nice dyes"). The richer houses have the
// carpets and tapestries that there are, dyed again (`livery.ts`); the poorest have a loose cloth of their own, painted here
// to the measures of the same sheets, so that the same shapes show it.
import type { Yarn } from '../castle/means';
import { CARPET_BORDER, CARPET_FIELD, type CarpetKind } from '../fitting';
import type { HouseName } from '../houses';
import { BORDER_VERSIONS, dyesOf, FIELD_VERSIONS, weave, type CarpetBorder, type Dyes } from './carpets';
import { liveryDyes } from './livery';
import { deriveSeed, hash01 } from './noise';
import { sheetOf, withEdgesOf, type Sheet } from './sheet';
import { mix, type Colour, type Surface } from './surface';

/** Wool as it comes off the sheep: cream, grey and brown, and a weak yellow out of onion skins. */
export const UNDYED = { cream: [246, 234, 204], grey: [190, 182, 168], brown: [158, 126, 94], yellow: [234, 202, 130], dark: [116, 94, 74] } as const satisfies Record<string, Colour>;
/** The one dye of a plain house: madder, gone dull. */
const MADDER: Colour = [142, 76, 50];
const FADED: Colour = [128, 112, 92];

/** The dyes of a cloth in the yarn that its house can afford: its livery's, or the library's own where it tells a story or is nobody's; but for the two that are too poor for one. */
export function clothDyesOf(seed: number, house: HouseName | undefined, yarn: Yarn | undefined): Dyes {
  if (yarn === 'undyed' || yarn === 'close') {
    const { cream, grey, brown, yellow, dark } = UNDYED;
    return { ground: yarn === 'close' ? MADDER : brown, second: brown, figure: cream, accents: [cream, grey, yellow], dark };
  }
  const own = house ? liveryDyes(house) : dyesOf(seed);
  if (yarn === undefined) return own;
  const as = (colour: Colour): Colour => {
    if (yarn === 'worn') return mix(colour, FADED, 0.36);
    const by = yarn === 'deep' ? 0.72 : 0.56;
    return [colour[0] * by, colour[1] * by, colour[2] * by];
  };
  // Gold thread stays bright.
  return { ground: as(own.ground), second: as(own.second), figure: yarn === 'worn' ? as(own.figure) : own.figure, accents: own.accents.map(as), dark: as(own.dark) };
}

export const isLoose = (yarn: Yarn | undefined): boolean => yarn === 'undyed';

/** So many pixels to a thread of loose cloth, twice a carpet's; and its pixels to a unit. */
const LOOSE = { perUnit: 256 / CARPET_FIELD / 2, thread: 4 } as const;
const [UNIT, PER_UNIT] = [CARPET_FIELD * LOOSE.perUnit, LOOSE.perUnit];
/** The stripes along a repeat, from its foot: how far each goes, and its yarn. Broad and pale, with a few thin dark ones, none quite even. */
const STRIPES: readonly (readonly [number, keyof typeof UNDYED])[] = [
  [0.3, 'cream'], [0.34, 'brown'], [0.4, 'cream'], [0.44, 'brown'], [0.62, 'cream'], [0.76, 'grey'], [0.82, 'cream'], [0.92, 'yellow'], [1, 'cream'],
];
const stripeAt = (v: number): Colour => UNDYED[STRIPES.find(([to]) => v < to)?.[1] ?? 'cream'];
/** No two threads are of one shade, and now and then one is a good deal thicker or paler. */
const spun = (colour: Colour, row: number, column: number, seed: number): Colour => {
  const light = 0.94 + 0.09 * hash01(row, seed) + 0.06 * (hash01(row * 31 + column, seed + 1) - 0.5) - (hash01(row, seed + 2) > 0.94 ? 0.09 : 0);
  return [colour[0] * light, colour[1] * light, colour[2] * light];
};

/** The field of a loose rug, or of a hanging: stripes across it, with a patch sewn on in two of its versions. */
export function looseField(seed: number, isPlain = false): Sheet {
  const version = (k: number): Surface => weave(UNIT, UNIT, true, deriveSeed(seed, `loose ${k}`), (x, y) => {
    const [u, v] = [x / UNIT, y / UNIT];
    const [row, column] = [Math.floor(y / LOOSE.thread), Math.floor(x / LOOSE.thread)];
    // Beaten down unevenly, so that no stripe runs quite straight.
    const slack = 0.012 * Math.sin(u * Math.PI * 2 + k) * Math.sin(v * Math.PI) ** 2;
    if (k === 2 || k === 5) {
      const [a, b] = [Math.abs(u - (k === 2 ? 0.44 : 0.58)) / 0.2, Math.abs(v - (k === 2 ? 0.55 : 0.4)) / 0.15];
      const edge = Math.max(a, b);
      if (edge < 0.8) return spun(UNDYED[k === 2 ? 'grey' : 'yellow'], column, row, seed + 7);
      // Big stitches round it.
      if (edge < 1) return Math.floor((a > b ? v : u) * 26) % 2 ? UNDYED.dark : spun(UNDYED[k === 2 ? 'grey' : 'yellow'], column, row, seed + 7);
    }
    return spun(isPlain ? (v > 0.88 || (v > 0.44 && v < 0.49) ? UNDYED.brown : UNDYED.cream) : stripeAt(v + slack), row, column, seed);
  }, LOOSE);
  const edges = version(0);
  return sheetOf(Array.from({ length: FIELD_VERSIONS }, (_, k) => withEdgesOf(edges, version(k + 1), 6)), 3);
}

/** Its edge has no pattern: a plain brown selvedge, and a dark thread to hold it. */
export function looseBorder(seed: number, kind: CarpetKind): CarpetBorder {
  const wide = Math.round(CARPET_BORDER[kind] * PER_UNIT);
  const at = (d: number, row: number, column: number) => (d > 0.72 && d < 0.84 ? UNDYED.brown : spun(d < 0.72 ? UNDYED.grey : UNDYED.cream, row, column, seed + 3));
  const strip = (k: number) => weave(UNIT / 2, wide, true, deriveSeed(seed, `loose edge ${k}`), (x, y) => at(y / wide, Math.floor(y / LOOSE.thread), Math.floor(x / LOOSE.thread)), LOOSE);
  const edges = strip(0);
  const corner = weave(wide, wide, false, deriveSeed(seed, 'loose corner'), (x, y) => at(Math.min(x, y) / wide, Math.floor(Math.min(x, y) / LOOSE.thread), Math.floor(Math.max(x, y) / LOOSE.thread)), LOOSE);
  return { strip: sheetOf(Array.from({ length: BORDER_VERSIONS }, (_, k) => withEdgesOf(edges, strip(k + 1), 4, 'left and right')), BORDER_VERSIONS), corner };
}
/** The bands of a loose stair runner, at a share of the way across it and along its picture. */
export function looseStair(across: number, along: number): Colour {
  const edge = Math.min(across, 1 - across);
  if (edge < 0.08) return UNDYED.dark;
  if (edge < 0.12) return UNDYED.cream;
  // Broad bands across the treads, dark enough to be seen on pale stone.
  return UNDYED[(['brown', 'yellow', 'brown', 'grey', 'brown', 'cream'] as const)[Math.floor((along % 1) * 6)]];
}
