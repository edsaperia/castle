import type { Swatch } from './arms';
import { brushwork } from './brushwork';
import type { PictureBox } from './flags';
import { fleurDeLis, quatrefoil } from './heraldry';
import { deriveSeed, hash01, noiseField, smoothstep } from './noise';
import { metres } from '../scale';
import { createSurface, mix, setPixel, type Colour, type Surface } from './surface';

/** What furniture is made of and what is on it: each a patch of one sheet, so many units wide and high. */
const PATCHES = {
  globe: [4, 2], oak: [2, 2], walnut: [2, 2], stone: [2, 2], carved: [2, 2],
  'red velvet': [2, 2], 'blue velvet': [2, 2], 'green velvet': [2, 2],
  'red quilt': [2, 2], 'blue quilt': [2, 2], 'green quilt': [2, 2],
  chessboard: [2, 2], mirror: [2, 2], water: [2, 2], copper: [2, 2], screen: [2, 2], straw: [2, 2],
  // A poor house's (#213), in what space the sheet had left, so that no other picture moves.
  pine: [2, 2], homespun: [2, 2], 'patched quilt': [2, 2], 'drawing of the house': [2, 2], 'drawing of the family': [2, 2],
  books: [2, 1], linen: [1, 1], iron: [1, 1], gilding: [1, 1], pewter: [1, 1], leather: [1, 1], page: [1, 1], felt: [1, 1], china: [1, 1],
  ivory: [1, 1], ebony: [1, 1], wax: [1, 1], hearts: [1, 1], spades: [1, 1], 'card back': [1, 1], glass: [1, 1],
  sacking: [1, 1], rope: [1, 1], bark: [1, 1], 'cut wood': [1, 1], bread: [1, 1], onion: [1, 1], herbs: [1, 1], apple: [1, 1], cabbage: [1, 1], soot: [1, 1], meat: [1, 1], map: [1, 1],
  clay: [1, 1], 'turned wood': [1, 1], wool: [1, 1],
} as const satisfies Record<string, readonly [number, number]>;
export type FurnitureStuff = keyof typeof PATCHES;
export const FURNITURE_STUFFS = Object.keys(PATCHES) as FurnitureStuff[];

const UNIT = 64;
const ACROSS = 16;
/** A picture is used up to this many pixels from its edge, so that nothing beside it on the sheet shows. */
const MARGIN = 3;

/** Where each patch is, in units: laid in rows, the tall ones first, in the order above. */
const PLACES = (() => {
  const places = new Map<FurnitureStuff, readonly [number, number]>();
  let [x, y, high] = [0, 0, 0];
  for (const name of FURNITURE_STUFFS) {
    const [width, height] = PATCHES[name];
    if (x + width > ACROSS || (high && height < high)) [x, y, high] = [0, y + high, 0];
    places.set(name, [x, y]);
    [x, high] = [x + width, Math.max(high, height)];
  }
  return { places, up: y + high };
})();
const [WIDTH, HEIGHT] = [ACROSS * UNIT, PLACES.up * UNIT];

export function furnitureBox(stuff: FurnitureStuff): PictureBox {
  const [[x, y], [width, height]] = [PLACES.places.get(stuff)!, PATCHES[stuff]];
  return [(x * UNIT + MARGIN) / WIDTH, (y * UNIT + MARGIN) / HEIGHT, (width * UNIT - 2 * MARGIN) / WIDTH, (height * UNIT - 2 * MARGIN) / HEIGHT];
}

/** One colour of a picture, and how light it is there. No brush stroke carries one colour object into another. */
type Painted = readonly [Colour, number];
/** `x` and `y` go from 0 to 1 across and up a patch, and `wear` is slow noise from 0 to 1. */
type Painter = (x: number, y: number, wear: number) => Painted;

const GOLD: Colour = [196, 154, 72];
const INK: Colour = [66, 52, 44];
const PAPER: Colour = [226, 212, 176];
const RED: Colour = [150, 30, 34];
const plain = (colour: Colour, rough = 0.3): Painter => (_x, _y, wear) => [colour, 1 - rough / 2 + rough * wear];
const cell = (x: number, count: number) => ((x * count) % 1) * 2 - 1;

/** Velvet hangings: soft upright folds, with gold flowers in rows. */
const velvet = (colour: Colour): Painter => {
  const figure = mix(colour, GOLD, 0.62);
  return (x, y, wear) => {
    const row = Math.floor(y * 6);
    const isFigure = fleurDeLis(cell(x + (row % 2) / 12, 6) / 0.62, cell(y, 6) / 0.62);
    return [isFigure ? figure : colour, 0.86 + 0.26 * wear];
  };
};

/** A quilted cover: lozenges, light in the middle and dark at the stitching, with a border. */
const quilt = (colour: Colour): Painter => {
  const [border, figure] = [mix(colour, [230, 214, 180], 0.55), mix(colour, GOLD, 0.7)];
  return (x, y, wear) => {
    if (Math.min(x, 1 - x, y, 1 - y) < 0.07) return [border, 0.86 + 0.2 * wear];
    const [a, b] = [cell(x + y + 1, 4), cell(x - y + 1, 4)];
    const light = 0.72 + 0.36 * (1 - Math.max(Math.abs(a), Math.abs(b)) ** 3);
    return [Math.hypot(a, b) < 0.3 ? figure : colour, light * (0.92 + 0.16 * wear)];
  };
};

const SEA: Colour = [92, 128, 132];
const LAND: Colour = [186, 156, 98];
const LINE: Colour = [120, 104, 80];
/** Shores nobody knows: lands where slow waves add up, the same at both ends so that they meet round the globe. */
const globe: Painter = (x, y, wear) => {
  const turn = x * Math.PI * 2;
  const height = Math.sin(turn * 2 + 3.2 * Math.sin(y * 5.1)) * 0.5 + Math.sin(turn * 3 - y * 9) * 0.32 + Math.sin(turn + y * 15) * 0.3 + (wear - 0.5) * 0.9 * Math.sin(x * Math.PI);
  if (Math.abs(cell(x, 12)) > 0.965 || Math.abs(cell(y, 6)) > 0.965) return [LINE, 1];
  return height > 0.22 ? [LAND, 0.86 + 0.24 * wear] : [SEA, 0.84 + 0.24 * wear];
};

/** The globe's picture by itself, as the sheet has it near enough, for one that is spinning. */
export function globePicture(seed: number): Surface {
  const [wide, high] = [PATCHES.globe[0] * UNIT, PATCHES.globe[1] * UNIT];
  const surface = createSurface(wide, high, metres(1), { tiles: false, roughness: 0.7 });
  const wear = noiseField(wide, high, deriveSeed(seed, 'furniture wear'), { cells: [10, 5], octaves: 3 });
  for (let i = 0; i < wide * high; i++) setPixel(surface.colour, i, ...globe(((i % wide) + 0.5) / wide, (Math.floor(i / wide) + 0.5) / high, wear[i]));
  return surface;
}

const LIGHT_SQUARE: Colour = [214, 192, 146];
const DARK_SQUARE: Colour = [74, 48, 36];
const chessboard: Painter = (x, y, wear) => {
  if (Math.min(x, 1 - x, y, 1 - y) < 0.06) return [DARK_SQUARE, 1.15];
  const [column, row] = [x, y].map((at) => Math.floor(((at - 0.06) / 0.88) * 8));
  return [(column + row) % 2 ? LIGHT_SQUARE : DARK_SQUARE, 0.88 + 0.2 * wear];
};

const SPINES: readonly Colour[] = [[112, 40, 36], [52, 66, 92], [70, 84, 56], [120, 84, 50], [62, 44, 40]];
const books: Painter = (x, y, wear) => {
  const place = x * 13;
  const k = Math.floor(place);
  const tall = 0.8 + 0.2 * hash01(k, 11);
  if (y > tall || Math.abs((place % 1) - 0.5) > 0.46) return [INK, 0.4];
  if (Math.abs(y / tall - 0.78) < 0.035 || Math.abs(y / tall - 0.2) < 0.035) return [GOLD, 1];
  return [SPINES[Math.floor(hash01(k, 5) * SPINES.length)], (1.15 - Math.abs((place % 1) - 0.5) * 0.9) * (0.9 + 0.2 * wear)];
};

const MARGINS: Painter = (x, y) => {
  const row = y * 11;
  const isLine = x > 0.14 && x < 0.86 - 0.3 * hash01(Math.floor(row), 3) * (Math.floor(row) % 4 === 0 ? 1 : 0.2) && y > 0.1 && y < 0.9 && row % 1 > 0.36 && row % 1 < 0.6;
  return isLine && hash01(Math.floor(x * 40), Math.floor(row)) > 0.16 ? [INK, 1.2] : [PAPER, 1];
};

/** A mirror shows a pale room it cannot really see: light from one side, and a band of sheen across it. */
const mirror: Painter = (x, y, wear) => [[150, 164, 170], 0.66 + 0.34 * y + 0.34 * Math.exp(-(((x - y * 0.5 - 0.22) / 0.12) ** 2)) + 0.12 * wear];

const CARVED: Colour = [112, 74, 46];
/** A carved panel: two pointed arches under a rose, cut into a frame. */
const carved: Painter = (x, y, wear) => {
  const [a, b] = [Math.abs(cell(x, 2)), y];
  const isFrame = Math.min(x, 1 - x, y, 1 - y) < 0.07;
  const inArch = b > 0.1 && a < 0.78 && (b < 0.45 || (a + 0.78) ** 2 + ((b - 0.45) * 2) ** 2 < 1.56 ** 2 * 0.98);
  const edge = inArch && (a > 0.66 || (b > 0.45 && (a + 0.78) ** 2 + ((b - 0.45) * 2) ** 2 > 1.44 ** 2));
  const rose = quatrefoil((x - 0.5) / 0.15, (y - 0.82) / 0.15);
  return [CARVED, (isFrame || rose ? 1.25 : edge ? 1.45 : inArch ? 0.62 : 0.95) * (0.9 + 0.2 * wear)];
};

const COPPER: Colour = [186, 104, 62];
const copper: Painter = (x, _y, wear) => [COPPER, 0.66 + 0.5 * Math.exp(-(((x - 0.3) / 0.16) ** 2)) + 0.18 * Math.exp(-(((x - 0.82) / 0.1) ** 2)) + 0.18 * wear];
const pewter: Painter = (x, _y, wear) => [[158, 162, 162], 0.7 + 0.45 * Math.exp(-(((x - 0.3) / 0.16) ** 2)) + 0.16 * wear];

/** Water in a tub: green and clear, with a few rings of light. */
const water: Painter = (x, y, wear) => {
  const out = Math.hypot(x - 0.42, y - 0.56);
  return [[104, 146, 142], 0.84 + 0.2 * smoothstep(0.55, 0.95, Math.sin(out * 42)) * (1 - out) + 0.24 * wear];
};

const CREAM: Colour = [222, 208, 174];
const LEAF: Colour = [74, 98, 66];
const BLOOM: Colour = [168, 64, 54];
/** A folding screen's cloth: a branch climbing a pale ground, in flower. */
const screen: Painter = (x, y, wear) => {
  const stem = 0.5 + 0.2 * Math.sin(y * 7.5) + 0.05 * Math.sin(y * 19);
  if (Math.min(x, 1 - x, y, 1 - y) < 0.05) return [GOLD, 0.9 + 0.2 * wear];
  const row = Math.floor(y * 7);
  const side = row % 2 ? 1 : -1;
  const [fx, fy] = [0.5 + 0.2 * Math.sin(((row + 0.5) / 7) * 7.5) + side * 0.17, (row + 0.5) / 7];
  if (quatrefoil((x - fx) / 0.085, (y - fy) / 0.085)) return [BLOOM, 0.95 + 0.2 * wear];
  if (Math.abs(x - stem) < 0.014 || (Math.abs(y - fy - (x - fx) * side * 0.3) < 0.01 && (x - stem) * side > 0 && (fx - x) * side > 0)) return [LEAF, 0.8];
  if (Math.hypot((x - fx + side * 0.24) / 0.09, (y - fy + 0.03) / 0.035) < 1) return [LEAF, 1.1];
  return [CREAM, 0.9 + 0.16 * wear];
};

const CHINA: Colour = [226, 226, 218];
const COBALT: Colour = [56, 84, 140];
const china: Painter = (x, y) => (Math.abs(y - 0.9) < 0.03 || Math.abs(y - 0.12) < 0.03 || (y > 0.35 && y < 0.7 && quatrefoil(cell(x, 3) / 0.7, (y - 0.525) / 0.17)) ? [COBALT, 1] : [CHINA, 1.02 - 0.24 * Math.abs(x - 0.4)]);

const heart = (x: number, y: number) => Math.hypot(Math.abs(x) - 0.4, y - 0.3) < 0.46 || (y < 0.36 && y > -0.95 && Math.abs(x) < 0.82 * ((y + 0.95) / 1.31));
const spade = (x: number, y: number) => heart(x, -y + 0.1) || (y < -0.2 && y > -0.95 && Math.abs(x) < 0.12 - y * 0.1);
/** A playing card's face with five of its suit on it. */
const card = (suit: (x: number, y: number) => boolean, colour: Colour): Painter => (x, y) => {
  const isOn = [[0.28, 0.76], [0.72, 0.76], [0.5, 0.5], [0.28, 0.24], [0.72, 0.24]].some(([sx, sy]) => suit((x - sx) / 0.15, (y - sy) / 0.11));
  return [isOn ? colour : PAPER, isOn ? 1 : 1.08];
};
const cardBack: Painter = (x, y) => (Math.min(x, 1 - x, y, 1 - y) < 0.1 ? [PAPER, 1] : Math.abs(cell(x + y, 5)) > 0.7 || Math.abs(cell(x - y + 1, 5)) > 0.7 ? [PAPER, 0.95] : [RED, 1]);

const STRAW: Colour = [196, 162, 88];
const STRAW_DARK: Colour = [150, 116, 60];
const STRAW_LIGHT: Colour = [224, 198, 130];
/** Straw: short strokes laid across each other, some pale and some in the shade of others. */
const straw: Painter = (x, y, wear) => {
  for (let layer = 0; layer < 3; layer++) {
    const turn = layer * 1.1 + 0.4;
    const [along, across] = [x * Math.cos(turn) + y * Math.sin(turn) + 2, y * Math.cos(turn) - x * Math.sin(turn) + 2];
    const row = Math.floor(across * 36);
    const place = along * 6 + hash01(row, layer) * 3;
    if (hash01(row * 7 + Math.floor(place), layer + 20) > 0.45 && Math.abs((across * 36) % 1 - 0.5) < 0.36 && place % 1 < 0.86) return [layer === 1 ? STRAW : STRAW_LIGHT, 0.78 + 0.3 * hash01(row, layer + 40) + 0.12 * wear];
  }
  return [STRAW_DARK, 0.8 + 0.3 * wear];
};
const SACKING: Colour = [172, 142, 98];
const SACKING_DARK: Colour = [158, 129, 87];
const sacking: Painter = (x, y, wear) => [(Math.floor(x * 29) + Math.floor(y * 29)) % 2 ? SACKING : SACKING_DARK, 0.92 + 0.24 * wear];
const ROPE: Colour = [176, 144, 92];
/** Twisted strands, slanting across. */
const rope: Painter = (x, y, wear) => [ROPE, 0.62 + 0.5 * Math.abs(Math.sin((x + y * 2) * Math.PI * 4)) + 0.12 * wear];
const BARK: Colour = [96, 74, 56];
const bark: Painter = (x, y, wear) => [BARK, 0.6 + 0.4 * Math.abs(Math.sin(x * 26 + 3 * Math.sin(y * 9))) + 0.3 * wear];
const CUT: Colour = [200, 162, 108];
const RING: Colour = [156, 112, 68];
/** The end of a log: rings round its middle, and a split. */
const cutWood: Painter = (x, y, wear) => {
  const out = Math.hypot(x - 0.47, y - 0.52);
  if (out > 0.46) return [BARK, 0.8];
  return [Math.sin(out * 60) > 0.55 || (Math.abs(x - 0.47) < 0.012 && y > 0.5) ? RING : CUT, 0.88 + 0.2 * wear];
};
const CRUST: Colour = [178, 116, 58];
const FLOURED: Colour = [222, 190, 142];
const bread: Painter = (x, y, wear) => [Math.abs(cell(y + x * 0.25, 4)) > 0.8 ? FLOURED : CRUST, 0.86 + 0.3 * wear];
const ONION: Colour = [196, 138, 74];
const onion: Painter = (x, _y, wear) => [ONION, 0.8 + 0.22 * Math.abs(Math.sin(x * 30)) + 0.2 * wear];
const HERB: Colour = [92, 112, 64];
const HERB_DARK: Colour = [60, 76, 44];
const herbs: Painter = (x, y, wear) => [Math.sin(x * 41 + 4 * Math.sin(y * 13)) > 0.1 ? HERB : HERB_DARK, 0.84 + 0.36 * wear];
const APPLE: Colour = [164, 52, 40];
const APPLE_GREEN: Colour = [150, 146, 64];
const apple: Painter = (x, y, wear) => [Math.sin(x * 6.3) + y * 0.8 > 0.75 ? APPLE_GREEN : APPLE, 0.88 + 0.26 * wear];
const CABBAGE: Colour = [126, 152, 92];
const VEIN: Colour = [186, 200, 148];
const cabbage: Painter = (x, y, wear) => [Math.abs(cell(x + 0.12 * Math.sin(y * 9), 5)) > 0.86 ? VEIN : CABBAGE, 0.8 + 0.34 * wear];
const MEAT: Colour = [138, 72, 44];
const FAT: Colour = [202, 158, 112];
const meat: Painter = (x, y, wear) => [Math.sin(x * 14 + 5 * wear) > 0.72 ? FAT : MEAT, 0.8 + 0.34 * wear + 0.1 * y];
/** A chart of a coast, with its lines of course. */
const map: Painter = (x, y, wear) => {
  if (Math.min(x, 1 - x, y, 1 - y) < 0.04) return [LINE, 1];
  const shore = Math.sin(x * 7) * 0.12 + Math.sin(x * 17 + 1) * 0.05 + 0.45 - y;
  if (Math.abs(shore) < 0.014) return [INK, 1];
  if (Math.abs(cell(x + y, 3)) > 0.985 || Math.abs(cell(x - y + 1, 3)) > 0.985) return [RED, 1.2];
  return [shore > 0 ? LAND : PAPER, 0.94 + 0.14 * wear];
};

// What a poor house has (docs/FURNISHINGS.md, *A house's means*).
const PINE: Colour = [172, 134, 88];
const KNOT: Colour = [118, 82, 50];
/** Scrubbed pine: pale, its grain drawn out by the brush, and a knot here and there. */
const pine: Painter = (x, y, wear) => {
  const board = Math.floor(x * 4);
  for (let k = 0; k < 2; k++) {
    const [kx, ky] = [(board + 0.3 + 0.4 * hash01(board, k + 60)) / 4, hash01(board, k + 70)];
    if (Math.hypot((x - kx) / 0.022, (y - ky) / 0.035) < 1) return [KNOT, 0.9];
  }
  return [PINE, 0.78 + 0.16 * Math.sin(x * 74 + 2.4 * Math.sin(y * 5 + board)) + 0.26 * wear];
};
const HOMESPUN: Colour = [204, 188, 154];
const HOMESPUN_STRIPE: Colour = [146, 122, 94];
/** Undyed cloth, with a brown thread every so often. */
const homespun: Painter = (x, y, wear) => [Math.abs(cell(y, 5)) > 0.9 ? HOMESPUN_STRIPE : HOMESPUN, 0.82 + 0.14 * hash01(Math.floor(x * 46), 3) + 0.24 * wear];
const PATCHES_OF: readonly Colour[] = [[236, 222, 190], [172, 164, 150], [150, 120, 92], [222, 190, 120], [200, 184, 156], [184, 148, 106]];
const STITCH: Colour = [82, 66, 52];
/** A quilt of whatever there was: squares of undyed cloth, no two rows alike, with long stitches between them. */
const patchedQuilt: Painter = (x, y, wear) => {
  const row = Math.floor(y * 5);
  const across = x * 4 + 0.5 * hash01(row, 91);
  const column = Math.floor(across);
  if (Math.min(across % 1, 1 - (across % 1), (y * 5) % 1, 1 - ((y * 5) % 1)) < 0.05) return Math.floor((x + y) * 40) % 2 ? [STITCH, 1] : [PATCHES_OF[4], 0.7];
  return [PATCHES_OF[Math.floor(hash01(column * 7 + row, 92) * PATCHES_OF.length)], 0.86 + 0.24 * wear + 0.06 * Math.sin((across % 1) * Math.PI)];
};
const BOARD: Colour = [198, 184, 156];
const COAL: Colour = [54, 48, 46];
type Dot = readonly [number, number];
const nearLine = (x: number, y: number, points: readonly Dot[]): number => {
  let least = Infinity;
  for (let k = 1; k < points.length; k++) {
    const [[ax, ay], [bx, by]] = [points[k - 1], points[k]];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    least = Math.min(least, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return least;
};
const loop = (cx: number, cy: number, wide: number, high = wide): Dot[] => Array.from({ length: 13 }, (_, k) => [cx + wide * Math.sin((k / 12) * Math.PI * 2), cy + high * Math.cos((k / 12) * Math.PI * 2)]);
/** A mouse as a small child draws one: two large ears, two dots, a long nose, a triangle for a smock, and a tail. */
const mouseAt = (x: number, y: number, size: number): Dot[][] => {
  const at = (points: readonly Dot[]): Dot[] => points.map(([a, b]) => [x + a * size, y + b * size]);
  return [loop(x, y + size * 0.95, size * 0.28), loop(x - size * 0.3, y + size * 1.28, size * 0.2), loop(x + size * 0.3, y + size * 1.28, size * 0.2), at([[-0.1, 1], [-0.09, 1.02]]), at([[0.1, 1], [0.11, 1.02]]), at([[-0.12, 0.84], [0, 0.8], [0.13, 0.85]]),
    at([[0, 0.66], [-0.38, 0.1], [0.38, 0.1], [0, 0.66]]), at([[-0.3, 0.42], [-0.62, 0.55]]), at([[0.3, 0.42], [0.6, 0.62]]), at([[-0.14, 0.1], [-0.16, -0.1]]), at([[0.14, 0.1], [0.17, -0.1]]), at([[0.38, 0.12], [0.62, 0.06], [0.72, 0.24]])];
};
/** Charcoal on a scrap of pale board: thick where the child pressed, and smudged. */
const drawing = (lines: readonly (readonly Dot[])[]): Painter => (x, y, wear) => {
  let least = Infinity;
  for (const line of lines) least = Math.min(least, nearLine(x, y, line));
  if (least < 0.009 + 0.006 * wear) return [COAL, 0.9 + 0.4 * wear];
  return [BOARD, (least < 0.03 ? 0.84 : 1) * (0.86 + 0.2 * wear)];
};
/** The house: a wall with teeth, a tower with a flag, a door, a sun, and the wedge of cheese that everybody talks of. */
const HOUSE_DRAWN: readonly (readonly Dot[])[] = [
  [[0.1, 0.18], [0.1, 0.5], [0.17, 0.5], [0.17, 0.44], [0.24, 0.44], [0.24, 0.5], [0.31, 0.5], [0.31, 0.44], [0.38, 0.44]], [[0.38, 0.18], [0.37, 0.68], [0.5, 0.86], [0.61, 0.67], [0.6, 0.18]],
  [[0.6, 0.45], [0.67, 0.45], [0.67, 0.51], [0.74, 0.51], [0.74, 0.18]], [[0.5, 0.86], [0.5, 0.96], [0.62, 0.92], [0.5, 0.89]], [[0.05, 0.17], [0.95, 0.19]], [[0.44, 0.18], [0.44, 0.33], [0.49, 0.38], [0.54, 0.33], [0.54, 0.18]],
  loop(0.49, 0.57, 0.035), loop(0.85, 0.82, 0.07), [[0.85, 0.7], [0.85, 0.65]], [[0.75, 0.77], [0.7, 0.75]], [[0.77, 0.89], [0.72, 0.92]], [[0.8, 0.22], [0.95, 0.22], [0.95, 0.33], [0.8, 0.22]], loop(0.9, 0.255, 0.012),
];
const FAMILY_DRAWN: readonly (readonly Dot[])[] = [...mouseAt(0.24, 0.24, 0.34), ...mouseAt(0.55, 0.22, 0.27), ...mouseAt(0.82, 0.2, 0.18), [[0.04, 0.17], [0.96, 0.15]]];
const CLAY: Colour = [140, 88, 58];
const GLAZE: Colour = [176, 138, 92];
/** Brown clay, dipped in a paler glaze about its shoulder. */
const clay: Painter = (_x, y, wear) => [y > 0.62 && y < 0.9 ? GLAZE : CLAY, 0.84 + 0.3 * wear];
const TURNED: Colour = [164, 122, 78];
const turnedWood: Painter = (_x, y, wear) => [TURNED, 0.8 + 0.12 * Math.sin(y * 40) + 0.26 * wear];

const PAINTERS: Partial<Record<FurnitureStuff, Painter>> = {
  globe, chessboard, books, mirror, carved, copper, pewter, water, screen, china,
  'red velvet': velvet([128, 26, 34]), 'blue velvet': velvet([36, 56, 108]), 'green velvet': velvet([36, 78, 56]),
  'red quilt': quilt([140, 40, 42]), 'blue quilt': quilt([54, 78, 126]), 'green quilt': quilt([62, 100, 72]),
  linen: plain([222, 214, 194], 0.22), leather: plain([98, 60, 38], 0.5), felt: plain([44, 92, 64], 0.24), page: MARGINS,
  ivory: plain([228, 214, 180], 0.2), ebony: plain([48, 36, 34], 0.4), wax: plain([238, 226, 194], 0.1), glass: plain([70, 96, 74], 0.5),
  straw, sacking, rope, bark, 'cut wood': cutWood, bread, onion, herbs, apple, cabbage, meat, map, soot: plain([44, 38, 36], 0.5),
  pine, homespun, 'patched quilt': patchedQuilt, 'drawing of the house': drawing(HOUSE_DRAWN), 'drawing of the family': drawing(FAMILY_DRAWN), clay, 'turned wood': turnedWood, wool: plain([206, 192, 160], 0.3),
  hearts: card(heart, RED), spades: card(spade, INK), 'card back': cardBack,
};

/** The one sheet that every piece of furniture shows, the same in every castle. */
export function furnitureSheet(seed: number, from: Record<'oak' | 'stone' | 'iron' | 'gilding', Swatch>): Surface {
  const surface = createSurface(WIDTH, HEIGHT, metres(1), { tiles: false, roughness: 0.7 });
  const wear = noiseField(WIDTH, HEIGHT, deriveSeed(seed, 'furniture wear'), { cells: [40, Math.round((40 * HEIGHT) / WIDTH)], octaves: 3 });
  const regions = new Int32Array(WIDTH * HEIGHT).fill(-1);
  const colours: Colour[] = [];
  const eachPixel = (stuff: FurnitureStuff, paint: (i: number, column: number, row: number, width: number, height: number) => void) => {
    const [[left, bottom], [width, height]] = [PLACES.places.get(stuff)!, PATCHES[stuff]].map(([a, b]) => [a * UNIT, b * UNIT]);
    for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) paint((bottom + row) * WIDTH + left + column, column, row, width, height);
  };
  FURNITURE_STUFFS.forEach((stuff, patch) => {
    const painter = PAINTERS[stuff];
    if (!painter) return;
    // The colours start afresh for each patch, so that no stroke crosses from one patch to the next.
    colours.length = 0;
    eachPixel(stuff, (i, column, row, width, height) => {
      const [colour, light] = painter((column + 0.5) / width, (row + 0.5) / height, wear[i]);
      let region = colours.indexOf(colour);
      if (region < 0) region = colours.push(colour) - 1;
      regions[i] = patch * 1000 + region;
      setPixel(surface.colour, i, colour, light);
    });
  });
  brushwork(surface, deriveSeed(seed, 'furniture brushwork'), { stroke: 5, strength: 0.42, broken: 0.6 }, regions);
  // What the castle has already: its timber, light and stained dark, its stone, and its metals.
  for (const stuff of ['oak', 'walnut', 'stone', 'iron', 'gilding'] as const) {
    const { width: wide, pixels } = from[stuff === 'walnut' ? 'oak' : stuff];
    eachPixel(stuff, (i, column, row) => {
      const p = (row * 2 * wide + column * 2 + (stuff === 'walnut' ? wide / 2 : 0)) * 4;
      const colour: Colour = [pixels[p], pixels[p + 1], pixels[p + 2]];
      setPixel(surface.colour, i, stuff === 'walnut' ? [colour[0] * 0.66, colour[1] * 0.55, colour[2] * 0.52] : colour);
    });
  }
  return surface;
}
