// Rectangles in plan: what stands on a floor, and what must be kept clear of it.
import type { Furnishing, FurnishingKind, Model } from './furnish';
import { direction, distance } from '../architecture/plan';
import type { Point } from '../grid/grid';

/** A rectangle in plan: its middle, the way it runs, and half its length and width. */
export interface Footprint { at: Point; run: Point; long: number; wide: number }

export const cornersOf = ({ at: [x, y], run: [rx, ry], long, wide }: Footprint): Point[] =>
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [x + rx * long * a - ry * wide * b, y + ry * long * a + rx * wide * b]);

/**
 * Whether two rectangles overlap: they do unless a line along a side of either has them on its two sides. It is asked
 * hundreds of thousands of times for each castle, so it makes no lists and takes no square roots.
 */
export function overlaps(one: Footprint, other: Footprint): boolean {
  const [ax, ay] = one.run;
  const [bx, by] = other.run;
  const dx = other.at[0] - one.at[0];
  const dy = other.at[1] - one.at[1];
  const reach = one.long + one.wide + other.long + other.wide;
  if (dx * dx + dy * dy > reach * reach) return false;
  const along = Math.abs(ax * bx + ay * by);
  const across = Math.abs(ax * by - ay * bx);
  return Math.abs(dx * ax + dy * ay) < one.long + other.long * along + other.wide * across
    && Math.abs(dy * ax - dx * ay) < one.wide + other.long * across + other.wide * along
    && Math.abs(dx * bx + dy * by) < other.long + one.long * along + one.wide * across
    && Math.abs(dy * bx - dx * by) < other.wide + one.long * across + one.wide * along;
}

/** How far a point is from a rectangle. */
export function away({ at, run, long, wide }: Footprint, [x, y]: Point): number {
  const [dx, dy] = [x - at[0], y - at[1]];
  return Math.hypot(Math.max(0, Math.abs(dx * run[0] + dy * run[1]) - long), Math.max(0, Math.abs(dx * run[1] - dy * run[0]) - wide));
}

export const strip = (from: Point, to: Point, wide: number): Footprint => ({ at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], run: distance(from, to) > 1e-6 ? direction(from, to) : [1, 0], long: distance(from, to) / 2, wide });

/** What a furnishing takes up out from its wall, and a table with room to walk by along each side and round its ends. */
const DEEP = { onWall: 0.16, besideTable: 1.24, beyondTable: 0.15 };
/** What stands out on the floor, and not against a wall or on one. */
export const isStanding = (kind: FurnishingKind): boolean => kind === 'Trestle table' || kind === 'Lectern' || kind === 'Oak chair' || kind === 'High-backed chair';

/** What of the floor a furnishing takes up or hangs over, as a door's leaf would meet it. */
export function standsOn({ kind, width, length }: Pick<Model, 'kind' | 'width' | 'length'>, { at: [x, y], facing, block }: { readonly at: readonly number[] } & Pick<Furnishing, 'facing' | 'block'>): Footprint {
  const [fx, fy] = [Math.cos(facing), Math.sin(facing)];
  if (kind === 'Trestle table') return { at: [x, y], run: [fx, fy], long: length / 2 + DEEP.beyondTable, wide: DEEP.besideTable / 2 };
  if (isStanding(kind)) return { at: [x, y], run: [fx, fy], long: Math.max(width, length) / 2 + 0.05, wide: Math.max(width, length) / 2 + 0.05 };
  // How far what is on a wall stands out from it.
  const deep = Math.max(DEEP.onWall, block?.to ?? 0);
  return { at: [x + (fx * deep) / 2, y + (fy * deep) / 2], run: [-fy, fx], long: width / 2, wide: deep / 2 };
}
