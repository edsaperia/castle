// Where the walls of a floor meet, and which of those places have a pier.
import type { Point } from '../grid/grid';
import { pointKey, type Storeys } from './storeys';

/** Whether a pier stands where walls leave a corner in these ways: not where one just runs straight on. */
export const hasPier = (ways: readonly number[]) => ways.length > 0 && !(ways.length === 2 && Math.abs(Math.abs(ways[0] - ways[1]) - 180) < 2);

/** The ways walls leave each corner of a floor, in degrees. */
export type WallsAt = Map<string, Set<number>>;

export function wallsAt(storeys: Storeys, floor: number): WallsAt {
  const walls: WallsAt = new Map();
  const add = (p: Point, q: Point) => {
    const key = pointKey(p);
    if (!walls.has(key)) walls.set(key, new Set());
    walls.get(key)!.add((Math.round((Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI) + 360) % 360);
  };
  for (const { id, sides } of storeys.cells.values()) {
    for (const side of sides) {
      if (storeys.standing(floor, id, side).kind !== 'wall') continue;
      add(side.from, side.to);
      add(side.to, side.from);
    }
  }
  return walls;
}
