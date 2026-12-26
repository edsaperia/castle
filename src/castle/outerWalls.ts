// The castle's outside walls as plain data, storey by storey, for what grows on them and what the rain leaves (docs/WEATHERING.md).
import { direction, leftOf } from '../architecture/plan';
import type { Point } from '../grid/grid';
import type { DressedCastle } from './dressCastle';
import { isUnderEntrance, wallCoveredTo } from './entrances';
import { FLOOR, wayThrough, type Hole } from './measures';
import { isBuilt, isIndoors, isRoom, type PlanCell, type Side } from './storeys';

/** A rectangle on a wall: from and to along it, and heights over the plan's ground. */
export interface WallBox { from: number; to: number; low: number; high: number }

/** One storey of an outside wall, along one side of the open cell before it. */
export interface OuterWall {
  floor: number;
  /** The open cell, and which of its sides the wall is on. */
  cell: string;
  side: number;
  /** Its ends. The open cell is on the left on the way from one to the other. */
  from: Point;
  to: Point;
  length: number;
  along: Point;
  out: Point;
  /** Bare wall begins at this height, over a roof or an entrance that stands against it, and ends at the second. */
  low: number;
  high: number;
  /** Nothing is built over it: there is a ledge along its top. */
  isTop: boolean;
  /** Its windows and ways. */
  holes: WallBox[];
  /** Its windows' sills: the middle of each along the wall, its width and its height. */
  sills: { at: number; width: number; height: number }[];
}

export const wallKey = (floor: number, cell: string, side: number) => `${floor} ${cell} ${side}`;
export const pointKey = ([x, y]: Point) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;

/** The hole of a closed way that leads nowhere in a wall, as seen from an open cell. */
interface Blind { blindHole(floor: number, cell: string, side: number): Hole | undefined }

/** What a wall's mouldings take round a hole. */
const MOULDING = 0.07;

export function outerWalls({ plan, storeys, roofs, windows, blindHole }: Pick<DressedCastle, 'plan' | 'storeys' | 'roofs' | 'windows'> & Blind): Map<string, OuterWall> {
  const walls = new Map<string, OuterWall>();
  const add = (floor: number, { id }: PlanCell, i: number, { from, to, length, beyond }: Side) => {
    const base = (floor - 1) * FLOOR;
    const here = storeys.at(floor, id);
    const over = storeys.at(floor + 1, id);
    // What hangs over the open cell leaves its walls in the dry, and piers and arches before them.
    if (over !== undefined && over !== here) return;
    let low = floor === 1 ? -0.05 : base;
    const roof = roofs.get(`${floor} ${id}`);
    if (roof) {
      if (roof.kind !== 'pitched') return;
      low = base + Math.max(0, ...roof.rim, roof.middle);
    }
    if (!storeys.isInside(id)) low = Math.max(low, wallCoveredTo(plan, from, to, true));
    const along = direction(from, to);
    const out = leftOf(along);
    if (floor === 1 && isUnderEntrance(plan, (from[0] + to[0]) / 2 + out[0] * 0.4, (from[1] + to[1]) / 2 + out[1] * 0.4, 0)) return;
    const high = base + FLOOR;
    if (low > high - 0.3) return;
    const holes: WallBox[] = [];
    const stand = storeys.standing(floor, id, storeys.cells.get(id)!.sides[i]);
    const hole = stand.kind === 'wall' && stand.opening ? wayThrough(stand.opening, length) : blindHole(floor, id, i);
    if (hole) holes.push({ from: (length - hole.width) / 2 - MOULDING, to: (length + hole.width) / 2 + MOULDING, low: base, high: base + hole.top + MOULDING });
    walls.set(wallKey(floor, id, i), { floor, cell: id, side: i, from, to, length, along, out, low, high, isTop: !isBuilt(storeys.at(floor + 1, beyond)), holes, sills: [] });
  };
  for (let floor = 1; floor <= storeys.highest; floor++) {
    for (const cell of storeys.cells.values()) {
      const here = storeys.at(floor, cell.id);
      if (here === 'solid' || isIndoors(here) || storeys.isOverChannel(cell.id)) continue;
      cell.sides.forEach((side, i) => { if (storeys.standing(floor, cell.id, side).kind === 'wall') add(floor, cell, i, side); });
    }
  }
  for (const { cell, side, foot, top, width } of windows) {
    const { from, beyond } = storeys.cells.get(cell)!.sides[side];
    if (beyond === undefined) continue;
    const i = storeys.cells.get(beyond)!.sides.findIndex((other) => other.beyond === cell && pointKey(other.to) === pointKey(from));
    for (let floor = Math.floor(foot / FLOOR) + 1; (floor - 1) * FLOOR < top; floor++) {
      const wall = walls.get(wallKey(floor, beyond, i));
      if (!wall) continue;
      wall.holes.push({ from: (wall.length - width) / 2 - MOULDING, to: (wall.length + width) / 2 + MOULDING, low: foot - MOULDING, high: top + MOULDING });
      if (foot >= wall.high - FLOOR) wall.sills.push({ at: wall.length / 2, width, height: foot });
    }
  }
  return walls;
}

/** Whether a wall's foot is on the ground, in the open or in a court. */
export const isOnGround = (wall: OuterWall, castle: Pick<DressedCastle, 'storeys'>): boolean => {
  const here = castle.storeys.at(1, wall.cell);
  return wall.floor === 1 && wall.low <= 0 && (here === undefined || isRoom(here) && here.kind === 'courtyard');
};
