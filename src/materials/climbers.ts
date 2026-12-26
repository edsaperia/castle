// One picture of the ivy and the wisteria on the castle's walls: a column for each kind of cluster, and a row for each season, so that the seasons change by moving
// the picture and nothing else. Row 0 is the bottom. What is around the leaves is clear.
import { createRng, type Rng } from '../rng';
import type { Season } from '../sky/settings';
import type { Colour } from './surface';

/** Ivy: three clusters of leaves, and the old stems at a plant's foot. Wisteria: a length of bough with what hangs from it, and its trunk. */
export const CLIMBER_TILES = ['full', 'loose', 'trailing', 'stems', 'wisteria', 'wisteria trunk'] as const;
export type ClimberTile = (typeof CLIMBER_TILES)[number];
/** From the bottom row up. */
export const CLIMBER_SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];

const TILE = 160;
export const CLIMBER_SHEET = { width: TILE * CLIMBER_TILES.length, height: TILE * CLIMBER_SEASONS.length };

/** A tile's left, bottom, width and height as texture coordinates, a little inside its edges, in the lowest row. */
export function climberBox(tile: ClimberTile): readonly [number, number, number, number] {
  const spare = 1.5 / TILE;
  return [(CLIMBER_TILES.indexOf(tile) + spare) / CLIMBER_TILES.length, spare / CLIMBER_SEASONS.length, (1 - 2 * spare) / CLIMBER_TILES.length, (1 - 2 * spare) / CLIMBER_SEASONS.length];
}
/** How far up the picture a season's row is. */
export const climberShift = (season: Season): number => CLIMBER_SEASONS.indexOf(season) / CLIMBER_SEASONS.length;

const LEAVES: Record<Season, readonly Colour[]> = {
  spring: [[126, 158, 78], [150, 178, 92], [106, 140, 68], [168, 188, 108]],
  summer: [[98, 128, 66], [120, 148, 78], [80, 110, 58], [138, 160, 92]],
  // Red as Ed asked, and still a little green low in the cluster.
  autumn: [[178, 66, 48], [204, 94, 56], [150, 52, 46], [192, 124, 62], [128, 118, 62]],
  winter: [[102, 108, 74], [122, 114, 80], [108, 90, 68]],
};
/** What share of the leaves is out. */
const LEAFY: Record<Season, number> = { spring: 0.85, summer: 1, autumn: 0.92, winter: 0.24 };
const BARK: Colour = [108, 92, 74];

class Patch {
  constructor(private readonly pixels: Uint8Array, private readonly column: number, private readonly row: number) {}

  /** A dab pointed at both ends, turned by `angle`, lighter towards its upper side, with 0 to 1 across and up the tile. */
  dab(x: number, y: number, long: number, wide: number, angle: number, [r, g, b]: Colour, light: number) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const reach = Math.max(long, wide) * TILE;
    const [cx, cy] = [x * TILE, y * TILE];
    for (let py = Math.max(0, Math.floor(cy - reach)); py < Math.min(TILE, cy + reach); py++) {
      for (let px = Math.max(0, Math.floor(cx - reach)); px < Math.min(TILE, cx + reach); px++) {
        const [dx, dy] = [(px + 0.5 - cx) / TILE, (py + 0.5 - cy) / TILE];
        const [u, v] = [(dx * cos + dy * sin) / long, (dy * cos - dx * sin) / wide];
        if (Math.abs(u) >= 1 || Math.abs(v) > 1 - u * u) continue;
        const shade = light * (0.9 + 0.16 * v);
        this.pixels.set([Math.min(255, r * shade), Math.min(255, g * shade), Math.min(255, b * shade), 255], ((this.row * TILE + py) * CLIMBER_SHEET.width + this.column * TILE + px) * 4);
      }
    }
  }

  stem(x: number, y: number, angle: number, length: number, bend: number, wide: number, light: number, at?: (x: number, y: number) => void, colour: Colour = BARK) {
    const steps = Math.ceil(length * 30);
    for (let k = 0; k < steps; k++) {
      this.dab(x, y, 0.028, wide * (1.2 - (k / steps) * 0.8), angle, colour, light);
      at?.(x, y);
      x += (Math.cos(angle) * length) / steps;
      y += (Math.sin(angle) * length) / steps;
      angle += bend / steps;
    }
  }
}

const some = <T>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)];

/** Three points, the middle one the longest, hanging down. */
function leaf(patch: Patch, x: number, y: number, size: number, angle: number, colour: Colour, light: number) {
  for (const turn of [-0.95, 0.95, 0]) patch.dab(x + Math.cos(angle + turn) * size * 0.5, y + Math.sin(angle + turn) * size * 0.5, size * (turn ? 0.78 : 1.05), size * 0.5, angle + turn, colour, light);
}

/** Leaves over some stems. The first are the deepest and darkest. */
function cluster(patch: Patch, tile: 'full' | 'loose' | 'trailing' | 'stems', season: Season, rng: Rng) {
  const spots: [number, number][] = [];
  const spread = tile === 'stems' ? 0.42 : 1;
  const stems = { full: 7, loose: 6, trailing: 5, stems: 9 }[tile];
  for (let k = 0; k < stems; k++) {
    const share = (k + 0.5) / stems;
    const isUpright = tile === 'stems' || tile === 'trailing';
    const angle = isUpright ? Math.PI / 2 + (0.5 - share) * spread * 1.3 : share * 2 * Math.PI + rng();
    const [x, y] = isUpright ? [0.5 + (share - 0.5) * (tile === 'stems' ? 0.25 : 0.4), 0.02] : [0.5, 0.5];
    const length = isUpright ? 0.72 + 0.22 * rng() : 0.32 + 0.12 * rng();
    patch.stem(x, y, angle, length, (rng() - 0.5) * 0.9, tile === 'stems' ? 0.015 : 0.007, 0.7 + 0.2 * rng(), (px, py) => spots.push([px, py]));
  }
  const many = { full: 130, loose: 74, trailing: 64, stems: 46 }[tile];
  for (let k = 0; k < many; k++) {
    // The same numbers are drawn whether or not a leaf is out, so that a plant keeps its shape through the year.
    const [sx, sy] = some(rng, spots);
    const [dx, dy, size, turn, light, isOut] = [(rng() - 0.5) * 0.3, (rng() - 0.5) * 0.26, 0.036 + 0.024 * rng(), (rng() - 0.5) * 1.5, rng(), rng() < LEAFY[season]];
    const colour = some(rng, LEAVES[season]);
    const [x, y] = [Math.min(0.94, Math.max(0.06, sx + dx)), Math.min(0.95, Math.max(0.06, sy + dy))];
    if (!isOut || tile !== 'stems' && tile !== 'trailing' && Math.hypot(x - 0.5, y - 0.5) > 0.45) continue;
    leaf(patch, x, y, size, -Math.PI / 2 + turn, colour, 0.62 + 0.3 * (k / many) + 0.2 * light);
  }
}

const WISTERIA_LEAVES: Record<Season, readonly Colour[]> = {
  spring: [[150, 160, 88], [168, 168, 100], [140, 146, 80]],
  summer: [[104, 138, 68], [126, 158, 80], [90, 122, 60]],
  autumn: [[206, 168, 72], [190, 146, 62], [218, 188, 98]],
  winter: [],
};
const LILAC: readonly Colour[] = [[172, 146, 212], [152, 122, 200], [192, 170, 226], [136, 108, 188]];
const OLD_WOOD: Colour = [140, 126, 108];

/** A bough across the top of the tile, with leaves over it and flowers hanging under it, in spring above all. */
function wisteria(patch: Patch, season: Season, rng: Rng) {
  for (let k = 0; k < 3; k++) patch.stem(0.05, 0.72 + 0.08 * k, (rng() - 0.3) * 0.3, 0.9, (rng() - 0.6) * 0.5, 0.014 - 0.003 * k, 0.8 + 0.1 * k, undefined, OLD_WOOD);
  // Bare twigs, seen only in winter.
  for (let k = 0; k < 7; k++) patch.stem(0.08 + 0.14 * k, 0.82, -Math.PI / 2 + (rng() - 0.5) * 1.4, 0.12 + 0.14 * rng(), (rng() - 0.5) * 0.8, 0.006, 0.85, undefined, OLD_WOOD);
  const leaves = WISTERIA_LEAVES[season];
  const fronds = { spring: 34, summer: 52, autumn: 38, winter: 0 }[season];
  for (let k = 0; k < fronds; k++) {
    // A leaf is a frond of small ones in pairs.
    const [x, y, angle, long] = [0.08 + 0.84 * rng(), 0.66 + 0.26 * rng() ** 0.7, -Math.PI / 2 + (rng() - 0.5) * 3.4, 0.13 + 0.08 * rng()];
    const [colour, light] = [some(rng, leaves), 0.76 + 0.34 * rng()];
    for (let j = 1; j <= 5; j++) {
      const [px, py] = [x + (Math.cos(angle) * long * j) / 5, y + (Math.sin(angle) * long * j) / 5];
      for (const side of [-1, 1]) patch.dab(Math.min(0.95, Math.max(0.05, px + Math.cos(angle + side) * 0.026)), Math.min(0.96, py + Math.sin(angle + side) * 0.026), 0.034, 0.013, angle + side, colour, light);
    }
  }
  const bunches = { spring: 9, summer: 2, autumn: 0, winter: 0 }[season];
  for (let k = 0; k < bunches; k++) {
    const [x, top, long] = [0.1 + (0.8 * (k + 0.3 + 0.4 * rng())) / bunches, 0.68 + 0.18 * rng(), 0.34 + 0.3 * rng()];
    // Broad and pale where the first flowers are open, narrow and dark at the tip.
    for (let j = 0; j < 62; j++) {
      const down = j / 62;
      const wide = 0.062 * (1 - down) ** 0.7 + 0.006;
      patch.dab(Math.min(0.96, Math.max(0.04, x + (rng() - 0.5) * 2 * wide)), top - long * down, 0.019 * (1.15 - 0.5 * down), 0.015, rng() * 3, down > 0.75 ? LILAC[3] : some(rng, LILAC), 0.84 + 0.3 * rng());
    }
  }
}

/** Two or three old stems twisted round each other. */
function trunk(patch: Patch) {
  for (let y = 0; y < 1; y += 0.012) {
    for (const [k, phase] of [0, 2.1, 4.2].entries()) {
      const turn = y * 9 + phase;
      patch.dab(0.5 + 0.16 * Math.sin(turn) + 0.06 * Math.sin(y * 4), y, 0.03, 0.085 - 0.03 * y - 0.012 * k, Math.PI / 2 - 0.5 * Math.cos(turn), OLD_WOOD, 0.8 + 0.24 * Math.cos(turn));
    }
  }
}

/** The same sheet for every castle with a seed: red, green, blue and alpha. */
export function paintClimbers(seed: number): Uint8Array<ArrayBuffer> {
  const pixels = new Uint8Array(CLIMBER_SHEET.width * CLIMBER_SHEET.height * 4);
  CLIMBER_SEASONS.forEach((season, row) => {
    // Clear, but of the leaves' colour, so that no pale rim shows where the picture is drawn small.
    const [r, g, b] = LEAVES[season][0];
    for (let i = row * TILE * CLIMBER_SHEET.width * 4; i < (row + 1) * TILE * CLIMBER_SHEET.width * 4; i += 4) pixels.set([r, g, b, 0], i);
    CLIMBER_TILES.forEach((tile, column) => {
      const [patch, rng] = [new Patch(pixels, column, row), createRng(seed * 733 + column * 17)];
      if (tile === 'wisteria') wisteria(patch, season, rng);
      else if (tile === 'wisteria trunk') trunk(patch);
      else cluster(patch, tile, season, rng);
    });
  });
  return pixels;
}
