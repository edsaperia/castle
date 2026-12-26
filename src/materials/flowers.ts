// One picture of all the planted flowers: a column for each plant, and a row for each season, so that the seasons change by
// moving the picture and nothing else. Row 0 is the bottom. What is around the plants is clear.
import { createRng, type Rng } from '../rng';
import type { Season } from '../sky/settings';
import { hash01 } from './noise';
import type { Colour } from './surface';

/** `bright` and `cool` are low flowers in two sets of colours, `tall` stands behind them, and `edging` is a low cushion. */
export type FlowerTile = 'bright' | 'cool' | 'tall' | 'edging' | 'pink roses' | 'white roses' | 'climbing roses' | 'bed';
export const FLOWER_TILES: readonly FlowerTile[] = ['bright', 'cool', 'tall', 'edging', 'pink roses', 'white roses', 'climbing roses', 'bed'];
/** From the bottom row up. */
export const FLOWER_SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];

const TILE = 128;
export const FLOWER_SHEET = { width: TILE * FLOWER_TILES.length, height: TILE * FLOWER_SEASONS.length };

/** A tile's left, bottom, width and height as texture coordinates, a little inside its edges, in the lowest row. */
export function flowerBox(tile: FlowerTile): readonly [number, number, number, number] {
  const spare = 1.5 / TILE;
  return [(FLOWER_TILES.indexOf(tile) + spare) / FLOWER_TILES.length, spare / FLOWER_SEASONS.length, (1 - 2 * spare) / FLOWER_TILES.length, (1 - 2 * spare) / FLOWER_SEASONS.length];
}

/** How far up the picture a season's row is. */
export const seasonShift = (season: Season): number => FLOWER_SEASONS.indexOf(season) / FLOWER_SEASONS.length;

type Palette = readonly Colour[];
const GREENS: Record<Season, Palette> = {
  spring: [[104, 142, 62], [124, 160, 76], [86, 124, 54]],
  summer: [[84, 118, 54], [102, 134, 62], [70, 102, 48]],
  autumn: [[128, 116, 58], [146, 112, 54], [104, 104, 54]],
  winter: [[104, 96, 78], [122, 112, 92], [90, 86, 70]],
};
const BLOOMS: Record<'bright' | 'cool' | 'tall' | 'edging' | 'pink roses' | 'white roses' | 'climbing roses', Record<Exclude<Season, 'winter'>, Palette>> = {
  bright: { spring: [[222, 70, 62], [238, 182, 62], [232, 120, 108]], summer: [[214, 62, 54], [232, 128, 52], [240, 196, 84]], autumn: [[176, 78, 40], [200, 118, 48], [150, 56, 44]] },
  cool: { spring: [[246, 214, 92], [246, 238, 200], [236, 196, 70]], summer: [[98, 96, 186], [146, 112, 196], [206, 196, 232]], autumn: [[142, 96, 142], [170, 126, 158], [116, 80, 126]] },
  tall: { spring: [[126, 118, 200], [168, 150, 214], [104, 98, 184]], summer: [[206, 110, 168], [120, 116, 206], [232, 214, 232]], autumn: [[206, 170, 88], [186, 140, 74], [214, 186, 120]] },
  edging: { spring: [[240, 236, 226], [214, 186, 226], [246, 240, 206]], summer: [[164, 138, 206], [188, 164, 218], [146, 122, 194]], autumn: [[178, 142, 78], [160, 110, 64], [190, 160, 100]] },
  'pink roses': { spring: [[222, 150, 160]], summer: [[214, 84, 112], [232, 128, 146], [188, 58, 88]], autumn: [[196, 62, 44]] },
  'white roses': { spring: [[236, 226, 200]], summer: [[246, 240, 224], [240, 224, 208], [248, 246, 238]], autumn: [[204, 84, 48]] },
  'climbing roses': { spring: [[232, 176, 176]], summer: [[226, 122, 140], [240, 170, 172], [206, 88, 116]], autumn: [[196, 62, 44]] },
};
const SNOW: Palette = [[236, 240, 246], [222, 229, 240], [246, 248, 250]];
const STALK: Colour = [112, 92, 72];

class Patch {
  constructor(private readonly pixels: Uint8Array, private readonly column: number, private readonly row: number, readonly rng: Rng) {}

  /** A dab, round or pointed at both ends, turned by `angle`, lighter towards its upper side. */
  dab(x: number, y: number, long: number, wide: number, angle: number, [r, g, b]: Colour, light: number, isRound = false) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const reach = Math.max(long, wide) * TILE;
    const [cx, cy] = [x * TILE, y * TILE];
    for (let py = Math.max(0, Math.floor(cy - reach)); py < Math.min(TILE, cy + reach); py++) {
      for (let px = Math.max(0, Math.floor(cx - reach)); px < Math.min(TILE, cx + reach); px++) {
        const [dx, dy] = [(px + 0.5 - cx) / TILE, (py + 0.5 - cy) / TILE];
        const [u, v] = [(dx * cos + dy * sin) / long, (dy * cos - dx * sin) / wide];
        if (isRound ? u * u + v * v > 1 : Math.abs(u) >= 1 || Math.abs(v) > 1 - u * u) continue;
        const shade = light * (0.9 + 0.16 * (isRound ? (dy * TILE) / reach : v));
        this.pixels.set([Math.min(255, r * shade), Math.min(255, g * shade), Math.min(255, b * shade), 255], ((this.row * TILE + py) * FLOWER_SHEET.width + this.column * TILE + px) * 4);
      }
    }
  }

  of<T>(items: readonly T[]): T { return items[Math.floor(this.rng() * items.length)]; }

  stem(x: number, y: number, toX: number, toY: number, wide: number, colour: Colour, light = 0.85) {
    const steps = Math.ceil(Math.hypot(toX - x, toY - y) * 30);
    for (let k = 0; k <= steps; k++) this.dab(x + ((toX - x) * k) / steps, y + ((toY - y) * k) / steps, 0.03, wide, Math.atan2(toY - y, toX - x), colour, light);
  }

  /** A flower seen from a little over it: petals round a darker or paler heart. */
  bloom(x: number, y: number, size: number, colour: Colour, heart: Colour | null = null) {
    const turn = this.rng() * 3;
    for (let k = 0; k < 6; k++) {
      const angle = turn + (k * Math.PI) / 3;
      this.dab(x + Math.cos(angle) * size * 0.5, y + Math.sin(angle) * size * 0.4, size * 0.62, size * 0.42, angle, colour, 0.88 + 0.22 * this.rng(), true);
    }
    this.dab(x, y, size * 0.34, size * 0.28, 0, heart ?? colour, heart ? 0.95 : 0.74, true);
  }
}

/** A rose is a ball of petals, darkest in its folds. */
function rose(patch: Patch, x: number, y: number, size: number, colour: Colour) {
  patch.dab(x, y, size, size * 0.92, 0, colour, 0.86, true);
  for (let k = 0; k < 7; k++) {
    const angle = k * 2.4;
    const away = size * (0.72 - k * 0.09);
    patch.dab(x + Math.cos(angle) * away * 0.6, y + Math.sin(angle) * away * 0.55, size * 0.42, size * 0.3, angle + 1.57, colour, k % 2 ? 1.12 : 0.8, true);
  }
}

function lowFlowers(patch: Patch, tile: 'bright' | 'cool' | 'tall' | 'edging', season: Season) {
  const { rng } = patch;
  const greens = GREENS[season];
  const isWinter = season === 'winter';
  const [many, low, high, size] = { bright: [9, 0.45, 0.86, 0.085], cool: [12, 0.36, 0.8, 0.065], tall: [6, 0.72, 0.96, 0.04], edging: [26, 0.22, 0.6, 0.04] }[tile];
  // Leaves from the foot, spread like a fan.
  for (let k = 0; k < (isWinter ? 10 : 46); k++) {
    const [x, angle] = [0.12 + 0.76 * rng(), Math.PI / 2 + (rng() - 0.5) * 1.5];
    const long = (0.12 + 0.16 * rng()) * (tile === 'edging' ? 0.8 : 1);
    patch.dab(x + Math.cos(angle) * long, Math.sin(angle) * long * (0.6 + rng() * 0.7), long, tile === 'tall' ? 0.022 : 0.032, angle, patch.of(greens), 0.72 + 0.45 * rng());
  }
  for (let k = 0; k < many; k++) {
    const foot = 0.3 + 0.4 * rng();
    const [x, y] = [0.1 + (0.8 * (k + 0.2 + 0.6 * rng())) / many, low + (high - low) * rng()];
    patch.stem(foot + (x - foot) * 0.4, 0.02, x, y, 0.009, isWinter ? STALK : greens[2]);
    if (isWinter) {
      // Seed heads, with a cap of snow on some.
      patch.dab(x, y, size * 0.5, size * 0.42, 0, STALK, 0.9, true);
      if (rng() < 0.6) patch.dab(x, y + size * 0.4, size * 0.62, size * 0.3, 0, patch.of(SNOW), 1, true);
      continue;
    }
    const colour = patch.of(BLOOMS[tile][season]);
    if (tile === 'tall') {
      // A spire of small flowers, thinning to its tip.
      for (let j = 0; j < 15; j++) {
        const up = j / 15;
        patch.dab(x + (rng() - 0.5) * 0.09 * (1 - up), y - 0.42 + 0.42 * up, size * (1 - up * 0.6), size * (0.8 - up * 0.5), rng() * 3, colour, 0.8 + 0.35 * rng(), true);
      }
    } else if (tile === 'bright' && season === 'spring') {
      // Tulips: a cup of three petals.
      for (const lean of [-0.35, 0.35, 0]) patch.dab(x + lean * 0.09, y, size * 1.05, size * 0.5, Math.PI / 2 - lean, colour, lean === 0 ? 1.1 : 0.84);
    } else patch.bloom(x, y, size, colour, tile === 'edging' ? null : season === 'summer' && tile === 'bright' ? [84, 54, 44] : [226, 178, 74]);
  }
  if (isWinter) for (let k = 0; k < 16; k++) patch.dab(0.1 + 0.8 * rng(), 0.03 + 0.07 * rng(), 0.09, 0.045, 0, patch.of(SNOW), 0.94 + 0.08 * rng(), true);
}

/** Roses on a bush, or trained up a wall from its foot: canes, leaves on them, and flowers, hips or snow. */
function roses(patch: Patch, tile: 'pink roses' | 'white roses' | 'climbing roses', season: Season) {
  const { rng } = patch;
  const isClimbing = tile === 'climbing roses';
  const spots: [number, number][] = [];
  for (let k = 0; k < (isClimbing ? 13 : 9); k++) {
    let [x, y, angle] = isClimbing ? [0.34 + 0.32 * rng(), 0, Math.PI / 2 + (k - 6) * 0.13] : [0.4 + 0.2 * rng(), 0, Math.PI / 2 + (k - 4) * 0.24];
    const steps = isClimbing ? 30 : 17;
    for (let j = 0; j < steps; j++) {
      const [nx, ny] = [x + Math.cos(angle) * 0.036, y + Math.sin(angle) * 0.036];
      if (nx < 0.07 || nx > 0.93 || ny > 0.93) break;
      patch.stem(x, y, nx, ny, 0.009 * (1.3 - j / steps), season === 'winter' ? [104, 82, 66] : [98, 96, 56]);
      [x, y] = [nx, ny];
      angle += (rng() - 0.5) * 0.55 + (Math.PI / 2 - angle) * (isClimbing ? 0.03 : 0);
      if (j > 2) spots.push([x, y]);
    }
  }
  const leafy = { spring: 2.2, summer: 3, autumn: 1.6, winter: 0 }[season];
  for (const [x, y] of spots) {
    for (let k = 0; k < leafy; k++) patch.dab(x + (rng() - 0.5) * 0.13, y + (rng() - 0.5) * 0.12, 0.034, 0.02, rng() * 6.3, patch.of(GREENS[season]), 0.7 + 0.5 * rng());
  }
  const many = { spring: isClimbing ? 26 : 9, summer: isClimbing ? 52 : 17, autumn: 22, winter: isClimbing ? 20 : 12 }[season];
  for (let k = 0; k < many; k++) {
    const [x, y] = patch.of(spots);
    if (y < 0.14) continue;
    if (season === 'winter') patch.dab(x, y + 0.012, 0.05, 0.02, 0, patch.of(SNOW), 1, true);
    else if (season === 'autumn') patch.dab(x, y, 0.017, 0.021, 0, patch.of(BLOOMS[tile].autumn), 1, true);
    else rose(patch, x, y, (season === 'spring' ? 0.026 : 0.048) * (isClimbing ? 0.8 : 1.15), patch.of(BLOOMS[tile][season]));
  }
}

/** The ground of a bed, seen from over it, which is not clear anywhere. */
function bed(patch: Patch, season: Season) {
  const { rng } = patch;
  const earth: Colour = [106, 84, 64];
  patch.dab(0.5, 0.5, 2, 2, 0, earth, 0.95, true);
  for (let k = 0; k < 260; k++) patch.dab(rng(), rng(), 0.03, 0.02, rng() * 3, earth, 0.78 + 0.4 * rng(), true);
  const litter = { spring: 90, summer: 230, autumn: 170, winter: 240 }[season];
  for (let k = 0; k < litter; k++) {
    if (season === 'winter') patch.dab(rng(), rng(), 0.07, 0.05, rng() * 3, patch.of(SNOW), 0.92 + 0.1 * rng(), true);
    else patch.dab(rng(), rng(), 0.045, 0.02, rng() * 6.3, season === 'autumn' && hash01(k, 3) < 0.6 ? patch.of(BLOOMS.bright.autumn) : patch.of(GREENS[season]), 0.62 + 0.4 * rng());
  }
}

/** The same sheet for every castle with a seed: red, green, blue and alpha. */
export function paintFlowers(seed: number): Uint8Array<ArrayBuffer> {
  const pixels = new Uint8Array(FLOWER_SHEET.width * FLOWER_SHEET.height * 4);
  // Clear, but green, so that no dark rim shows where the picture is drawn small.
  for (let i = 0; i < pixels.length; i += 4) pixels.set([92, 116, 62, 0], i);
  FLOWER_SEASONS.forEach((season, row) => FLOWER_TILES.forEach((tile, column) => {
    // The same numbers in every season, so that a plant keeps its shape through the year.
    const patch = new Patch(pixels, column, row, createRng(seed * 977 + column * 31));
    if (tile === 'bed') bed(patch, season);
    else if (tile === 'pink roses' || tile === 'white roses' || tile === 'climbing roses') roses(patch, tile, season);
    else lowFlowers(patch, tile, season);
  }));
  return pixels;
}
