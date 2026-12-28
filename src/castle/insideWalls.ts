// The ways inside the castle's walls, which are half a metre thick and hollow: along each wall from corner to corner, and
// at a corner from any wall to any other that meets it there. A doorway or an arch breaks a wall off. Only a mouse gets
// through (Ed, 2026-12-27: "mouse goes through pipes and cracks"; docs/WALLS.md). Plain data, in plan coordinates.
import type { Point } from '../grid/grid';
import { isIndoors, pointKey, type Storeys } from './storeys';

/** One wall between two corners of the plan, with nothing going through it, and the rooms it has on either side: at least one. */
export interface HollowWall {
  readonly key: string;
  readonly from: Point;
  readonly to: Point;
  readonly long: number;
  /** For each room beside it, the way out of the wall into that room, level. */
  readonly rooms: readonly { readonly room: string; readonly out: Point }[];
}
export interface WallsOfFloor {
  readonly floor: number;
  readonly walls: ReadonlyMap<string, HollowWall>;
  /** The walls that meet at each corner, by the corner's `pointKey`. */
  readonly at: ReadonlyMap<string, readonly HollowWall[]>;
}

const keyOf = (from: Point, to: Point) => [pointKey(from), pointKey(to)].sort().join(' ');

/** Every hollow wall of a storey. `isTaken` says that something is set into a side of a cell's wall, such as a door that leads nowhere. */
export function hollowWalls(storeys: Storeys, floor: number, isTaken: (cell: string, side: number) => boolean = () => false): WallsOfFloor {
  const walls = new Map<string, HollowWall>();
  const broken = new Set<string>();
  for (const [id, { sides }] of storeys.cells) {
    const room = storeys.at(floor, id);
    if (!isIndoors(room)) continue;
    sides.forEach((side, i) => {
      const stands = storeys.standing(floor, id, side);
      const key = keyOf(side.from, side.to);
      if (stands.kind !== 'wall') return;
      // The other side has to be the same wall from corner to corner, and as whole.
      const beyond = side.beyond === undefined ? undefined : storeys.cells.get(side.beyond);
      const there = storeys.at(floor, side.beyond);
      const same = beyond?.sides.findIndex((other) => keyOf(other.from, other.to) === key) ?? -1;
      if (stands.opening || isTaken(id, i) || (isIndoors(there) && (same < 0 || isTaken(side.beyond!, same)))) { broken.add(key); return; }
      const [dx, dy] = [side.to[0] - side.from[0], side.to[1] - side.from[1]];
      const long = Math.hypot(dx, dy);
      // A cell's sides go round it anticlockwise, so that its room is on their left.
      const own = { room: room.id, out: [-dy / long, dx / long] as Point };
      const known = walls.get(key);
      walls.set(key, known ? { ...known, rooms: [...known.rooms, own] } : { key, from: side.from, to: side.to, long, rooms: [own] });
    });
  }
  for (const key of broken) walls.delete(key);
  const at = new Map<string, HollowWall[]>();
  for (const wall of walls.values()) for (const end of [wall.from, wall.to]) at.set(pointKey(end), [...(at.get(pointKey(end)) ?? []), wall]);
  return { floor, walls, at };
}
