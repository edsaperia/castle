import { createRng } from '../rng';
import { deriveSeed, smoothstep } from './noise';
import { createSurface, type Surface } from './surface';

/**
 * Several versions of one repeating unit in one picture, laid out in rows from the bottom left. Every version has the
 * same edges, so any one can stand beside any other, and a large piece need not show the same unit twice in a row
 * (Ed, 2026-12-26: "do what you can to make them not look repetitive when tiled").
 */
export interface Sheet { surface: Surface; across: number; up: number }

/** Copies a unit into a larger picture, its bottom left corner at `left`, `bottom`. */
function copyInto(target: Surface, unit: Surface, left: number, bottom: number): void {
  for (let y = 0; y < unit.height; y++) {
    const [from, to] = [y * unit.width, (bottom + y) * target.width + left];
    target.colour.set(unit.colour.subarray(from * 4, (from + unit.width) * 4), to * 4);
    target.relief.set(unit.relief.subarray(from, from + unit.width), to);
    if (unit.glow) target.glow!.set(unit.glow.subarray(from * 4, (from + unit.width) * 4), to * 4);
  }
}

/** Lays versions of a unit out in one picture. `span` stays the length one unit covers. */
export function sheetOf(units: readonly Surface[], across: number): Sheet {
  const [{ width, height, span, tiles, roughness, metalness, glow }] = units;
  const up = units.length / across;
  const surface = createSurface(width * across, height * up, span, { tiles, roughness, metalness });
  if (glow) surface.glow = new Uint8ClampedArray(surface.width * surface.height * 4).fill(255);
  units.forEach((unit, k) => copyInto(surface, unit, (k % across) * width, Math.floor(k / across) * height));
  return { surface, across, up };
}

/** Gives a unit another's edges: the outer `edge` pixels are the other's, and it blends into its own over as many more. */
export function withEdgesOf(edges: Surface, unit: Surface, edge: number, sides: 'all' | 'left and right' = 'all'): Surface {
  const { width, height } = unit;
  for (let y = 0; y < height; y++) {
    const fromEnds = sides === 'all' ? Math.min(y, height - 1 - y) : Infinity;
    for (let x = 0; x < width; x++) {
      const own = smoothstep(edge, edge * 2, Math.min(x, width - 1 - x, fromEnds));
      if (own === 1) continue;
      const i = y * width + x;
      for (let c = 0; c < 3; c++) unit.colour[i * 4 + c] = edges.colour[i * 4 + c] + (unit.colour[i * 4 + c] - edges.colour[i * 4 + c]) * own;
      unit.relief[i] = edges.relief[i] + (unit.relief[i] - edges.relief[i]) * own;
    }
  }
  return unit;
}

/**
 * Which version goes in each place of a piece, in rows from the bottom left. No two that touch are alike, corners
 * included, and any two alike are kept as far apart as chance and the number of versions allow.
 */
export function pickVersions(seed: number, across: number, up: number, count: number): number[] {
  const rng = createRng(deriveSeed(seed, 'versions'));
  const picked: number[] = [];
  const reach = 4;
  for (let k = 0; k < across * up; k++) {
    const [column, row] = [k % across, Math.floor(k / across)];
    // How far off, squared, each version was last used.
    const nearest = new Array<number>(count).fill(reach * reach * 2);
    for (let r = Math.max(0, row - reach); r <= row; r++) {
      for (let c = Math.max(0, column - reach); c < Math.min(across, column + reach + 1); c++) {
        const version = picked[r * across + c];
        if (version !== undefined) nearest[version] = Math.min(nearest[version], (r - row) ** 2 + (c - column) ** 2);
      }
    }
    const far = Math.min(Math.max(...nearest), Math.max(3, Math.max(...nearest) * 0.6));
    const free = nearest.flatMap((distance, version) => (distance >= far ? [version] : []));
    picked.push(free[Math.floor(rng() * free.length)]);
  }
  return picked;
}

/** Where a version's corners are in its sheet, as texture coordinates: left, bottom, width and height. */
export function versionBox({ across, up }: Pick<Sheet, 'across' | 'up'>, version: number): readonly [number, number, number, number] {
  return [(version % across) / across, Math.floor(version / across) / up, 1 / across, 1 / up];
}
