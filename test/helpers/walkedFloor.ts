import type { DressedCastle } from '../../src/castle/dressCastle';
import type { Room } from '../../src/floorplan/floorPlan';
import { BODY_RADIUS } from '../../src/player/measures';
import type { Level } from '../../src/player/level';

const STEP = 0.06;

/** One room's floor as the player walks it, a step at a time, over whatever is solid there. */
export function walkedFloor({ plan, storeys }: Pick<DressedCastle, 'plan' | 'storeys'>, room: Room, level: Level) {
  const base = (room.floor - 1) * 2;
  const known = new Map<string, boolean>();
  const cells = new Set(room.cells);
  const isFree = (c: number, r: number) => {
    const key = `${c},${r}`;
    if (!known.has(key)) known.set(key, cells.has(storeys.cellAt(c * STEP, r * STEP)!) && !level.nearest(c * STEP, -r * STEP, base + 0.2, base + 0.85, BODY_RADIUS));
    return known.get(key)!;
  };
  /** The free place nearest to a point, no further off than a distance. */
  const near = (x: number, y: number, most: number): readonly [number, number] | undefined => {
    const [c, r] = [Math.round(x / STEP), Math.round(y / STEP)];
    const reach = Math.ceil(most / STEP);
    const around = Array.from({ length: (reach * 2 + 1) ** 2 }, (_, k) => [c + (k % (reach * 2 + 1)) - reach, r + Math.floor(k / (reach * 2 + 1)) - reach] as const);
    return around.map((at) => ({ at, far: Math.hypot(at[0] * STEP - x, at[1] * STEP - y) })).filter(({ far }) => far < most).sort((a, b) => a.far - b.far).find(({ at }) => isFree(...at))?.at;
  };
  /** A step inside each way into the room, if one can stand there. */
  const ways = plan.openings.filter(({ floor, kind, between }) => floor === room.floor && kind !== 'open' && between.filter((cell) => cells.has(cell)).length === 1).map(({ between, edge: [p, q] }) => {
    const { centre } = storeys.cells.get(between.find((one) => cells.has(one))!)!;
    const [mx, my] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [nx, ny] = [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
    const side = Math.sign((centre[0] - mx) * nx + (centre[1] - my) * ny);
    return near(mx + nx * side * 0.35, my + ny * side * 0.35, 0.3);
  });
  /** All that can be walked to from a place. */
  const reached = (from: readonly [number, number] | undefined) => {
    const seen = new Set(from ? [from.join()] : []);
    for (const key of seen) {
      const [c, r] = key.split(',').map(Number);
      for (const [a, b] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]) if (isFree(a, b)) seen.add(`${a},${b}`);
    }
    return (at: readonly [number, number] | undefined) => at !== undefined && seen.has(at.join());
  };
  return { ways, near, reached };
}

/** How many parts a room's ways are in, none of which can be walked to from another: 1 if all is well. */
export function partsOf({ ways, reached }: ReturnType<typeof walkedFloor>): number {
  const left = new Set(ways.filter((way) => way !== undefined));
  let parts = 0;
  for (const way of left) {
    parts++;
    const isWith = reached(way);
    for (const other of left) if (isWith(other)) left.delete(other);
  }
  return parts;
}
