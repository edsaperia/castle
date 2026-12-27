// Where on a castle's plain walls a part of a machine can go, for the makers beside this.
import { direction, leftOf } from '../../architecture/plan';
import type { Room } from '../../floorplan/floorPlan';
import type { Point } from '../../grid/grid';
import type { Vec } from '../../clatter/clatter';
import type { Building } from '../feature';
import { HALF_WALL } from '../measures';

/** A stretch of a room's wall with nothing on it: the middle of its face in plan, and the way into the room. */
export interface PlainWall { readonly room: Room; readonly cell: string; readonly beyond: string | undefined; readonly middle: Point; readonly inwards: Point; readonly length: number }

/** Every plain wall of a room at least so long, with no way, no lamp and nothing of the furniture within `clear` of its middle, and with no window unless those will do. */
export function plainWalls(castle: Building, room: Room, length: number, clear: number, isWithWindows = false): PlainWall[] {
  const { storeys, hasWindow, made: { lamps, furnishings, doors } } = castle;
  const taken = [...lamps.filter((lamp) => lamp.room === room.id).map(({ at }) => at), ...[...furnishings.pieces, ...doors.pieces].filter((piece) => piece.room === room.id).map(({ at }) => at)];
  return room.cells.flatMap((cell) => storeys.cells.get(cell)!.sides.flatMap((side, i): PlainWall[] => {
    const stand = storeys.standing(room.floor, cell, side);
    if (stand.kind !== 'wall' || stand.opening || side.length < length || !isWithWindows && hasWindow(room.floor, cell, i)) return [];
    const inwards = leftOf(direction(side.from, side.to));
    const middle: Point = [(side.from[0] + side.to[0]) / 2 + inwards[0] * HALF_WALL, (side.from[1] + side.to[1]) / 2 + inwards[1] * HALF_WALL];
    return taken.some(([x, y]) => Math.hypot(x - middle[0], y - middle[1]) < clear) ? [] : [{ room, cell, beyond: side.beyond, middle, inwards, length: side.length }];
  }));
}

/** A place before a wall in the drawing's coordinates: so far along it, out from its face, and up from the plan's ground. */
export const before = ({ middle: [x, y], inwards: [ix, iy] }: PlainWall, along: number, out: number, up: number): Vec => ({ x: x + iy * along + ix * out, y: up, z: -(y - ix * along + iy * out) });
/** The turn of a part that faces so. */
export const facing = ([x, y]: Point): number => Math.atan2(y, x);
