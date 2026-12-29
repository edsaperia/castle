// The lever on the wall of a room whose floor of large square stones (`slabs.ts`) has false ones among them: over, it locks
// them. Every castle has them, whether or not anybody comes to cross such a floor (src/minigames/trap/). Each is a machine's
// lever, as the great spit's is, and is drawn as that. Plain data.
import type { Point } from '../grid/grid';
import type { Part } from '../machines/machine';
import { TRAP } from '../minigames/trap/measures';
import { metres } from '../scale';
import type { Building } from './feature';
import { floorOf } from './floorOf';
import { before, plainWalls, type PlainWall } from './machines/walls';
import { FLOOR } from './measures';
import { SLAB, slabAt, slabMiddle, SLAB_WAYS } from './slabs';
import { isIndoors } from './storeys';

/** Its pin is so high, and it is so long; its wall is as long as this and clear so far to each side. */
export const FLOOR_LEVER = { up: metres(1.05), long: metres(0.75), wall: metres(0.8), clear: metres(0.55) } as const;
/** A room of fewer cells is too small for such a floor. */
const LEAST_CELLS = 3;
/** As many of a floor's stones have to be in the room, of the smallest there is. */
const ENOUGH = 0.7;
/** The first stones are at most so far out from the wall. */
export const FROM_WALL = metres(1.5);

const SIZES = [...new Map(Object.values(TRAP).map(({ size }) => [size.join(), size])).values()].reverse();

type Step = readonly [column: number, row: number];
/** One way for a floor to lie by a lever, on the lattice: its near left stone, a step to its right and one away, and the row that the lever is at the end of. */
export interface Lying { readonly at: Step; readonly right: Step; readonly away: Step; readonly row: number }

/** The step on the lattice that goes the way a wall faces, or nothing where it lies across the stones. */
export function stepOut([ix, iy]: Point): Step | undefined {
  for (const [k, [a, b]] of SLAB_WAYS.entries()) for (const sign of [1, -1]) if (sign * (a * ix + b * iy) > 0.999) return k ? [0, sign] : [sign, 0];
  return undefined;
}

/**
 * Every way for a floor of a size to lie by a lever that is on the wall behind `stone`, where `out` goes from that wall: with
 * the wall at its right end, and the lever at the end of any row; or with it along its far side, and the lever over the
 * right end of that.
 */
export function lyingBy([column, row]: Step, [c, r]: Step, [wide, high]: readonly [number, number]): Lying[] {
  const lying = (right: Step, away: Step, u: number, v: number): Lying => ({ at: [column - right[0] * u - away[0] * v, row - right[1] * u - away[1] * v], right, away, row: v });
  // Away is a quarter to the left of right, seen from above.
  const ends = Array.from({ length: high }, (_, v) => lying([-c, -r], [r, -c], wide - 1, v));
  return [...ends, lying([-r, c], [-c, -r], wide - 1, high - 1)];
}

/** How large a floor of whole stones there is by a wall: over 0 where there is one at all. */
function roomBefore({ middle: [x, y], inwards }: PlainWall, isWhole: (column: number, row: number) => boolean): number {
  const step = stepOut(inwards);
  if (!step) return 0;
  for (let out = SLAB / 2; out < FROM_WALL; out += SLAB / 2) {
    const stone = slabAt([x + inwards[0] * out, y + inwards[1] * out]);
    if (!isWhole(...stone)) continue;
    for (const [i, [wide, high]] of SIZES.entries()) {
      const most = Math.max(...lyingBy(stone, step, [wide, high]).map(({ at, right, away }) => {
        let count = 0;
        for (let v = 0; v < high; v++) for (let u = 0; u < wide; u++) if (isWhole(at[0] + right[0] * u + away[0] * v, at[1] + right[1] * u + away[1] * v)) count++;
        return count / (wide * high);
      }));
      if (most >= ENOUGH) return SIZES.length - i + most;
    }
  }
  return 0;
}

/** One for each room that has space for such a floor, on the plain wall with the most of it before it. */
export function makeFloorLevers(castle: Building): Part[] {
  const { storeys, chance, workRooms, made } = castle;
  return storeys.plan.rooms.flatMap((room): Part[] => {
    if (!isIndoors(room) || room.cells.length < LEAST_CELLS || storeys.dropOf(room) || floorOf(room, workRooms, chance, storeys.plan) !== 'Slab floor') return [];
    const own = new Set(room.cells);
    // What stands on the floor, as the round of the size that it is.
    const things = made.furnishings.pieces.filter((piece) => piece.room === room.id && piece.block).map(({ model, at }) => { const { width, length } = made.furnishings.models[model]; return { at, reach: (width + length) / 4 }; });
    const known = new Map<string, boolean>();
    const isWhole = (column: number, row: number) => {
      const key = `${column} ${row}`;
      let is = known.get(key);
      if (is === undefined) {
        const [x, y] = slabMiddle(column, row);
        const half = SLAB * 0.47 * Math.SQRT2;
        // Its corners are on the plan's own ways, for it lies turned an eighth.
        is = things.every(({ at, reach }) => Math.hypot(at[0] - x, at[1] - y) > reach + SLAB * 0.4) && ([[0, 0], [half, 0], [-half, 0], [0, half], [0, -half]] as const).every(([dx, dy]) => own.has(storeys.cellAt(x + dx, y + dy) ?? ''));
        known.set(key, is);
      }
      return is;
    };
    const holes = made.mouseholes.holes.filter((hole) => hole.room === room.id);
    const isFree = ({ middle: [x, y] }: PlainWall) => holes.every(({ at: [a, b] }) => Math.hypot(a - x, b - y) > FLOOR_LEVER.clear);
    const best = plainWalls(castle, room, FLOOR_LEVER.wall, FLOOR_LEVER.clear).filter(isFree)
      .map((wall) => ({ wall, worth: roomBefore(wall, isWhole) })).filter(({ worth }) => worth > 0)
      .sort((a, b) => b.worth - a.worth)[0];
    if (!best) return [];
    const inwards: Point = best.wall.inwards;
    return [{ id: `floor lever ${room.id}`, kind: 'lever', room: room.id, at: before(best.wall, 0, 0, (room.floor - 1) * FLOOR + FLOOR_LEVER.up), yaw: Math.atan2(inwards[0], -inwards[1]), size: FLOOR_LEVER.long, rate: 0, ends: true }];
  });
}

// How far over each has been thrown, from 0 to 1, for its drawing to find: in the castle being walked in.
let current: { readonly dressed: object; readonly over: Map<string, number> } | undefined;
export const throwFloorLever = (dressed: object, room: string, share: number): void => {
  if (current?.dressed !== dressed) current = { dressed, over: new Map() };
  current.over.set(room, share);
};
export const floorLeverOver = (dressed: object, room: string): number => (current?.dressed === dressed ? current.over.get(room) : undefined) ?? 0;
/** All of them as one finds them, for another go. */
export const resetFloorLevers = (): void => { current = undefined; };
