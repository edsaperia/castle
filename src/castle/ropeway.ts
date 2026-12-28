// Where Bat's rope goes for Fox to walk later (docs/ROPES.md, *In a heist*): from a window of one room, high up, across the
// open to a window of another, chosen as the castle is dressed, as Fox's ledges are. It is the one that saves Fox most of a
// way on foot, if it saves enough: the castle has it for that, and opens both windows.
import { cellAt } from '../architecture/planCells';
import type { Point } from '../grid/grid';
import type { FloorPlan, Passage, Room } from '../floorplan/floorPlan';
import { buildNavGraph, distancesFrom } from '../guards/navigation';
import { fits } from '../play/body';
import type { Level } from '../player/level';
import { isBare, type Strung } from '../ropes/stringing';
import { metres } from '../scale';
import { isBeforeClimb, type ClimbWindow } from './climbWindow';
import type { OnWall } from './dressCastle';
import { FLOOR, HALF_WALL } from './measures';
import type { CastleLedge, LedgeEnd } from './ledges';
import { isRoom, type Storeys } from './storeys';

/** It is so long, from wall to wall; comes to each wall no more aslant than this (a cosine); and has air all along, looked at so often. */
const LONG = { least: metres(5), most: metres(15), best: metres(10) } as const;
const SQUARE = 0.7;
const STEP = 0.2;
/** No lower than this floor: the floor under it is open as well. */
const LOWEST = 2;
const LEAST_SIDE = 0.99;
/** Kept clear about each window: so far to each side of its middle, over its foot and under it. */
const CLEAR = { aside: 0.6, over: 1.3, under: 0.35 } as const;
/** It saves at least so much of the walk, and that share of it. */
const SAVES = { least: metres(12), share: 0.12 } as const;
const NOT_TO: ReadonlySet<Room['kind']> = new Set(['stairTower', 'straightStair', 'stairwell', 'bridge', 'wallWalk', 'courtyard', 'cloister', 'topRoom']);

export interface RopewayEnd extends LedgeEnd { /** The level way out of its wall, of length 1. */ readonly out: Point }
export interface Ropeway {
  readonly passage: Passage;
  readonly floor: number;
  /** The foot of both its windows, which it lies over. */
  readonly foot: number;
  readonly ends: readonly [RopewayEnd, RopewayEnd];
  /** How long Fox's way is on foot, and by it. */
  readonly walked: number;
  readonly saved: number;
}

/** `isFree` says whether a wall can have a window. The window that is climbed to and those of the ledges are left as they are. */
export function chooseRopeway(storeys: Storeys, sill: number, climbTo: ClimbWindow | undefined, ledges: readonly CastleLedge[], isFree: (room: Room, cell: string, side: number) => boolean): Ropeway | undefined {
  const { plan } = storeys;
  const { stops = [], ways = [] } = plan.critical ?? {};
  // The asks of a heist say who has each stop: only Bat strings one, and Fox walks it once he has.
  const whoAt = (i: number) => (stops[i]?.asked as { who?: string } | undefined)?.who;
  const strung = stops.findIndex(({ asked, given }, i) => given && !asked.wayIn && whoAt(i) === 'bat');
  if (strung < 0) return undefined;
  // Where he sets out from: in a new round, from where the last one ended, whoever ended it (`goingOn.ts`), and otherwise from
  // his own stop before. Those that a heist passes over are gone back past.
  const roundAt = (i: number) => (stops[i].asked as { round?: number }).round ?? 0;
  const wants = new Set(ways.flatMap(({ asked }) => (asked.kinds?.includes('balanced') ? [asked.to] : [])));
  const later = stops.flatMap((stop, i) => {
    if (!stop.given || i <= strung || whoAt(i) !== 'fox' || !wants.has(stop.asked.id)) return [];
    const isNewRound = roundAt(i - 1) !== roundAt(i);
    const before = stops.slice(0, i).flatMap((one, k) => (one.given && (isNewRound ? !one.asked.wayIn && roundAt(k) === roundAt(i - 1) : whoAt(k) === 'fox') ? [one.room] : [])).reverse();
    return before.map((from, skips) => ({ from, to: stop.room, skips }));
  }).sort((one, other) => one.skips - other.skips);
  if (!later.length) return undefined;

  const graph = buildNavGraph(storeys);
  const placeOf = new Map(graph.cell.flatMap((cell, id) => (graph.kind[id] === 'cell' ? [[`${graph.room[id]} ${cell}`, id] as const] : [])));
  const placeIn = (room: string) => graph.room.findIndex((own, id) => own === room && graph.next[id].length > 0);
  const isAir = (floor: number, cell: string | undefined) => {
    if (cell === undefined) return true;
    const room = storeys.at(floor, cell);
    return room !== 'solid' && (!isRoom(room) || (room.openToSky && room.kind !== 'wallWalk' && room.kind !== 'bridge'));
  };
  const isTaken = (floor: number, cell: string, side: number) => (climbTo?.cell === cell && climbTo.side === side) || ledges.some((ledge) => ledge.floor === floor && ledge.ends.some((end) => end.cell === cell && end.side === side));
  const walls = plan.rooms.filter((room) => room.floor >= LOWEST && !room.openToSky && !NOT_TO.has(room.kind)).flatMap((room) => room.cells.flatMap((cell) => {
    const { sides, centre } = storeys.cells.get(cell)!;
    const place = placeOf.get(`${room.id} ${cell}`);
    return place === undefined ? [] : sides.flatMap(({ from, to, length, beyond }, side) => {
      if (length < LEAST_SIDE || !isAir(room.floor, beyond) || !isAir(room.floor - 1, beyond) || isTaken(room.floor, cell, side) || !isFree(room, cell, side)) return [];
      const at: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
      let out: Point = [(to[1] - from[1]) / length, (from[0] - to[0]) / length];
      if (out[0] * (at[0] - centre[0]) + out[1] * (at[1] - centre[1]) < 0) out = [-out[0], -out[1]];
      return [{ room, cell, side, at, out, place }];
    });
  }));
  type Wall = (typeof walls)[number];
  const isOpen = (one: Wall, other: Wall, long: number) => {
    const { floor } = one.room;
    for (let far = 0.3; far < long - 0.3; far += STEP) {
      const k = far / long;
      const cell = cellAt(plan.floors[0].cuts, storeys.cells, one.at[0] + (other.at[0] - one.at[0]) * k, one.at[1] + (other.at[1] - one.at[1]) * k);
      if (!isAir(floor, cell) || !isAir(floor - 1, cell)) return false;
    }
    return true;
  };
  for (const way of later) {
    const [from, to] = [placeIn(way.from), placeIn(way.to)];
    if (from < 0 || to < 0) continue;
    const [there, back] = [distancesFrom(graph, from), distancesFrom(graph, to)];
    const walked = there.get(to);
    if (walked === undefined) continue;
    const found: { one: Wall; other: Wall; long: number; way: number; worth: number }[] = [];
    for (const one of walls) for (const other of walls) {
      if (one.room === other.room || one.room.floor !== other.room.floor) continue;
      const [dx, dy] = [other.at[0] - one.at[0], other.at[1] - one.at[1]];
      const long = Math.hypot(dx, dy);
      if (long < LONG.least || long > LONG.most) continue;
      if (one.out[0] * dx + one.out[1] * dy < SQUARE * long || other.out[0] * dx + other.out[1] * dy > -SQUARE * long) continue;
      const way = (there.get(one.place) ?? Infinity) + long + (back.get(other.place) ?? Infinity);
      if (walked - way >= Math.max(SAVES.least, walked * SAVES.share)) found.push({ one, other, long, way, worth: way + Math.abs(long - LONG.best) * 2 });
    }
    const best = found.sort((a, b) => a.worth - b.worth || (a.one.cell < b.one.cell ? -1 : 1)).find(({ one, other, long }) => isOpen(one, other, long));
    if (!best) continue;
    const { floor } = best.one.room;
    const up = (floor - 1) * FLOOR;
    const ends = [best.one, best.other].map(({ room, cell, side, at, out }): RopewayEnd => ({ room: room.id, cell, side, at, out })) as [RopewayEnd, RopewayEnd];
    const line = ends.map(({ at, out }) => [at[0] + out[0] * 0.3, at[1] + out[1] * 0.3, up] as const);
    return {
      passage: { id: `rope ${floor} ${ends[0].cell} ${ends[1].cell}`, kind: 'balanced', called: 'our rope', from: { room: ends[0].room, floor, cell: ends[0].cell }, to: { room: ends[1].room, floor, cell: ends[1].cell }, line },
      floor, foot: up + sill, ends, walked, saved: walked - best.way,
    };
  }
  return undefined;
}
/** So far inside the wall one stands, to get on it and off. */
const WITHIN = metres(1.2);
/**
 * The rope as it will lie there once Bat has pulled it tight, from the passage's first end to its other;
 * or none, if the castle's stone has something in the way after all.
 */
export function ropeOf({ foot, floor, ends }: Ropeway, level: Level): Strung | undefined {
  const [one, other] = ends.map(({ at: [x, y], out: [ox, oy] }) => {
    const at = (off: number, up: number) => ({ x: x + ox * off, y: up, z: -(y + oy * off) });
    const [inside, ground] = [at(-WITHIN, 0), (floor - 1) * FLOOR];
    const y0 = level.surfaceBelow(inside.x, inside.z, ground + 0.3, ground - 0.3);
    return { hook: at(HALF_WALL, foot + metres(0.06)), stand: y0 === undefined ? undefined : { ...inside, y: y0 } };
  });
  if (!one.stand || !other.stand || !fits(level, one.stand) || !fits(level, other.stand) || !isBare(level, one.hook, other.hook)) return undefined;
  return { ends: [{ at: one.hook, by: 'hook' }, { at: other.hook, by: 'hook' }], stands: { top: one.stand, foot: other.stand } };
}

/** Gives a plan the passage, once: whoever goes by it finds it there as any other. */
export function addRopeway(plan: FloorPlan, { passage }: Ropeway): void {
  const others = (plan.passages ?? []).filter(({ called }) => called !== passage.called);
  plan.passages = [...others, passage];
}

/** The wall about each window, which nothing hangs on, and no buttress stands before: seen from the open, which is on its left. */
export const wallsBy = ({ foot, ends }: Ropeway): OnWall[] => ends.map(({ at: [x, y], out: [ox, oy] }) => ({ from: [x - oy * CLEAR.aside, y + ox * CLEAR.aside], to: [x + oy * CLEAR.aside, y - ox * CLEAR.aside], low: foot - CLEAR.under, high: foot + CLEAR.over }));
/** Whether something that goes from one place in plan to another, between two heights, would stand before a window of it. */
export const isBeforeRopeway = (ropeway: Ropeway, from: Point, to: Point, low: number, high: number): boolean =>
  wallsBy(ropeway).some(({ from: a, to: b, ...own }) => isBeforeClimb({ wall: { from: b, to: a, ...own } }, from, to, low, high));
