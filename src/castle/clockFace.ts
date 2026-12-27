// Where a castle's clock tells the hour outside (docs/MACHINES.md, *The clock*): high on the one tower that rises over the
// roofs, on the side that whoever comes to the gate sees best. It is chosen before the windows, for there is none behind it.
import { direction } from '../architecture/plan';
import type { Point } from '../grid/grid';
import type { CastleRecipe } from '../recipe/recipe';
import type { ClimbWindow } from './climbWindow';
import { FLOOR, HALF_WALL } from './measures';
import { isBuilt, type Storeys } from './storeys';

export interface ClockFace {
  readonly room: string;
  readonly cell: string;
  readonly side: number;
  /** The lower of the two storeys that it is over the middle of. */
  readonly floor: number;
  /** Its middle, on the outside of the wall: in plan, and its height. */
  readonly at: readonly [x: number, y: number, z: number];
  /** The way it faces. */
  readonly out: Point;
  readonly radius: number;
}

/** The least width of wall for it, and what is left of that at each end. */
const LEAST_SIDE = 1.6;
const ENDS = 0.07;

export const hasClock = ({ machine }: Pick<CastleRecipe, 'machine'>): boolean => machine === 'clock' || machine === 'all';

export function chooseClockFace(storeys: Storeys, climbed?: ClimbWindow): ClockFace | undefined {
  const { plan, cells } = storeys;
  const tower = hasClock(plan.recipe) && plan.rooms.find(({ rises }) => rises);
  if (!tower) return undefined;
  const [gx, gy] = plan.gate.inward;
  const floor = tower.floor + tower.floorsHigh + tower.rises! - 2;
  let [best, worth]: [ClockFace | undefined, number] = [undefined, -Infinity];
  for (const cell of tower.cells) cells.get(cell)!.sides.forEach(({ from, to, length, beyond }, side) => {
    const isClear = [floor, floor + 1].every((one) => { const own = storeys.standing(one, cell, cells.get(cell)!.sides[side]); return own.kind === 'wall' && !own.opening && !isBuilt(storeys.at(one, beyond)); });
    if (length < LEAST_SIDE || !isClear || climbed?.room === tower.id && climbed.cell === cell && climbed.side === side) return;
    // A room is on the left of its walls.
    const [dx, dy] = direction(from, to);
    const out: Point = [dy, -dx];
    const seen = -(out[0] * gx + out[1] * gy);
    if (seen <= worth + 1e-6) return;
    const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    [best, worth] = [{ room: tower.id, cell, side, floor, at: [middle[0] + out[0] * HALF_WALL, middle[1] + out[1] * HALF_WALL, floor * FLOOR], out, radius: length / 2 - ENDS }, seen];
  });
  return best;
}

export const isBehindFace = (face: ClockFace, floor: number, cell: string, side: number): boolean => face.cell === cell && face.side === side && (floor === face.floor || floor === face.floor + 1);
