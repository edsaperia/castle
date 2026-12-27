// The plant that grows on each house's castle, and its pictures: a sheet for a castle, as large as the ivy's and wisteria's
// (`climbers.ts`), whose place it takes. There is a column for each picture and a row for each season, so that the seasons
// change by moving the sheet and nothing else. `src/castle/housePlants.ts` grows them.
//
// They are told apart by outline first, for many are seen at night, and then by colour (docs/WEATHERING.md).
import type { HouseName } from '../houses';
import { createRng, type Rng } from '../rng';
import { CLIMBER_SEASONS, paintClimbers } from './climbers';
import type { Season } from '../sky/settings';
import type { Colour } from './surface';

export type HousePlant = 'roses' | 'creeper' | 'brambles' | 'wisteria' | 'honeysuckle' | 'old ivy' | 'vine';

/** The campaign's castles by who holds them. Any other castle has the mixture of ivy, wisteria and roses. */
const PLANTS: Readonly<Partial<Record<HouseName, HousePlant>>> = {
  crumb: 'roses', dangle: 'creeper', drool: 'brambles', honk: 'wisteria', scratch: 'honeysuckle', hoot: 'old ivy', swank: 'vine',
};
export const plantOf = (house: string | undefined): HousePlant | undefined => PLANTS[house as HouseName];

type Painter = (brush: Brush, season: Season) => void;
/** A picture, and how wide and high it is on a wall, in grid units. */
interface Tile { readonly size: readonly [wide: number, high: number]; readonly paint: Painter }

const TILE = 160;
const COLUMNS = 6;
const SEASONS = CLIMBER_SEASONS;
const WIDTH = TILE * COLUMNS;

/** Paints in one picture, with places and lengths in grid units, from its bottom left. */
class Brush {
  constructor(private readonly pixels: Uint8Array, private readonly column: number, private readonly row: number, readonly wide: number, readonly high: number, readonly rng: Rng) {}

  /** A dab, round or pointed at both ends, turned by `angle` and lighter towards its upper side. */
  dab(x: number, y: number, long: number, wide: number, angle: number, [r, g, b]: Colour, light: number, isRound = false) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const [across, up] = [TILE / this.wide, TILE / this.high];
    const reach = Math.max(long, wide);
    for (let py = Math.max(1, Math.floor((y - reach) * up)); py < Math.min(TILE - 1, (y + reach) * up); py++) {
      for (let px = Math.max(1, Math.floor((x - reach) * across)); px < Math.min(TILE - 1, (x + reach) * across); px++) {
        const [dx, dy] = [(px + 0.5) / across - x, (py + 0.5) / up - y];
        const [u, v] = [(dx * cos + dy * sin) / long, (dy * cos - dx * sin) / wide];
        if (isRound ? u * u + v * v > 1 : Math.abs(u) >= 1 || Math.abs(v) > 1 - u * u) continue;
        const shade = light * (0.94 + (0.12 * dy) / reach);
        this.pixels.set([Math.min(255, r * shade), Math.min(255, g * shade), Math.min(255, b * shade), 255], ((this.row * TILE + py) * WIDTH + this.column * TILE + px) * 4);
      }
    }
  }

  of<T>(items: readonly T[]): T { return items[Math.floor(this.rng() * items.length)]; }
  /** A number from one to another. */
  between(least: number, most: number): number { return least + (most - least) * this.rng(); }

  /** A stem that bends as it goes and thins to its end. Gives the places along it, with the way it goes there. */
  stem(x: number, y: number, angle: number, long: number, bend: number, thick: number, colour: Colour, light = 0.9): Spot[] {
    const steps = Math.max(2, Math.ceil(long / 0.022));
    const spots: Spot[] = [];
    for (let k = 0; k < steps; k++) {
      this.dab(x, y, 0.026, thick * (1 - (k / steps) * 0.55), angle, colour, light * (0.92 + 0.16 * this.rng()), true);
      spots.push([x, y, angle]);
      x += (Math.cos(angle) * long) / steps;
      y += (Math.sin(angle) * long) / steps;
      angle += bend / steps;
    }
    return spots;
  }
}
type Spot = readonly [x: number, y: number, angle: number];
type Palette = readonly Colour[];
type Year<T> = Readonly<Record<Season, T>>;

const DOWN = -Math.PI / 2;
const SNOW: Palette = [[236, 240, 246], [222, 229, 240], [246, 248, 250]];
const snowOn = (brush: Brush, x: number, y: number, wide: number) => brush.dab(x, y, wide, wide * 0.42, 0, brush.of(SNOW), 1, true);

/** Small leaves from one place, each so far round from the leaf's own way, and so long against its size. */
function leaflets(brush: Brush, x: number, y: number, size: number, angle: number, colour: Colour, light: number, parts: readonly (readonly [turn: number, long: number])[], broad: number) {
  // Its own shadow first, so that it stands out from the leaves behind it.
  for (const isShadow of [true, false]) {
    for (const [turn, long] of parts) {
      const [way, half] = [angle + turn, (size * long) / 2];
      brush.dab(x + Math.cos(way) * half + (isShadow ? 0.006 : 0), y + Math.sin(way) * half - (isShadow ? 0.01 : 0), half * 1.1, size * broad * long, way, colour, isShadow ? light * 0.5 : light * (1 + 0.1 * Math.sin(turn * 3)));
    }
  }
}
const FIVE_FINGERS = [[-1.5, 0.62], [1.5, 0.62], [-0.75, 0.88], [0.75, 0.88], [0, 1.05]] as const;
const THREE_LEAVES = [[-1.25, 0.85], [1.25, 0.85], [0, 1.05]] as const;
const IVY_LEAF = [[-1.1, 0.8], [1.1, 0.8], [0, 1.1]] as const;
const VINE_LEAF = [[-2.1, 0.66], [2.1, 0.66], [-1.05, 0.9], [1.05, 0.9], [0, 1]] as const;

// Climbing roses: long canes that a fan is made of, and sprays that go round a door.

const ROSE_LEAVES: Year<Palette> = {
  spring: [[122, 156, 72], [142, 172, 88], [150, 120, 76]], summer: [[74, 112, 56], [92, 130, 64], [62, 96, 50]],
  autumn: [[120, 118, 58], [150, 122, 58], [96, 104, 54]], winter: [],
};
const ROSES: Palette = [[206, 48, 82], [228, 92, 118], [178, 32, 64], [240, 146, 160]];
const HIP: Colour = [206, 58, 36];
const CANE: Year<Colour> = { spring: [108, 98, 58], summer: [98, 92, 54], autumn: [110, 84, 54], winter: [122, 86, 64] };

function rose(brush: Brush, x: number, y: number, size: number) {
  const colour = brush.of(ROSES);
  brush.dab(x + size * 0.12, y - size * 0.25, size, size, 0, colour, 0.5, true);
  brush.dab(x, y, size, size * 0.94, 0, colour, 0.92, true);
  for (let k = 0; k < 6; k++) {
    const [angle, away] = [k * 2.4, size * (0.66 - k * 0.1)];
    brush.dab(x + Math.cos(angle) * away, y + Math.sin(angle) * away, size * 0.44, size * 0.26, angle + 1.57, colour, k % 2 ? 1.18 : 0.78, true);
  }
}

function roseSpray(brush: Brush, season: Season, spots: readonly Spot[], thick: number) {
  const { rng } = brush;
  const leaves = ROSE_LEAVES[season];
  const inside = (x: number, y: number, size: number) => x > size && y > size && x < brush.wide - size && y < brush.high - size;
  for (const [x, y] of spots) {
    for (let k = 0; k < thick; k++) {
      const [px, py, turn, light, isOut] = [x + brush.between(-0.13, 0.13), y + brush.between(-0.1, 0.1), rng() * 6.3, brush.between(0.75, 1.15), rng() < (season === 'autumn' ? 0.65 : season === 'spring' ? 0.75 : 1)];
      if (leaves.length > 0 && isOut && inside(px, py, 0.05)) leaflets(brush, px, py, 0.066, turn, leaves[Math.floor(rng() * leaves.length)], light, THREE_LEAVES, 0.27);
    }
  }
  const many = Math.round(spots.length * { spring: 0.22, summer: 0.34, autumn: 0.28, winter: 0.2 }[season]);
  for (let k = 0; k < many; k++) {
    const [sx, sy] = spots[Math.floor((0.1 + 0.9 * rng()) * spots.length)];
    const [x, y] = [sx + brush.between(-0.1, 0.1), sy + brush.between(-0.08, 0.08)];
    if (!inside(x, y, 0.06)) continue;
    if (season === 'summer' || season === 'autumn' && k % 5 === 0) rose(brush, x, y, brush.between(0.036, 0.054));
    else if (season === 'spring') brush.dab(x, y, 0.022, 0.017, 1.4, ROSES[k % 4], 1, true);
    else {
      brush.dab(x, y, 0.017, 0.022, 0, HIP, 1, true);
      if (season === 'winter' && k % 2) snowOn(brush, sx, sy + 0.012, 0.028);
    }
  }
}

const roseCane: Painter = (brush, season) => {
  const main = brush.stem(brush.wide / 2, 0, Math.PI / 2 + brush.between(-0.08, 0.08), brush.high * 0.94, brush.between(-0.16, 0.16), 0.02, CANE[season]);
  const all = main.filter((_, i) => i > main.length * 0.1);
  for (let k = 0; k < 9; k++) {
    const [x, y, angle] = main[Math.floor(((k + 1.2) / 10.5) * main.length)];
    all.push(...brush.stem(x, y, angle + (k % 2 ? -1 : 1) * brush.between(0.5, 0.9), brush.between(0.24, 0.4), (k % 2 ? 1 : -1) * 0.5, 0.01, CANE[season]));
  }
  roseSpray(brush, season, all.filter((_, i) => i % 2 === 0), 1.6);
};
const roseBunch: Painter = (brush, season) => {
  const spots: Spot[] = [];
  for (let k = 0; k < 7; k++) spots.push(...brush.stem(brush.wide / 2, brush.high / 2, k * 0.9 + brush.rng() * 0.4, brush.wide * 0.38, brush.between(-0.6, 0.6), 0.01, CANE[season]));
  roseSpray(brush, season, spots, 2);
};

// Virginia creeper: flat sheets of leaves that hang one over the next like tiles, and runners from their edges.

const CREEPER_LEAVES: Year<Palette> = {
  spring: [[146, 160, 84], [166, 140, 84], [124, 150, 76]], summer: [[72, 112, 60], [92, 132, 70], [58, 96, 54]],
  autumn: [[200, 36, 30], [224, 64, 34], [172, 26, 34], [232, 98, 42], [146, 24, 38]], winter: [],
};
const CREEPER_STEM: Colour = [124, 96, 82];

/** `gaps` is the share of its leaves that is left out, more towards the picture's edges. */
const creeperSheet = (gaps: number): Painter => (brush, season) => {
  const { wide, high, rng } = brush;
  for (let k = 0; k < 9; k++) {
    let spot: Spot = [wide * brush.between(0.05, 0.95), high * brush.between(0, 0.25), Math.PI / 2 + brush.between(-0.9, 0.9)];
    for (let j = 0; j < 3; j++) spot = brush.stem(spot[0], spot[1], spot[2] + brush.between(-0.7, 0.7), high * 0.36, brush.between(-0.9, 0.9), 0.009, CREEPER_STEM).at(-1)!;
  }
  const [rows, columns] = [10, 10];
  // From the bottom, for each leaf lies over those below it.
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const [x, y] = [0.06 + ((i + (j % 2) / 2 + brush.between(0, 0.5)) / columns) * (wide - 0.12), ((j + 0.8 + brush.between(-0.3, 0.3)) / rows) * (high - 0.01)];
      const [size, turn, light, is, colour] = [brush.between(0.1, 0.135), brush.between(-0.4, 0.4), brush.between(0.78, 1.14), rng(), rng()];
      const edge = Math.max(Math.abs(x / wide - 0.5), Math.abs(y / high - 0.5)) * 2;
      if (is < gaps * (0.4 + 1.1 * edge * edge) || x < 0.05 || x > wide - 0.05 || y < 0.12) continue;
      const leaves = CREEPER_LEAVES[season];
      if (leaves.length > 0) leaflets(brush, x, y, size, DOWN + turn, leaves[Math.floor(colour * leaves.length)], light, FIVE_FINGERS, 0.2);
      else if (is > 0.9) for (let b = 0; b < 3; b++) brush.dab(x + b * 0.016, y - (b % 2) * 0.016, 0.011, 0.011, 0, [52, 48, 78], 1, true);
    }
  }
};
const creeperRunner: Painter = (brush, season) => {
  for (let k = 0; k < 3; k++) {
    const spots = brush.stem(brush.wide / 2 + (k - 1) * 0.05, 0, Math.PI / 2 + (k - 1) * 0.2, brush.high * brush.between(0.6, 0.94), brush.between(-0.4, 0.4), 0.009, CREEPER_STEM);
    const leaves = CREEPER_LEAVES[season];
    spots.forEach(([x, y, angle], i) => {
      if (i % 3 || i / spots.length > 0.97 || leaves.length === 0) return;
      const side = i % 2 ? -1 : 1;
      leaflets(brush, x + side * 0.02, y, 0.1 * (1 - (0.55 * i) / spots.length), angle + side * 1.9, brush.of(leaves), brush.between(0.85, 1.15), FIVE_FINGERS, 0.2);
    });
  }
};

// Brambles: a cane, of which an arch is made, and the thicket at its foot.

const BRAMBLE_LEAVES: Year<Palette> = {
  spring: [[128, 160, 78], [108, 142, 66], [146, 170, 92]], summer: [[80, 114, 60], [98, 130, 70], [66, 98, 54]],
  autumn: [[104, 112, 60], [150, 74, 52], [128, 54, 54], [122, 124, 66], [168, 104, 56]], winter: [[92, 82, 66], [100, 62, 62], [80, 90, 62]],
};
const BRAMBLE_CANE: Colour = [134, 60, 62];
const RIPE: Palette = [[40, 26, 50], [40, 26, 50], [54, 32, 62], [172, 36, 48]];

function blackberry(brush: Brush, x: number, y: number, size: number) {
  const colour = brush.of(RIPE);
  brush.dab(x, y, size, size * 1.1, 0, colour, 0.8, true);
  for (let k = 0; k < 6; k++) brush.dab(x + Math.cos(k * 1.05) * size * 0.55, y + Math.sin(k * 1.05) * size * 0.6, size * 0.33, size * 0.33, 0, colour, 1.2 + 0.4 * (k % 2), true);
  brush.dab(x - size * 0.3, y + size * 0.4, size * 0.16, size * 0.16, 0, [196, 186, 212], 1, true);
}

function brambleLeaves(brush: Brush, season: Season, spots: readonly Spot[], every: number, size: number) {
  const { rng } = brush;
  spots.forEach(([x, y, angle], i) => {
    if (i % every !== 0 || i < 2) return;
    const side = Math.floor(i / every) % 2 ? -1 : 1;
    const [turn, light, isOut, what] = [side * brush.between(0.9, 1.5), brush.between(0.8, 1.15), rng() < (season === 'winter' ? 0.42 : 1), rng()];
    const [px, py] = [x + Math.cos(angle + turn) * 0.05, y + Math.sin(angle + turn) * 0.05];
    if (isOut) leaflets(brush, px, py, size, angle + turn, brush.of(BRAMBLE_LEAVES[season]), light, THREE_LEAVES, 0.3);
    if (what > 0.6) return;
    const [bx, by] = [x - Math.cos(angle + turn) * 0.09, y - Math.sin(angle + turn) * 0.09];
    if (season === 'autumn') for (let k = 0; k < 4; k++) blackberry(brush, bx + brush.between(-0.05, 0.05), by + brush.between(-0.05, 0.05), brush.between(0.02, 0.027));
    if (season === 'summer' || season === 'spring' && what < 0.15) {
      for (let k = 0; k < 5; k++) brush.dab(bx + Math.cos(k * 1.26) * 0.02, by + Math.sin(k * 1.26) * 0.02, 0.018, 0.014, k * 1.26, [240, 222, 228], 1, true);
      brush.dab(bx, by, 0.009, 0.009, 0, [214, 200, 130], 1, true);
    }
    if (season === 'winter' && what < 0.3) snowOn(brush, x, y + 0.02, 0.035);
  });
}
const brambleCane: Painter = (brush, season) => {
  const spots = brush.stem(brush.wide / 2, 0, Math.PI / 2, brush.high * 0.96, 0, 0.019, BRAMBLE_CANE);
  spots.forEach(([x, y], i) => { if (i % 4 === 1) brush.dab(x + (i % 8 === 1 ? 0.024 : -0.024), y, 0.016, 0.006, i % 8 === 1 ? 0.4 : 2.7, BRAMBLE_CANE, 1.1); });
  brambleLeaves(brush, season, spots.slice(8), 3, 0.105);
};
const brambleThicket: Painter = (brush, season) => {
  for (let k = 0; k < 13; k++) {
    const way = k % 2 ? 1 : -1;
    // Each leaves the ground and goes over.
    const spots = brush.stem(brush.wide * brush.between(0.2, 0.8), 0, Math.PI / 2 - way * brush.between(0, 0.5), brush.between(0.6, 1.05), -way * brush.between(0.9, 2.2), 0.013, BRAMBLE_CANE, 0.85);
    brambleLeaves(brush, season, spots.filter(([x, y]) => x > 0.08 && x < brush.wide - 0.08 && y < brush.high - 0.08), 2, 0.1);
  }
};

// Wisteria: a length of its bough with what hangs from it, and its trunk.

const WISTERIA_LEAVES: Year<Palette> = {
  spring: [[152, 164, 88], [170, 172, 100], [140, 148, 80]], summer: [[102, 138, 66], [124, 158, 78], [88, 122, 58]],
  autumn: [[208, 170, 72], [192, 146, 60], [220, 190, 98]], winter: [],
};
const LILAC: Palette = [[168, 138, 214], [148, 114, 202], [190, 166, 228], [130, 98, 188]];
const OLD_WOOD: Colour = [142, 126, 106];

const wisteriaBough: Painter = (brush, season) => {
  const { wide, high, rng } = brush;
  for (let k = 0; k < 3; k++) brush.stem(0, high * (0.76 + 0.05 * k), brush.between(-0.12, 0.12), wide, brush.between(-0.2, 0.2), 0.024 - 0.006 * k, OLD_WOOD, 0.8 + 0.12 * k);
  for (let k = 0; k < 8; k++) brush.stem(wide * (0.06 + 0.12 * k), high * 0.8, DOWN + brush.between(-0.7, 0.7), brush.between(0.1, 0.26), brush.between(-0.4, 0.4), 0.007, OLD_WOOD);
  const leaves = WISTERIA_LEAVES[season];
  for (let k = 0; k < { spring: 26, summer: 58, autumn: 42, winter: 0 }[season]; k++) {
    // A leaf is a frond of small ones in pairs.
    const [x, y, angle, long, colour, light] = [wide * brush.between(0.05, 0.95), high * brush.between(0.62, 0.92), DOWN + brush.between(-1.6, 1.6), brush.between(0.14, 0.24), brush.of(leaves), brush.between(0.78, 1.12)];
    for (let j = 1; j <= 6; j++) for (const side of [-1, 1]) brush.dab(x + Math.cos(angle) * long * (j / 6) + Math.cos(angle + side) * 0.026, y + Math.sin(angle) * long * (j / 6) + Math.sin(angle + side) * 0.026, 0.034, 0.013, angle + side, colour, light);
  }
  const bunches = { spring: 11, summer: 1, autumn: 0, winter: 0 }[season];
  for (let k = 0; k < bunches; k++) {
    const [x, top, long] = [wide * (0.06 + (0.88 * (k + brush.between(0.2, 0.8))) / bunches), high * brush.between(0.64, 0.84), high * brush.between(0.36, 0.62)];
    for (let j = 0; j < 80; j++) {
      const down = j / 80;
      const half = 0.062 * (1 - down) ** 0.7 + 0.006;
      brush.dab(x + brush.between(-half, half), top - long * down, 0.02 * (1.15 - 0.5 * down), 0.015, rng() * 3, down > 0.75 ? LILAC[3] : brush.of(LILAC), brush.between(0.84, 1.14));
    }
  }
  if (season === 'winter') for (let k = 0; k < 5; k++) snowOn(brush, wide * brush.between(0.1, 0.9), high * 0.86, 0.05);
};

/** Old stems wound round each other, up the whole of a picture. */
const twisted = (colour: Colour, stems: number, thick: number, turns: number): Painter => (brush) => {
  const { wide, high } = brush;
  for (let y = 0; y < high; y += 0.012) {
    for (let k = 0; k < stems; k++) {
      const turn = (y / high) * turns * 2 * Math.PI + (k * 2 * Math.PI) / stems;
      if (Math.cos(turn) > -0.35) brush.dab(wide / 2 + wide * 0.2 * Math.sin(turn), y, 0.05, thick, Math.PI / 2 - 0.5 * Math.cos(turn), colour, 0.74 + 0.3 * Math.cos(turn) + 0.12 * brush.rng(), true);
    }
  }
};

// Honeysuckle: its twisted ropes, and the shaggy heads they carry.

const HONEYSUCKLE_LEAVES: Year<Palette> = {
  spring: [[134, 164, 96], [150, 178, 108], [118, 146, 84]], summer: [[92, 126, 76], [110, 144, 86], [76, 108, 66]],
  autumn: [[136, 134, 74], [166, 144, 76], [112, 116, 68]], winter: [],
};
const TRUMPETS: Palette = [[250, 226, 160], [246, 204, 116], [240, 168, 150], [222, 112, 124], [252, 240, 206]];
const ROPE: Colour = [150, 116, 84];

/** A whorl of trumpets, seen from before it, or its red berries. */
function whorl(brush: Brush, season: Season, x: number, y: number) {
  const turn = brush.rng() * 6.3;
  if (season === 'autumn' || season === 'winter') {
    for (let k = 0; k < 5; k++) brush.dab(x + Math.cos(turn + k * 1.26) * 0.018, y + Math.sin(turn + k * 1.26) * 0.018, 0.013, 0.013, 0, [202, 40, 34], 0.9 + 0.1 * (k % 3), true);
    return;
  }
  const long = season === 'spring' ? 0.045 : 0.075;
  for (let k = 0; k < 9; k++) {
    const [way, colour] = [turn + k * 0.7 + brush.between(-0.15, 0.15), TRUMPETS[(k + Math.floor(turn * 3)) % TRUMPETS.length]];
    brush.dab(x + Math.cos(way) * long * 0.55, y + Math.sin(way) * long * 0.55, long * 0.6, 0.011, way, colour, 0.92, true);
    if (season === 'summer') for (const lip of [-0.7, 0.7]) brush.dab(x + Math.cos(way) * long + Math.cos(way + lip) * 0.014, y + Math.sin(way) * long + Math.sin(way + lip) * 0.014, 0.02, 0.008, way + lip, colour, 1.08, true);
  }
}
function honeysuckleLeaves(brush: Brush, season: Season, spots: readonly Spot[], every: number) {
  const leaves = HONEYSUCKLE_LEAVES[season];
  spots.forEach(([x, y, angle], i) => {
    if (i % every !== 0) return;
    // In pairs, one on each side.
    for (const side of [-1, 1]) {
      const [colour, light, isOut] = [brush.rng(), brush.between(0.8, 1.14), brush.rng() < (season === 'autumn' ? 0.75 : 1)];
      if (leaves.length > 0 && isOut) leaflets(brush, x, y, 0.085, angle + side * 1.2, leaves[Math.floor(colour * leaves.length)], light, [[0, 1]], 0.27);
    }
  });
}
const honeysuckleRope: Painter = (brush, season) => {
  twisted(ROPE, 3, 0.026, 2.5)(brush, season);
  for (let k = 0; k < 6; k++) honeysuckleLeaves(brush, season, brush.stem(brush.wide / 2, brush.high * ((k + 0.5) / 6), Math.PI / 2 + (k % 2 ? -1 : 1) * 0.9, 0.15, 0.4, 0.007, ROPE), 5);
};
const honeysuckleHead: Painter = (brush, season) => {
  const { wide, high } = brush;
  const all: Spot[] = [];
  for (let k = 0; k < 17; k++) {
    const way = (k / 17) * 2 * Math.PI + brush.between(-0.2, 0.2);
    const spots = brush.stem(wide / 2, high * 0.55, way, brush.between(0.55, 0.92) * Math.min(wide, high) * 0.47, brush.between(-1, 1) - Math.cos(way) * 0.6, 0.009, ROPE);
    honeysuckleLeaves(brush, season, spots, 3);
    all.push(...spots);
  }
  for (let k = 0; k < { spring: 14, summer: 34, autumn: 26, winter: 12 }[season]; k++) {
    const [x, y] = brush.of(all);
    if (x > 0.09 && y > 0.09 && x < wide - 0.09 && y < high - 0.09) whorl(brush, season, x, y);
  }
};
const honeysuckleTrail: Painter = (brush, season) => {
  for (let k = 0; k < 4; k++) {
    const spots = brush.stem(brush.wide * (0.3 + 0.14 * k), brush.high, DOWN + brush.between(-0.2, 0.2), brush.high * brush.between(0.5, 0.9), brush.between(-0.3, 0.3), 0.008, ROPE);
    honeysuckleLeaves(brush, season, spots, 4);
    const [x, y] = spots.at(-1)!;
    whorl(brush, season, x, Math.max(0.09, y));
  }
};

// Old ivy: dark and evergreen, with snow on it in winter, on stems like a tree's.

const OLD_IVY: Year<Palette> = {
  spring: [[70, 98, 58], [88, 118, 66], [112, 140, 78], [58, 84, 52]], summer: [[56, 86, 52], [70, 102, 58], [46, 72, 46]],
  autumn: [[54, 80, 50], [72, 94, 54], [44, 66, 44], [96, 92, 56]], winter: [[44, 68, 50], [56, 82, 58], [36, 56, 44], [66, 78, 54]],
};
const IVY_WOOD: Colour = [112, 96, 80];

/** `isBushy` is the ivy at the top of a wall, which flowers and has berries. */
const oldIvy = (many: number, isBushy: boolean): Painter => (brush, season) => {
  const { wide, high, rng } = brush;
  for (let k = 0; k < 6; k++) brush.stem(wide / 2, high * 0.3, Math.PI / 2 + (k - 2.5) * 0.45, high * 0.5, brush.between(-0.8, 0.8), 0.011, IVY_WOOD, 0.75);
  const leaves = Array.from({ length: many }, () => {
    const [way, out] = [rng() * 2 * Math.PI, Math.sqrt(rng()) * 0.45];
    return { x: wide * (0.5 + Math.cos(way) * out), y: high * (0.5 + Math.sin(way) * out * 0.98), size: brush.between(0.075, 0.105), turn: brush.between(-0.8, 0.8), light: rng(), colour: rng() };
  }).sort((a, b) => a.y - b.y);
  leaves.forEach(({ x, y, size, turn, light, colour }, k) => {
    leaflets(brush, x, y, size, DOWN + turn, OLD_IVY[season][Math.floor(colour * OLD_IVY[season].length)], 0.72 + 0.26 * (k / many) + 0.2 * light, IVY_LEAF, 0.36);
    if (season === 'winter' && light > 0.62) snowOn(brush, x, y - 0.012, size * 0.62);
    if (isBushy && k % 9 === 4 && season !== 'summer') {
      const berry: Colour = season === 'autumn' ? [186, 190, 104] : [38, 36, 50];
      for (let b = 0; b < 7; b++) brush.dab(x + Math.cos(b) * 0.022, y + Math.sin(b) * 0.022 + 0.02, 0.01, 0.01, 0, berry, 0.9 + 0.05 * b, true);
    }
  });
  if (season === 'winter' && isBushy) for (let k = 0; k < 9; k++) snowOn(brush, wide * brush.between(0.18, 0.82), high * brush.between(0.7, 0.9), 0.07);
};

// A grape vine: its thick trunk, and lengths of the arms that are trained along the wall.

const VINE_LEAVES: Year<Palette> = {
  spring: [[158, 176, 92], [176, 186, 108], [186, 158, 112]], summer: [[96, 132, 62], [116, 152, 72], [80, 114, 54]],
  autumn: [[222, 170, 52], [206, 142, 44], [234, 194, 84], [180, 104, 44]], winter: [],
};
const VINE_WOOD: Colour = [104, 80, 62];
const GRAPES: Palette = [[62, 40, 92], [78, 50, 108], [48, 32, 74]];

function grapes(brush: Brush, season: Season, x: number, top: number, long: number) {
  brush.dab(x, top + 0.02, 0.006, 0.04, 0, VINE_WOOD, 1, true);
  for (let row = 0; row < 8; row++) {
    const half = long * 0.3 * Math.sin(Math.PI * (0.32 + 0.62 * (row / 8)));
    for (let k = -2; k <= 2; k++) {
      const [px, py] = [x + (k / 2) * half + brush.between(-0.008, 0.008), top - (row / 8) * long];
      brush.dab(px, py, 0.024, 0.024, 0, season === 'summer' ? [134, 164, 84] : brush.of(GRAPES), 0.86 + 0.06 * row, true);
      brush.dab(px - 0.007, py + 0.008, 0.007, 0.007, 0, season === 'summer' ? [206, 220, 158] : [176, 160, 206], 1, true);
    }
  }
}
const vineArm: Painter = (brush, season) => {
  const { wide, high } = brush;
  const arm = high * 0.7;
  // The bunches hang under the arm and behind some of the leaves.
  const bunches = { spring: 0, summer: 3, autumn: 3, winter: 0 }[season];
  brush.stem(0, arm, 0.02, wide, -0.04, 0.034, VINE_WOOD);
  const leaves = VINE_LEAVES[season];
  const shoots: Spot[] = [];
  for (let k = 0; k < 7; k++) shoots.push(...brush.stem(wide * ((k + 0.5) / 7), arm, Math.PI / 2 + brush.between(-0.5, 0.5), season === 'winter' ? 0.09 : brush.between(0.12, 0.22), brush.between(-0.8, 0.8), 0.01, VINE_WOOD));
  const leaf = (x: number, y: number, size: number) => leaflets(brush, x, y, size, DOWN + brush.between(-0.5, 0.5), brush.of(leaves), brush.between(0.82, 1.14), VINE_LEAF, 0.33);
  if (leaves.length > 0) for (let k = 0; k < (season === 'spring' ? 13 : 26); k++) leaf(wide * brush.between(0.06, 0.94), arm + high * brush.between(-0.14, 0.2), season === 'spring' ? 0.08 : brush.between(0.11, 0.155));
  for (let k = 0; k < bunches; k++) grapes(brush, season, wide * (0.08 + (0.84 * (k + brush.between(0.3, 0.7))) / bunches), arm - high * brush.between(0.06, 0.14), high * brush.between(0.26, 0.46));
  if (leaves.length > 0 && season !== 'spring') for (let k = 0; k < 7; k++) leaf(wide * ((k + 0.5) / 7), arm + high * brush.between(-0.03, 0.08), 0.12);
  if (season === 'winter') for (let k = 0; k < 4; k++) snowOn(brush, wide * brush.between(0.1, 0.9), arm + 0.034, 0.07);
};
const vineTrunk: Painter = (brush) => {
  const { wide, high } = brush;
  for (let y = 0; y < high; y += 0.01) {
    const [middle, half] = [wide / 2 + wide * 0.09 * Math.sin(y * 4.2) + wide * 0.05 * Math.sin(y * 9), wide * (0.32 - 0.14 * (y / high)) * (1 + 0.14 * Math.sin(y * 17))];
    brush.dab(middle, y, half, 0.02, 0, VINE_WOOD, 0.82, true);
    // Its bark comes off in long strips.
    for (let k = 0; k < 3; k++) brush.dab(middle + half * (-0.6 + 0.6 * k) + 0.01 * Math.sin(y * 30 + k), y, 0.04, 0.012, Math.PI / 2 + 0.15 * Math.sin(y * 5), VINE_WOOD, [1.35, 1.12, 0.7][k] * brush.between(0.9, 1.1), true);
  }
};

/** Each plant's pictures: no more than six. */
export const HOUSE_TILES = {
  roses: { 'cane a': { size: [0.72, 1.9], paint: roseCane }, 'cane b': { size: [0.72, 1.9], paint: roseCane }, 'cane c': { size: [0.72, 1.9], paint: roseCane }, 'spray a': { size: [0.5, 0.5], paint: roseBunch }, 'spray b': { size: [0.5, 0.5], paint: roseBunch } },
  creeper: { 'sheet a': { size: [0.8, 0.8], paint: creeperSheet(0.02) }, 'sheet b': { size: [0.8, 0.8], paint: creeperSheet(0.06) }, edge: { size: [0.8, 0.8], paint: creeperSheet(0.5) }, runner: { size: [0.4, 0.9], paint: creeperRunner } },
  brambles: { 'cane a': { size: [0.36, 2.2], paint: brambleCane }, 'cane b': { size: [0.36, 2.2], paint: brambleCane }, 'thicket a': { size: [1.2, 0.95], paint: brambleThicket }, 'thicket b': { size: [1.2, 0.95], paint: brambleThicket } },
  wisteria: { 'bough a': { size: [1, 1.15], paint: wisteriaBough }, 'bough b': { size: [1, 1.15], paint: wisteriaBough }, trunk: { size: [0.32, 1.5], paint: twisted(OLD_WOOD, 3, 0.045, 1.6) } },
  honeysuckle: { rope: { size: [0.4, 1.1], paint: honeysuckleRope }, 'head a': { size: [1.05, 1.05], paint: honeysuckleHead }, 'head b': { size: [1.05, 1.05], paint: honeysuckleHead }, trail: { size: [0.5, 0.9], paint: honeysuckleTrail } },
  'old ivy': { 'mass a': { size: [0.72, 0.72], paint: oldIvy(120, false) }, 'mass b': { size: [0.72, 0.72], paint: oldIvy(120, false) }, loose: { size: [0.72, 0.72], paint: oldIvy(42, false) }, crown: { size: [0.8, 0.7], paint: oldIvy(130, true) }, trunk: { size: [0.42, 1.4], paint: twisted(IVY_WOOD, 4, 0.034, 0.8) } },
  vine: { 'arm a': { size: [1, 0.9], paint: vineArm }, 'arm b': { size: [1, 0.9], paint: vineArm }, trunk: { size: [0.42, 1.5], paint: vineTrunk } },
} as const satisfies Record<HousePlant, Record<string, Tile>>;
export type TileOf<P extends HousePlant> = keyof (typeof HOUSE_TILES)[P] & string;

/** How large a picture is on a wall, and its left, bottom, width and height as texture coordinates, a little inside its edges, in the lowest row. */
export function houseTile(plant: HousePlant, name: string): { size: readonly [number, number]; box: readonly [number, number, number, number] } {
  const tiles: Record<string, Tile> = HOUSE_TILES[plant];
  const spare = 1.5 / TILE;
  return { size: tiles[name].size, box: [(Object.keys(tiles).indexOf(name) + spare) / COLUMNS, spare / SEASONS.length, (1 - 2 * spare) / COLUMNS, (1 - 2 * spare) / SEASONS.length] };
}

const CLEAR: Record<HousePlant, Year<Palette>> = { roses: ROSE_LEAVES, creeper: CREEPER_LEAVES, brambles: BRAMBLE_LEAVES, wisteria: WISTERIA_LEAVES, honeysuckle: HONEYSUCKLE_LEAVES, 'old ivy': OLD_IVY, vine: VINE_LEAVES };

/** A plant's sheet: red, green, blue and alpha. */
export function paintHousePlant(plant: HousePlant, seed: number): Uint8Array<ArrayBuffer> {
  const pixels = new Uint8Array(WIDTH * TILE * SEASONS.length * 4);
  SEASONS.forEach((season, row) => {
    // Clear, but of the leaves' colour, so that no pale rim shows where the picture is drawn small.
    const [r, g, b] = CLEAR[plant][season][0] ?? OLD_WOOD;
    for (let i = row * TILE * WIDTH * 4; i < (row + 1) * TILE * WIDTH * 4; i += 4) pixels.set([r, g, b, 0], i);
    Object.values<Tile>(HOUSE_TILES[plant]).forEach(({ size: [wide, high], paint }, column) => paint(new Brush(pixels, column, row, wide, high, createRng(seed * 733 + column * 17)), season));
  });
  return pixels;
}

/** The sheet for what is on the walls of a house's castle, or of one that is nobody's. */
export function climbersOf(house: string | undefined, seed: number): Uint8Array<ArrayBuffer> {
  const plant = plantOf(house);
  return plant ? paintHousePlant(plant, seed) : paintClimbers(seed);
}
