// Where a castle's great spit stands (docs/MACHINES.md): the hearth on one wall of the kitchen that its heist asks for, and the
// dumb waiter on another that the hall over it has too. It is known from the plan alone, before windows and furniture, so
// that nothing else is put there.
import { direction, distance, leftOf } from '../../architecture/plan';
import type { FloorPlan, Room } from '../../floorplan/floorPlan';
import type { Point } from '../../grid/grid';
import { metres } from '../../scale';
import { SPIT } from '../../spitMeasures';
import { walksOf } from '../askedRooms';
import { overlaps, strip, type Footprint } from '../footprint';
import { lanesOf } from '../lanes';
import { HALF_WALL } from '../measures';
import type { Storeys } from '../storeys';
import type { PlainWall } from './walls';

export interface SpitWall extends PlainWall { readonly side: number }
export interface SpitWalls { readonly kitchen: Room; readonly hearth: SpitWall; readonly hall?: Room; readonly waiter?: SpitWall }

/** Before each there is floor to stand on, so deep, in grid units. */
const BEFORE = 0.35;
/** From the front of one to that of the other there is at least so much. */
const APART = 0.9;
/** Half of what one needs to walk by, 60 cm with a little to spare. */
const WALKED = 0.34;
/** What a unit nearer to the waiter is worth, against how squarely the hearth faces whoever comes in, from -1 to 1. */
const NEARER = 0.4;
const known = new WeakMap<FloorPlan, SpitWalls | undefined>();

export const hasSpit = ({ plan: { recipe: { machine } } }: Pick<Storeys, 'plan'>): boolean => machine === 'spit' || machine === 'all';

export function spitWallsOf(storeys: Storeys): SpitWalls | undefined {
  if (!hasSpit(storeys)) return undefined;
  const { plan } = storeys;
  if (!known.has(plan)) known.set(plan, find(storeys));
  return known.get(plan);
}

/** The floor under what stands against a wall. */
const footprint = (wall: PlainWall, wide: number, deep: number): Footprint => ({ at: into(wall, deep / 2), run: wall.inwards, long: deep / 2, wide: wide / 2 });
const hearthOn = (wall: PlainWall, before = 0) => footprint(wall, metres(SPIT.wide), metres(SPIT.deep) + before);
const waiterOn = (wall: PlainWall, before = 0) => footprint(wall, metres(SPIT.waiter.wide), metres(SPIT.waiter.deep) + before);

/** In the hall, what the dumb waiter comes up on, and where one stands to be served by it: nothing else is put there. */
export function waiterFloorIn(storeys: Storeys, room: string): Footprint[] {
  const { hall, waiter } = spitWallsOf(storeys) ?? {};
  return waiter && hall?.id === room ? [waiterOn(waiter, BEFORE)] : [];
}

const into = ({ middle: [x, y], inwards: [ix, iy] }: PlainWall, deep: number): Point => [x + ix * deep, y + iy * deep];

function find(storeys: Storeys): SpitWalls | undefined {
  const { plan } = storeys;
  const kitchen = plan.rooms.find(({ purpose }) => purpose === 'kitchen');
  if (!kitchen) return undefined;
  // The plan says which hall is over it, and which walls the two have.
  const under = plan.critical?.places?.flatMap((one) => (one.given && one.under && one.rooms[0] === kitchen.id ? [one.under] : []))[0];
  const hall = plan.rooms.find(({ id }) => id === under?.room);
  const isPlain = (room: Room, cell: string, i: number) => {
    const stand = storeys.standing(room.floor, cell, storeys.cells.get(cell)!.sides[i]);
    return stand.kind === 'wall' && !stand.opening;
  };
  const ways = [kitchen, ...(hall ? [hall] : [])].map((room) => plan.openings.filter(({ floor, kind, between }) => floor === room.floor && kind !== 'open' && between.some((cell) => room.cells.includes(cell)))
    .map(({ edge: [p, q] }): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]));
  // Nobody's way through either room is stood in.
  const lanes = [kitchen, ...(hall ? [hall] : [])].map((room) => { const { doorways, necks, between } = lanesOf(storeys, room); return [...doorways, ...necks, ...between]; });
  const isClear = (own: Footprint, room: number) => lanes[room].every((lane) => !overlaps(lane, own));
  /** The ways that are walked across each room, from door to door through the middles of its cells: off those as well, wherever another wall will do. */
  const walked = [kitchen, ...(hall ? [hall] : [])].map((room) => walksOf(plan).flatMap((route) => route.flatMap((spot, i): Footprint[] => {
    const next = route[i + 1];
    if (!next || spot.floor !== room.floor || next.floor !== room.floor) return [];
    return [[spot.cell, next.cell], [next.cell, spot.cell]].flatMap(([one, other]) => {
      if (!room.cells.includes(one)) return [];
      const { centre, sides } = storeys.cells.get(one)!;
      const [side] = sides.filter(({ beyond }) => beyond === other).sort((a, b) => b.length - a.length);
      return side ? [strip([...centre], [(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2], WALKED)] : [];
    });
  })));
  const isOffWays = (own: Footprint, room: number) => walked[room].every((way) => !overlaps(way, own));
  const offWays = <T,>(all: T[], isOff: (one: T) => boolean) => { const off = all.filter(isOff); return off.length ? off : all; };
  const walls = kitchen.cells.flatMap((cell) => storeys.cells.get(cell)!.sides.flatMap((side, i): SpitWall[] => {
    if (side.length < 1.5 || !isPlain(kitchen, cell, i)) return [];
    const inwards = leftOf(direction(side.from, side.to));
    return [{ room: kitchen, cell, side: i, beyond: side.beyond, inwards, length: side.length, middle: [(side.from[0] + side.to[0]) / 2 + inwards[0] * HALF_WALL, (side.from[1] + side.to[1]) / 2 + inwards[1] * HALF_WALL] }];
  }));
  const hearths = offWays(walls.filter((wall) => isClear(hearthOn(wall), 0)), (wall) => isOffWays(hearthOn(wall), 0));
  const waiters = hall ? walls.filter((wall) => under!.walls.some(({ cell, beyond }) => cell === wall.cell && beyond === wall.beyond) && isPlain(hall, wall.cell, wall.side) && isClear(waiterOn(wall), 0) && isClear(waiterOn(wall), 1)) : [];
  /** How squarely it faces whoever comes in, on average. */
  const shown = (wall: SpitWall) => ways[0].reduce((sum, way) => {
    const [x, y] = [way[0] - wall.middle[0], way[1] - wall.middle[1]];
    return sum + (x * wall.inwards[0] + y * wall.inwards[1]) / Math.max(0.1, Math.hypot(x, y));
  }, 0) / Math.max(1, ways[0].length);
  /** The rope goes from one to the other inside the kitchen. */
  const isJoined = (a: SpitWall, b: SpitWall) => {
    const [from, to] = [into(a, metres(SPIT.front + 0.2)), into(b, metres(SPIT.waiter.winder.out))];
    return !overlaps(hearthOn(a, BEFORE), waiterOn(b, BEFORE)) && distance(from, to) > APART && Array.from({ length: 21 }, (_, k) => k / 20).every((t) => kitchen.cells.includes(storeys.cellAt(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t) ?? ''));
  };
  const pairs = hearths.flatMap((hearth) => waiters.filter((waiter) => waiter !== hearth && isJoined(hearth, waiter)).map((waiter) => ({ hearth, waiter, worth: shown(hearth) - NEARER * distance(hearth.middle, waiter.middle) })));
  const best = offWays(pairs, ({ waiter }) => isOffWays(waiterOn(waiter), 0) && isOffWays(waiterOn(waiter), 1)).sort((a, b) => b.worth - a.worth)[0];
  if (best) return { kitchen, hall, hearth: best.hearth, waiter: best.waiter };
  const alone = hearths.sort((a, b) => shown(b) - shown(a))[0];
  return alone && { kitchen, hearth: alone };
}

/** Whether a wall is the hearth's or the waiter's, on a floor: it has no window, and nothing else stands or hangs there. */
export function isBySpit(storeys: Storeys, floor: number, cell: string, side: number): boolean {
  const walls = spitWallsOf(storeys);
  if (!walls) return false;
  const { kitchen, hearth, waiter } = walls;
  const isIt = (wall: SpitWall | undefined) => wall?.cell === cell && wall.side === side;
  return isIt(waiter) && (floor === kitchen.floor || floor === kitchen.floor + 1) || isIt(hearth) && floor === kitchen.floor;
}

/** The floor that the hearth and the waiter's shaft take in a room; or with `isBefore`, that with the floor before them, where somebody stands to use them. */
export function spitBodiesIn(storeys: Storeys, room: string, isBefore = false): Footprint[] {
  const walls = spitWallsOf(storeys);
  if (!walls) return [];
  const { kitchen, hall, hearth, waiter } = walls;
  const more = isBefore ? BEFORE : 0;
  return [...(room === kitchen.id ? [hearthOn(hearth, more)] : []), ...(waiter && (room === kitchen.id || room === hall?.id) ? [waiterOn(waiter, more)] : [])];
}

/** Whether the hearth, the waiter or the rope between them is in a cell: no chandelier hangs there, before what one is to see. */
export function isBeforeSpit(storeys: Storeys, room: string, cell: string): boolean {
  const walls = spitWallsOf(storeys);
  if (!walls) return false;
  const { kitchen, hall, hearth, waiter } = walls;
  return room === kitchen.id && (cell === hearth.cell || cell === waiter?.cell) || waiter !== undefined && room === hall?.id && cell === waiter.cell;
}
