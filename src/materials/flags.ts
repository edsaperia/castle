import { createRng } from '../rng';
import { metres } from '../scale';
import { brushwork } from './brushwork';
import { houseOf, type HouseName } from '../houses';
import { BEAST_SIZE, HOUSE_ARMS } from './houseArms';
import { deeper } from './livery';
import { FIGURES, HERALDIC_COLOURS, HERALDIC_METALS, type Figure } from './heraldry';
import { deriveSeed, noiseField } from './noise';
import { createSurface, mix, pick, setPixel, type Colour, type Surface } from './surface';

/** How a cloth's field is divided between its two colours. Each runs on down a banner of any length. */
const DIVISIONS = ['plain', 'halves', 'stripe'] as const;
/** A named house's: a stripe down each side of a banner or a shield, and bars at the end of a flag, as its guards are striped. */
type Division = (typeof DIVISIONS)[number] | 'sides';
/** How the foot of a banner is cut. */
export const TAILS = ['forked', 'pointed', 'three points'] as const;
export type Tail = (typeof TAILS)[number];

/** One house's arms, which all its cloths carry. */
export interface Arms {
  field: Colour;
  second: Colour;
  metal: Colour;
  figure: Figure;
  division: Division;
  tail: Tail;
}

/** The houses whose cloths fly over a castle: its own first, and then its guests'. No two have the same field. */
export const HOUSES = 3;
/** A beast's picture as a figure: its dots, smoothed between. */
function beastFigure(bits: string): Figure {
  const bytes = Uint8Array.from(atob(bits), (one) => one.charCodeAt(0));
  const dot = (column: number, row: number) => (column < 0 || row < 0 || column >= BEAST_SIZE || row >= BEAST_SIZE ? 0 : (bytes[(row * BEAST_SIZE + column) >> 3] >> (7 - ((row * BEAST_SIZE + column) & 7))) & 1);
  return (x, y) => {
    const [across, down] = [((x / 1.04 + 1) / 2) * BEAST_SIZE - 0.5, ((1 - y / 1.04) / 2) * BEAST_SIZE - 0.5];
    const [column, row] = [Math.floor(across), Math.floor(down)];
    const [u, v] = [across - column, down - row];
    return (dot(column, row) * (1 - u) + dot(column + 1, row) * u) * (1 - v) + (dot(column, row + 1) * (1 - u) + dot(column + 1, row + 1) * u) * v > 0.5;
  };
}

/** A house's beast, as a figure (#213). */
export const beastFigureOf = (house: HouseName): Figure => beastFigure(HOUSE_ARMS[house].beast);

/**
 * One of the three forms of a house's arms (#213): 0, the beast large with a stripe of the second colour down each side,
 * as its guards are striped; 1, the field in two tones with four small beasts; 2, the beast large on the plain field.
 */
export function liveryArms(house: HouseName, form: number): Arms {
  const { field, second, metal, beast } = HOUSE_ARMS[house];
  const one = beastFigure(beast);
  if (form % HOUSES === 1) {
    const many: Figure = (x, y) => one((x - Math.sign(x) * 0.5) / 0.46, (y - Math.sign(y) * 0.5) / 0.46);
    return { field, second: deeper(field, 0.8), metal, figure: many, division: 'stripe', tail: 'forked' };
  }
  return { field, second, metal, figure: one, division: form % HOUSES === 0 ? 'sides' : 'plain', tail: 'forked' };
}

export function housesOf(seed: number): Arms[] {
  const rng = createRng(deriveSeed(seed, 'houses'));
  const arms: Arms[] = [];
  for (let house = 0; house < HOUSES; house++) {
    const field = pick(HERALDIC_COLOURS.filter((colour) => arms.every((other) => other.field !== colour)), rng());
    arms.push({
      field,
      second: pick(HERALDIC_COLOURS.filter((colour) => colour !== field), rng()),
      metal: pick(HERALDIC_METALS, rng()),
      figure: pick(FIGURES.filter((figure) => arms.every((other) => other.figure !== figure)), rng()),
      division: pick(DIVISIONS, rng()),
      tail: pick(TAILS, rng()),
    });
  }
  // A castle that is somebody's carries their arms alone, in three forms so that it is not one picture everywhere (#213):
  // the beast large with a stripe of the second colour down each side; the field in two tones with four small beasts; and
  // the beast large on the plain field. Each keeps the tail it would have had.
  const house = houseOf(seed);
  return house ? arms.map(({ tail }, form) => ({ ...liveryArms(house, form), tail })) : arms;
}

/** How high the cut edge of a banner's tail is, -1 to 1 up the tail, at a place -1 to 1 across it. */
export function tailEdge(tail: Tail, across: number): number {
  const x = Math.abs(across);
  if (tail === 'forked') return -1 + 0.8 * (1 - x);
  if (tail === 'pointed') return -1 + 0.8 * x;
  // Three points, at the middle and two thirds of the way to each side.
  return -1 + 0.4 * Math.abs(((x * 1.5 + 0.5) % 1) - 0.5) * 2;
}

export type ClothPicture = 'head' | 'middle' | 'other middle' | 'tail' | 'flag' | 'pennant';
/** A part of the sheet, as texture coordinates: left, bottom, width and height. */
export type PictureBox = readonly [number, number, number, number];

/** What cloth fades towards. */
const FADED: Colour = [150, 130, 104];
/** A banner's square, in pixels. The sheet is four of these each way. */
const UNIT = 160;
const SIZE = UNIT * 4;
const FLAG = { width: UNIT, height: 106 };
const PENNANT = { width: UNIT, height: 44 };
const SWATCH = UNIT / 2;
/** A cloth's picture is used up to this many pixels from its edge, so that nothing beside it on the sheet shows. */
const MARGIN = 2;
const BANNER_PARTS = ['head', 'middle', 'other middle', 'tail'] as const;

const whole = (picture: ClothPicture, house: number): PictureBox => {
  const part = BANNER_PARTS.findIndex((name) => name === picture);
  if (part >= 0) return [house * UNIT, (3 - part) * UNIT, UNIT, UNIT];
  const below = house * (FLAG.height + PENNANT.height);
  return picture === 'flag' ? [HOUSES * UNIT, below, FLAG.width, FLAG.height] : [HOUSES * UNIT, below + FLAG.height, PENNANT.width, PENNANT.height];
};

/** Where a picture of a house is on the sheet of a castle's cloths. */
export function pictureBox(picture: ClothPicture, house: number): PictureBox {
  const [left, bottom, width, height] = whole(picture, house);
  return [(left + MARGIN) / SIZE, (bottom + MARGIN) / SIZE, (width - 2 * MARGIN) / SIZE, (height - 2 * MARGIN) / SIZE];
}
/** The middle of a patch of plain gilding or wood on the sheet, for rods and poles. */
export const swatch = (of: 'gilding' | 'wood'): readonly [number, number] => [(HOUSES * UNIT + SWATCH * (of === 'gilding' ? 0.5 : 1.5)) / SIZE, (SIZE - SWATCH / 2) / SIZE];

/** Paints one picture: `x` and `y` go from -1 to 1 across and up it. */
function painterOf(picture: ClothPicture, { field, second, metal, figure, division, tail }: Arms): (x: number, y: number) => Colour {
  const on = (x: number, y: number, size: number) => figure(x / size, y / size);
  if (picture === 'flag') {
    // The beast by the pole, and bars at the end.
    if (division === 'sides') return (x, y) => (Math.abs(x) > 0.95 || Math.abs(y) > 0.92 || on((x + 0.36) * 1.5, y, 0.78) ? metal : x > 0.3 && Math.floor((y + 1) * 2.5) % 2 === 1 ? second : field);
    const divided = { plain: () => false, halves: (x: number) => x > 0, stripe: (x: number) => Math.abs(x) < 0.42 }[division];
    // Half as long again as it is high.
    return (x, y) => (Math.abs(x) > 0.95 || Math.abs(y) > 0.92 || on(x * 1.5, y, 0.72) ? metal : divided(x) ? second : field);
  }
  if (picture === 'pennant') {
    // The figure by the pole, and then stripes to the end. Its picture is not tapered: its shape is.
    const long = 6.25;
    return (x, y) => {
      const along = (x + 1) * long;
      if (Math.abs(y) > 0.86) return metal;
      if (along < 2.4) return on(along - 1.2, y, 0.8) ? metal : field;
      return along < 2.55 || Math.abs(y) < 0.1 ? metal : y > 0 ? field : second;
    };
  }
  const isDivided = { plain: () => false, halves: (x: number) => x > 0, stripe: (x: number) => Math.abs(x) < 0.34, sides: (x: number) => Math.abs(x) > 0.7 }[division];
  const isPainted = {
    head: (x: number, y: number) => y > 0.93 || on(x, y + 0.02, 0.68),
    middle: (x: number, y: number) => on(x, y, 0.5),
    'other middle': (x: number, y: number) => on(Math.abs(x) - 0.42, Math.abs(y) - 0.48, 0.26) || on(x, y, 0.26),
    tail: (x: number, y: number) => y < tailEdge(tail, x) + 0.13 || on(x, y - 0.42, 0.42),
  }[picture];
  return (x, y) => {
    const side = Math.abs(x);
    if (side > 0.92 || (side > 0.82 && side < 0.86) || isPainted(x, y)) return metal;
    return isDivided(x) ? second : field;
  };
}

/**
 * Every cloth of a castle on one sheet, so that they can all be drawn at once: for each house a banner's head, two
 * middles and tail, a flag and a pennant, and patches of gilding and wood for their poles.
 */
export function clothSheet(seed: number, houses: readonly Arms[] = housesOf(seed)): Surface {
  const surface = createSurface(SIZE, SIZE, metres(1), { tiles: false, roughness: 1 });
  const fade = noiseField(SIZE, SIZE, deriveSeed(seed, 'flag fade'), { cells: [12, 12], octaves: 2 });
  // Which of the arms' colours each pixel is in, so that no stroke carries one over the edge of another.
  const colours: Colour[] = [];
  const regions = new Int32Array(SIZE * SIZE).fill(-1);
  const paint = ([left, bottom, width, height]: PictureBox, colourAt: (x: number, y: number) => Colour) => {
    for (let row = 0; row < height; row++) {
      for (let column = 0; column < width; column++) {
        const i = (bottom + row) * SIZE + left + column;
        const colour = colourAt(((column + 0.5) / width) * 2 - 1, ((row + 0.5) / height) * 2 - 1);
        let region = colours.indexOf(colour);
        if (region < 0) region = colours.push(colour) - 1;
        regions[i] = region;
        setPixel(surface.colour, i, mix(colour, FADED, fade[i] * 0.2), (column + row) % 2 ? 1.04 : 0.98);
      }
    }
  };
  houses.forEach((arms, house) => {
    for (const picture of [...BANNER_PARTS, 'flag', 'pennant'] as const) paint(whole(picture, house), painterOf(picture, arms));
  });
  brushwork(surface, deriveSeed(seed, 'flag brushwork'), { stroke: 6, strength: 0.45, broken: 0.7 }, regions);
  paint([HOUSES * UNIT, SIZE - SWATCH, SWATCH, SWATCH], () => HERALDIC_METALS[0]);
  paint([HOUSES * UNIT + SWATCH, SIZE - SWATCH, SWATCH, SWATCH], () => [96, 70, 48]);
  return surface;
}
