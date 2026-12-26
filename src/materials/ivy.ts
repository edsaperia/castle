// One picture of ivy: a column for each kind of cluster, and a row for each season, so that the seasons change by moving
// the picture and nothing else. Row 0 is the bottom. What is around the leaves is clear.
import { createRng, type Rng } from '../rng';
import type { Season } from '../sky/settings';
import type { Colour } from './surface';

/** Three clusters of leaves, and the old stems at a plant's foot. */
export const IVY_TILES = ['full', 'loose', 'trailing', 'stems'] as const;
export type IvyTile = (typeof IVY_TILES)[number];
/** From the bottom row up. */
export const IVY_SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];

const TILE = 160;
export const IVY_SHEET = { width: TILE * IVY_TILES.length, height: TILE * IVY_SEASONS.length };

/** A tile's left, bottom, width and height as texture coordinates, a little inside its edges, in the lowest row. */
export function ivyBox(tile: IvyTile): readonly [number, number, number, number] {
  const spare = 1.5 / TILE;
  return [(IVY_TILES.indexOf(tile) + spare) / IVY_TILES.length, spare / IVY_SEASONS.length, (1 - 2 * spare) / IVY_TILES.length, (1 - 2 * spare) / IVY_SEASONS.length];
}
/** How far up the picture a season's row is. */
export const ivyShift = (season: Season): number => IVY_SEASONS.indexOf(season) / IVY_SEASONS.length;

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
        this.pixels.set([Math.min(255, r * shade), Math.min(255, g * shade), Math.min(255, b * shade), 255], ((this.row * TILE + py) * IVY_SHEET.width + this.column * TILE + px) * 4);
      }
    }
  }

  stem(x: number, y: number, angle: number, length: number, bend: number, wide: number, light: number, at?: (x: number, y: number) => void) {
    const steps = Math.ceil(length * 30);
    for (let k = 0; k < steps; k++) {
      this.dab(x, y, 0.028, wide * (1.2 - (k / steps) * 0.8), angle, BARK, light);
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
function cluster(patch: Patch, tile: IvyTile, season: Season, rng: Rng) {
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

/** The same sheet for every castle with a seed: red, green, blue and alpha. */
export function paintIvy(seed: number): Uint8Array<ArrayBuffer> {
  const pixels = new Uint8Array(IVY_SHEET.width * IVY_SHEET.height * 4);
  IVY_SEASONS.forEach((season, row) => {
    // Clear, but of the leaves' colour, so that no pale rim shows where the picture is drawn small.
    const [r, g, b] = LEAVES[season][0];
    for (let i = row * TILE * IVY_SHEET.width * 4; i < (row + 1) * TILE * IVY_SHEET.width * 4; i += 4) pixels.set([r, g, b, 0], i);
    IVY_TILES.forEach((tile, column) => cluster(new Patch(pixels, column, row), tile, season, createRng(seed * 733 + column * 17)));
  });
  return pixels;
}
