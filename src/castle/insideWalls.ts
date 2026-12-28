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
  readonly rooms: readonly { readonly room: string; readonly cell: string; readonly out: Point }[];
}
export interface WallsOfFloor {
  readonly floor: number;
  readonly walls: ReadonlyMap<string, HollowWall>;
  /** The walls that meet at each corner, by the corner's `pointKey`. */
  readonly at: ReadonlyMap<string, readonly HollowWall[]>;
}

export const wallKey = (from: Point, to: Point) => [pointKey(from), pointKey(to)].sort().join(' ');

/** Every hollow wall of a storey. `isTaken` says that something is set into a side of a cell's wall, such as a door that leads nowhere. */
export function hollowWalls(storeys: Storeys, floor: number, isTaken: (cell: string, side: number) => boolean = () => false): WallsOfFloor {
  const walls = new Map<string, HollowWall>();
  const broken = new Set<string>();
  for (const [id, { sides }] of storeys.cells) {
    const room = storeys.at(floor, id);
    if (!isIndoors(room)) continue;
    sides.forEach((side, i) => {
      const stands = storeys.standing(floor, id, side);
      const key = wallKey(side.from, side.to);
      if (stands.kind !== 'wall') return;
      // The other side has to be the same wall from corner to corner, and as whole.
      const beyond = side.beyond === undefined ? undefined : storeys.cells.get(side.beyond);
      const there = storeys.at(floor, side.beyond);
      const same = beyond?.sides.findIndex((other) => wallKey(other.from, other.to) === key) ?? -1;
      if (stands.opening || isTaken(id, i) || (isIndoors(there) && (same < 0 || isTaken(side.beyond!, same)))) { broken.add(key); return; }
      const [dx, dy] = [side.to[0] - side.from[0], side.to[1] - side.from[1]];
      const long = Math.hypot(dx, dy);
      // A cell's sides go round it anticlockwise, so that its room is on their left.
      const own = { room: room.id, cell: id, out: [-dy / long, dx / long] as Point };
      const known = walls.get(key);
      walls.set(key, known ? { ...known, rooms: [...known.rooms, own] } : { key, from: side.from, to: side.to, long, rooms: [own] });
    });
  }
  for (const key of broken) walls.delete(key);
  const at = new Map<string, HollowWall[]>();
  for (const wall of walls.values()) for (const end of [wall.from, wall.to]) at.set(pointKey(end), [...(at.get(pointKey(end)) ?? []), wall]);
  return { floor, walls, at };
}

export const otherEnd = (wall: HollowWall, end: string): Point => (pointKey(wall.from) === end ? wall.to : wall.from);
const far = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The shortest way over corners from one hole to each other hole on its floor, no longer than may be. */
export function* waysInside<Hole extends { readonly at: Point; readonly wall: string }>({ walls, at }: Pick<WallsOfFloor, 'walls' | 'at'>, hole: Pick<Hole, 'at' | 'wall'>, holes: readonly Hole[], most: number): Generator<{ hole: Hole; corners: Point[]; along: HollowWall[]; long: number }> {
  const first = walls.get(hole.wall);
  if (!first) return;
  interface Step { corner: Point; long: number; before?: Step; by: HollowWall }
  const best = new Map<string, Step>();
  const open: Step[] = [first.from, first.to].map((corner) => ({ corner, long: far(hole.at, corner), by: first }));
  while (open.length) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (open[i].long < open[k].long) k = i;
    const [step] = open.splice(k, 1);
    const key = pointKey(step.corner);
    if (step.long > most || best.has(key)) continue;
    best.set(key, step);
    for (const wall of at.get(key) ?? []) if (wall !== step.by) open.push({ corner: otherEnd(wall, key), long: step.long + wall.long, before: step, by: wall });
  }
  for (const goal of holes) {
    const wall = walls.get(goal.wall);
    if (!wall || goal === hole || wall === first) continue;
    const [end] = [wall.from, wall.to].flatMap((corner) => { const step = best.get(pointKey(corner)); return step && step.by !== wall ? [{ step, long: step.long + far(corner, goal.at) }] : []; }).sort((a, b) => a.long - b.long);
    if (!end || end.long > most) continue;
    const corners: Point[] = [];
    const along: HollowWall[] = [];
    for (let step: Step | undefined = end.step; step; step = step.before) { corners.unshift(step.corner); along.unshift(step.by); }
    yield { hole: goal, corners, along: [...along, wall], long: end.long };
  }
}

/** The same, but along one wall that has to be gone by on the way: to its middle first, and on from its other end by corners not yet come to. */
export function* waysPast<Hole extends { readonly at: Point; readonly wall: string }>({ walls, at }: Pick<WallsOfFloor, 'walls' | 'at'>, hole: Pick<Hole, 'at' | 'wall'>, by: HollowWall, holes: readonly Hole[], most: number): Generator<{ hole: Hole; corners: Point[]; along: HollowWall[]; long: number }> {
  const middle = { at: [(by.from[0] + by.to[0]) / 2, (by.from[1] + by.to[1]) / 2] as Point, wall: by.key };
  for (const there of waysInside({ walls, at }, hole, [middle], most)) {
    const used = new Set(there.corners.map(pointKey));
    const first = walls.get(hole.wall)!;
    const isLeft = (wall: HollowWall) => wall === by || (wall !== first && !used.has(pointKey(wall.from)) && !used.has(pointKey(wall.to)));
    const left = { walls: new Map([...walls].filter(([, wall]) => isLeft(wall))), at: new Map([...at].map(([key, all]) => [key, used.has(key) ? [] : all.filter(isLeft)])) };
    for (const on of waysInside(left, middle, holes, most - there.long)) {
      yield { hole: on.hole, corners: [...there.corners, ...on.corners], along: [...there.along, ...on.along.slice(1)], long: there.long + on.long };
    }
  }
}

export type Turn = 'left' | 'right' | 'straight on' | 'sharp left' | 'sharp right';
/** How far to the left one turns at a place, between two others: from -π to π. */
export function turnAt(from: Point, at: Point, to: Point): number {
  const [ax, ay, bx, by] = [at[0] - from[0], at[1] - from[1], to[0] - at[0], to[1] - at[1]];
  return Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
}
export const nameOf = (turn: number): Turn => (Math.abs(turn) < 0.42 ? 'straight on' : `${Math.abs(turn) > 1.9 ? 'sharp ' : ''}${turn > 0 ? 'left' : 'right'}` as Turn);
