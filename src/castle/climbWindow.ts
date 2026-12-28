// The window that a heist's climber comes in by (docs/MINIGAMES.md, *The climb*): a high one, over a tall, straight wall
// with open air before it. What stands before a wall (towers, spires, roofs) is only known once the stone is dressed, so it
// is chosen then, among all the high rooms, for the shortest way on to the climber's first stop. Then the dressing opens
// that window and keeps buttresses, banners and other windows off the wall below it.
import { direction, distance, leftOf } from '../architecture/plan';
import type { Room, Route, Spot } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import type { OnWall } from './dressCastle';
import { metres } from '../scale';
import { FLOOR, HALF_WALL, PIER } from './measures';
import { piersUnder } from './piersUnder';
import type { RoofCell } from './roofs';
import { isRoom, type PlanCell, type Side, type Storeys } from './storeys';

/** Lower than this, 12 m over the ground, it is not high. */
const LOWEST = 4;
/** A lower castle has no such window, but for one with a tower built for it: its highest floor is the top room's. */
export const LEAST_FLOORS = LOWEST + 1;
/** Clear storeys of wall under it, open air straight out from it in grid units, and width of straight wall: the least that will do, and the most that is any better. */
const CLEAR = { least: 2, most: 5 } as const;
const AIR = { least: 2.4, most: 4.5, step: 0.35 } as const;
const WIDE = { least: 2.3, most: 6, step: 0.1 } as const;
/** No more cells than this from it to the first stop, about 90 m: the climb is the opening, and not a long walk after it. */
const FURTHEST = 38;
/** Beyond this many, each counts twice. */
const NEAR = 14;
/** The least width of the wall it is in. */
const LEAST_SIDE = 1.2;
/** What stands so near a walkway's wall may be on the walkway. */
const WALKWAY = 0.7;
/** The wall is climbed no nearer than this to its ends, where another may stand out from it. */
const ENDS = 0.2;
/** No further than this is looked for how much is seen from the wall, in grid units. */
const VIEW = 20;
/** The window's middle is so far from both ends of it. */
const BESIDE = 0.5;
/** What each is worth, in cells walked to the first stop. A room that somebody has a stop in is had only where there is no other: whoever climbs in has a door to go through first. */
const WORTH = { stop: 1000, storey: 8, air: 2, wide: 1.5, room: 5, view: 0.8 } as const;
/** A bridge's pier whose middle is so near the wall is in the way of the climb, whose camera needs 3.6 m, as far as this to each side of it. */
const PIER_BEFORE = { out: metres(3.6) + PIER, aside: PIER + 0.1 } as const;
/** Not a window to come in by: outside, or no floor to drop on to. */
const NOT_IN: ReadonlySet<Room['kind']> = new Set(['bridge', 'wallWalk', 'stairTower', 'straightStair', 'stairwell', 'topRoom', 'courtyard', 'cloister', 'gateHall']);

export interface ClimbWindow {
  readonly room: string;
  readonly floor: number;
  readonly cell: string;
  readonly side: number;
  /** The wall that is climbed, up to the top of the window's storey. Its inside is on the left of the way from one end to the other. */
  readonly wall: OnWall;
  /** The way on from it, cell by cell, from the open one before it to the climber's first stop. */
  readonly way: readonly { floor: number; cell: string }[];
}

/** Every cell that can be walked to from a room, but not through the top room: how many cells it is, and the next on the way back. */
function walkFrom(storeys: Storeys, room: string): ReadonlyMap<string, { far: number; back?: string }> {
  const { plan, cells } = storeys;
  const next = new Map<string, string[]>();
  const join = (one: string, other: string) => {
    for (const [a, b] of [[one, other], [other, one]]) next.set(a, [...(next.get(a) ?? []), b]);
  };
  for (const { floor, between: [one, other] } of plan.openings) join(`${floor} ${one}`, `${floor} ${other}`);
  for (const { bottom, top } of plan.stairs) join(`${bottom.floor} ${bottom.cell}`, `${top.floor} ${top.cell}`);
  const own = plan.rooms.find(({ id }) => id === room);
  const steps = new Map<string, { far: number; back?: string }>((own?.cells ?? []).map((cell) => [`${own!.floor} ${cell}`, { far: 0 }]));
  for (const [key, { far }] of steps) {
    const [at, cell] = key.split(' ');
    const floor = Number(at);
    const here = storeys.at(floor, cell);
    const beside = cells.get(cell)!.sides.flatMap(({ beyond }) => (beyond !== undefined && isRoom(here) && storeys.at(floor, beyond) === here ? [`${floor} ${beyond}`] : []));
    for (const to of [...beside, ...(next.get(key) ?? [])]) {
      if (steps.has(to)) continue;
      const [f, c] = to.split(' ');
      const there = storeys.at(Number(f), c);
      if (isRoom(there) && there.kind !== 'topRoom') steps.set(to, { far: far + 1, back: key });
    }
  }
  return steps;
}

/** The best window to climb to in a castle whose heist has someone come in by one, if it has any that will do. `isFree` says whether a wall can have a window. Unless `areThereBridges`, it is the one that it would have but for their piers. */
export function chooseClimbWindow(storeys: Storeys, roofs: ReadonlyMap<string, RoofCell>, isFree: (room: Room, cell: PlanCell, side: number) => boolean, areThereBridges = true): ClimbWindow | undefined {
  const { stops } = storeys.plan.critical ?? { stops: [] };
  const who = stops.find(({ asked }) => asked.wayIn === 'by a window')?.asked.who;
  const first = stops.find((stop) => stop.given && stop.asked.who === who && !stop.asked.wayIn);
  if (who === undefined || !first?.given) return undefined;
  const steps = walkFrom(storeys, first.room);
  const stopsIn = new Set(stops.flatMap((stop) => (stop.given && !stop.asked.wayIn ? [stop.room] : [])));
  // A tower built for it is where it is climbed to, however low the castle. No other wall is looked at.
  const tower = storeys.plan.climbingTower?.window;
  let best: { window: Omit<ClimbWindow, 'way'>; cost: number } | undefined;
  for (const room of storeys.plan.rooms) {
    if ((tower === undefined ? room.floor < LOWEST : room.id !== tower) || room.openToSky || NOT_IN.has(room.kind)) continue;
    for (const id of room.cells) {
      const far = steps.get(`${room.floor} ${id}`)?.far;
      if (far === undefined || (tower === undefined && far > FURTHEST)) continue;
      const cell = storeys.cells.get(id)!;
      cell.sides.forEach((side, i) => {
        if (side.length < LEAST_SIDE || !isFree(room, cell, i)) return;
        const found = wallBelow(storeys, roofs, room.floor, side, areThereBridges ? bridgePiersOf(storeys) : []);
        if (!found) return;
        const { clear, air, view, wall } = found;
        const wide = distance(wall.from, wall.to);
        const cost = far + Math.max(0, far - NEAR) - WORTH.storey * clear - WORTH.air * air - WORTH.view * view - WORTH.wide * Math.min(WIDE.most, wide) + (room.kind === 'corridor' ? WORTH.room : 0) + (stopsIn.has(room.id) ? WORTH.stop : 0);
        if (!best || cost < best.cost - 1e-9) best = { window: { room: room.id, floor: room.floor, cell: id, side: i, wall }, cost };
      });
    }
  }
  if (!best) return undefined;
  const { floor, cell, side } = best.window;
  const way = [{ floor, cell: storeys.cells.get(cell)!.sides[side].beyond! }];
  for (let key: string | undefined = `${floor} ${cell}`; key; key = steps.get(key)?.back) way.push({ floor: Number(key.split(' ')[0]), cell: key.split(' ')[1] });
  return { ...best.window, way };
}

/**
 * The way on from a window as it is kept clear of furniture: all of it but the middles of the rooms that the heist asked
 * for. Those need their tables and shelves to be known by, and every room keeps a lane from door to door besides.
 */
export function roundStops(storeys: Storeys, way: ClimbWindow['way']): Route[] {
  const roomOf = ({ floor, cell }: Spot) => storeys.at(floor, cell);
  const ways: Route[] = [[]];
  way.forEach((spot, i) => {
    const room = roomOf(spot);
    const isInside = isRoom(room) && room.purpose !== undefined && [way[i - 1], way[i + 1]].every((beside) => beside === undefined || roomOf(beside) === room);
    if (!isInside) ways.at(-1)!.push(spot);
    else if (ways.at(-1)!.length > 0) ways.push([]);
  });
  return ways.filter((one) => one.length > 0);
}

/** Whether a balcony, or a stair up a wall, is at a place in the open on a floor. */
const isAtWalkway = ({ plan: { walkways } }: Storeys, one: number, at: Point) => walkways.some(({ kind, floor, sides }) =>
  (kind === 'outsideStair' ? one <= floor : one === floor) && sides.some(({ edge: [from, to] }) => {
    const along = direction(from, to);
    const s = Math.max(0, Math.min(distance(from, to), (at[0] - from[0]) * along[0] + (at[1] - from[1]) * along[1]));
    return Math.hypot(from[0] + along[0] * s - at[0], from[1] + along[1] * s - at[1]) < WALKWAY;
  }));

const known = new WeakMap<Storeys, readonly { at: Point; floor: number }[]>();
/** The piers that come down from the castle's bridges, storey by storey. */
function bridgePiersOf(storeys: Storeys): readonly { at: Point; floor: number }[] {
  let piers = known.get(storeys);
  if (!piers) known.set(storeys, piers = [...piersUnder(storeys, storeys.plan.rooms.filter(({ kind }) => kind === 'bridge'))]);
  return piers;
}

/** The plain wall under and beside a side of a high room, if it is one to climb. */
function wallBelow(storeys: Storeys, roofs: ReadonlyMap<string, RoofCell>, floor: number, { from, to, length }: Side, bridgePiers: readonly { at: Point; floor: number }[]): { clear: number; air: number; view: number; wall: OnWall } | undefined {
  const along = direction(from, to);
  const inwards = leftOf(along);
  const place = (s: number, out: number): Point => [from[0] + along[0] * s - inwards[0] * out, from[1] + along[1] * s - inwards[1] * out];
  const isOpen = (one: number, at: Point) => {
    const cell = storeys.cellAt(...at);
    return storeys.at(one, cell) === undefined && !roofs.has(`${one} ${cell}`) && !isAtWalkway(storeys, one, at);
  };
  const piers = bridgePiers.map(({ at: [x, y], floor }) => ({ floor, s: (x - from[0]) * along[0] + (y - from[1]) * along[1], out: -((x - from[0]) * inwards[0] + (y - from[1]) * inwards[1]) })).filter(({ out }) => out > 0 && out < PIER_BEFORE.out);
  const hasAir = (one: number, s: number) => [0.35, 0.8, 1.2, 1.6, 2, AIR.least].every((out) => isOpen(one, place(s, out))) && !piers.some((pier) => pier.floor === one && Math.abs(pier.s - s) < PIER_BEFORE.aside);
  /** Whether there is wall on a floor so far along it, with air before it. */
  const isWall = (one: number, s: number) => {
    const inside = storeys.at(one, storeys.cellAt(...place(s, -HALF_WALL - 0.15)));
    return (inside === 'solid' || isRoom(inside) && !inside.openToSky) && hasAir(one, s);
  };
  const middle = length / 2;
  if (!hasAir(floor, middle)) return undefined;
  let clear = 0;
  while (clear < CLEAR.most && floor - clear > 1 && isWall(floor - clear - 1, middle)) clear++;
  if (clear < CLEAR.least) return undefined;
  const floors = Array.from({ length: CLEAR.least + 1 }, (_, i) => floor - i);
  let air: number = AIR.most;
  for (const one of floors) for (let out = AIR.step; out < air; out += AIR.step) if (!isOpen(one, place(middle, out))) air = out;
  if (air < AIR.least) return undefined;
  // How far one sees along the wall and away from it, to the better side: over a court there is only another wall.
  const view = Math.max(...[-1, 1].map((way) => {
    let far = 0;
    while (far < VIEW && isOpen(floor - 1, place(middle + way * far * 0.8, AIR.least + far * 0.6))) far++;
    return far;
  }));
  const reach = (way: 1 | -1) => {
    let s = middle;
    while (Math.abs(s + way * WIDE.step - middle) <= WIDE.most / 2 + 1 && hasAir(floor, s + way * WIDE.step) && floors.slice(1).every((one) => isWall(one, s + way * WIDE.step))) s += way * WIDE.step;
    return s;
  };
  const [near, end] = [reach(-1) + ENDS, reach(1) - ENDS];
  if (end - near < WIDE.least || Math.min(middle - near, end - middle) < BESIDE) return undefined;
  /** Whether a room stands there, or the roof of one below: a court is only ground. */
  const isStanding = (one: number, at: Point) => {
    const cell = storeys.cellAt(...at);
    const there = storeys.at(one, cell);
    return there === 'solid' || isRoom(there) && there.kind !== 'courtyard' || roofs.has(`${one} ${cell}`);
  };
  // Down to whatever stands against a part of it lower down, such as a bridge at one end.
  let bare: number = CLEAR.least;
  const isBare = (one: number) => { for (let s = near; s <= end; s += WIDE.step) if ([0.35, 0.8].some((out) => isStanding(one, place(s, out)))) return false; return true; };
  while (bare < clear && isBare(floor - bare - 1)) bare++;
  return { clear, air, view, wall: { from: place(near, 0), to: place(end, 0), low: (floor - 1 - bare) * FLOOR, high: floor * FLOOR } };
}

/** Whether a side of a cell is right under the window that is climbed to: there is no other window in that part of the wall. */
export function isUnderIt(storeys: Storeys, { cell, side, floor: top, wall: { low } }: ClimbWindow, floor: number, { from, to }: Pick<Side, 'from' | 'to'>): boolean {
  const own = storeys.cells.get(cell)!.sides[side];
  const middle = ([ax, ay]: Point, [bx, by]: Point): Point => [(ax + bx) / 2, (ay + by) / 2];
  return floor < top && floor * FLOOR > low && distance(middle(from, to), middle(own.from, own.to)) < 0.3;
}

/** Whether something that goes from one place in plan to another, between two heights, stands before the wall that is climbed or its window. */
export function isBeforeClimb({ wall }: Pick<ClimbWindow, 'wall'>, from: Point, to: Point, low: number, high: number): boolean {
  if (high <= wall.low || low >= wall.high) return false;
  const along = direction(wall.from, wall.to);
  const inwards = leftOf(along);
  const length = distance(wall.from, wall.to);
  return [0, 0.25, 0.5, 0.75, 1].some((share) => {
    const [dx, dy] = [from[0] + (to[0] - from[0]) * share - wall.from[0], from[1] + (to[1] - from[1]) * share - wall.from[1]];
    const [s, out] = [dx * along[0] + dy * along[1], -(dx * inwards[0] + dy * inwards[1])];
    return s > -0.4 && s < length + 0.4 && out > -0.1 && out < AIR.most;
  });
}
