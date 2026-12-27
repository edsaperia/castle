// Where the swoop is played: a hall with free air at the height of candle flames, the candles in it, and the best line
// through them all. The stone is asked for all of it. Places are the drawing's: x and z level, y up. Plain data.
import type { DressedCastle } from '../../castle/dressCastle';
import { isRoom, type Storeys } from '../../castle/storeys';
import type { Room } from '../../floorplan/floorPlan';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import type { Spot } from '../minigame';
import { HALL, MEASURES } from './measures';
import { flownAlong, passes } from './line';

export interface Place { readonly x: number; readonly z: number }

/** The free air of a room at one height, on a grid. */
export interface Air {
  /** Whether he fits there. */
  has(at: Place): boolean;
  /** The nearest place where he fits. */
  nearest(at: Place): Place;
  /** Whether he can fly straight between two. */
  isOpen(from: Place, to: Place): boolean;
  /** A way between two round what is in between, without the first of them; as short as can be. */
  round(from: Place, to: Place): Place[];
  /** How long that is. */
  far(from: Place, to: Place): number;
  readonly places: readonly Place[];
}

/** The map is drawn so finely. */
const GRID = 0.2;

export interface Hall {
  readonly room: string;
  readonly round: Round;
  readonly seed: number;
  readonly floor: number;
  /** The height he flies at. */
  readonly y: number;
  readonly air: Air;
  readonly start: Spot;
  readonly candles: readonly Place[];
  /** A line through all of them, and how long he flies along it. */
  readonly best: readonly Place[];
  readonly length: number;
  /** Where he comes down at the end of that line, and other clear places on the floor, for the end of any other. */
  readonly ends: Spot;
  readonly clear: readonly Place[];
  /** The room's own corners, on its floor. */
  readonly corners: readonly Place[];
}

/** Makes the map of some cells of it that are free. */
export function airOf(x0: number, z0: number, wide: number, deep: number, free: Uint8Array): Air {
  const at = (i: number): Place => ({ x: x0 + (i % wide) * GRID, z: z0 + Math.floor(i / wide) * GRID });
  const indexOf = ({ x, z }: Place) => {
    const [c, r] = [Math.round((x - x0) / GRID), Math.round((z - z0) / GRID)];
    return c >= 0 && r >= 0 && c < wide && r < deep ? r * wide + c : -1;
  };
  const has = (place: Place) => { const i = indexOf(place); return i >= 0 && free[i] === 1; };
  const all = [...free.keys()].filter((i) => free[i]);
  const isOpen = (from: Place, to: Place) => {
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    const steps = Math.ceil(far / (GRID / 2));
    for (let k = 0; k <= steps; k++) if (!has({ x: from.x + ((to.x - from.x) * k) / Math.max(1, steps), z: from.z + ((to.z - from.z) * k) / Math.max(1, steps) })) return false;
    return true;
  };
  const nearest = (place: Place) => {
    if (has(place)) return place;
    // Round and round it, further out each time, until nothing further can be nearer.
    const [c, r] = [Math.round((place.x - x0) / GRID), Math.round((place.z - z0) / GRID)];
    let [best, least] = [-1, Infinity];
    for (let ring = 1; ring < 400 && (ring - 1) * GRID < least; ring++) for (let k = -ring; k <= ring; k++) for (const [dc, dr] of [[k, -ring], [k, ring], [-ring, k], [ring, k]]) {
      if (c + dc < 0 || r + dr < 0 || c + dc >= wide || r + dr >= deep) continue;
      const i = (r + dr) * wide + c + dc;
      if (!free[i]) continue;
      const { x, z } = at(i);
      const off = Math.hypot(x - place.x, z - place.z);
      if (off < least) [best, least] = [i, off];
    }
    return at(best >= 0 ? best : all[0]);
  };
  /** Every place's way back to one, nearest first. */
  const kept = new Map<number, { back: Int32Array; far: Float32Array }>();
  function waysTo(goal: number) {
    const known = kept.get(goal);
    if (known) return known;
    const [back, far] = [new Int32Array(free.length).fill(-1), new Float32Array(free.length).fill(Infinity)];
    far[goal] = 0;
    // The distances are few and small: a list for each tenth of a step keeps them in order.
    const queues: number[][] = [[goal]];
    for (let q = 0; q < queues.length; q++) for (let k = 0; k < (queues[q]?.length ?? 0); k++) {
      const i = queues[q][k];
      if (Math.round(far[i] / GRID * 10) !== q) continue;
      const [c, r] = [i % wide, Math.floor(i / wide)];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if ((!dr && !dc) || c + dc < 0 || c + dc >= wide || r + dr < 0 || r + dr >= deep) continue;
        const j = i + dr * wide + dc;
        // Not between two corners.
        if (!free[j] || !free[i + dr * wide] || !free[i + dc]) continue;
        const next = far[i] + GRID * Math.hypot(dr, dc);
        if (next >= far[j] - 1e-6) continue;
        [far[j], back[j]] = [next, i];
        const to = Math.round(next / GRID * 10);
        (queues[to] ??= []).push(j);
      }
    }
    kept.set(goal, { back, far });
    if (kept.size > 24) kept.delete(kept.keys().next().value!);
    return kept.get(goal)!;
  }
  function round(from: Place, to: Place): Place[] {
    if (isOpen(from, to)) return [to];
    const [a, b] = [indexOf(nearest(from)), indexOf(nearest(to))];
    const { back, far } = waysTo(b);
    if (!Number.isFinite(far[a])) return [];
    const way: Place[] = [from];
    for (let i = a; i !== b && i >= 0; i = back[i]) way.push(at(i));
    way.push(to);
    // Pulled tight.
    const tight: Place[] = [];
    for (let i = 0; i < way.length - 1;) {
      let j = way.length - 1;
      while (j > i + 1 && !isOpen(way[i], way[j])) j--;
      tight.push(way[i = j]);
    }
    return tight;
  }
  return {
    has, nearest, isOpen, round, places: all.map(at),
    far(from, to) {
      let [sum, last] = [0, from];
      const way = round(from, to);
      if (way.length === 0) return Infinity;
      for (const next of way) [sum, last] = [sum + Math.hypot(next.x - last.x, next.z - last.z), next];
      return sum;
    },
  };
}

const isHall = (room: Room) => !room.openToSky && !/stair|bridge|gallery|wallWalk/i.test(room.kind);

/** The rooms that may do, the most of them first. */
export const hallsOf = ({ storeys }: Pick<DressedCastle, 'storeys'>): Room[] => storeys.plan.rooms.filter((room) => isRoom(room) && isHall(room) && room.cells.length >= 3).sort((a, b) => b.cells.length - a.cells.length || (a.id < b.id ? -1 : 1));

/** The free air in a room, all in one piece, or none if there is too little. It stops now and then. */
function* airIn(storeys: Storeys, level: Level, room: Room, floor: number): Generator<void, Air | undefined> {
  const cells = new Set(room.cells);
  const middles = room.cells.map((id) => storeys.cells.get(id)!.centre);
  const [x0, x1] = [Math.min(...middles.map(([x]) => x)) - 1.3, Math.max(...middles.map(([x]) => x)) + 1.3];
  const [z0, z1] = [Math.min(...middles.map(([, y]) => -y)) - 1.3, Math.max(...middles.map(([, y]) => -y)) + 1.3];
  if (Math.max(x1 - x0, z1 - z0) > HALL.widest) return undefined;
  const [wide, deep] = [Math.ceil((x1 - x0) / GRID) + 1, Math.ceil((z1 - z0) / GRID) + 1];
  const open = new Uint8Array(wide * deep);
  const y = floor + HALL.high;
  for (let r = 0; r < deep; r++) {
    yield;
    for (let c = 0; c < wide; c++) {
      const [x, z] = [x0 + c * GRID, z0 + r * GRID];
      const cell = storeys.cellAt(x, -z);
      open[r * wide + c] = cell !== undefined && cells.has(cell) && !level.nearest(x, z, y - metres(0.3), y + HALL.rise, HALL.body) ? 1 : 0;
    }
  }
  // The largest piece of it alone.
  const piece = new Int32Array(open.length);
  let [largest, most, count] = [0, 0, 0];
  for (let i = 0; i < open.length; i++) {
    if (!open[i] || piece[i]) continue;
    const queue = [i];
    piece[i] = ++count;
    for (let k = 0; k < queue.length; k++) {
      const c = queue[k] % wide;
      for (const [j, ok] of [[queue[k] - 1, c > 0], [queue[k] + 1, c < wide - 1], [queue[k] - wide, true], [queue[k] + wide, true]] as const) {
        if (!ok || j < 0 || j >= open.length || !open[j] || piece[j]) continue;
        piece[j] = count;
        queue.push(j);
      }
    }
    if (queue.length > most) [largest, most] = [count, queue.length];
  }
  if (most * GRID * GRID < HALL.least) return undefined;
  return airOf(x0, z0, wide, deep, Uint8Array.from(piece, (own) => (own === largest ? 1 : 0)));
}

/** The shortest order to go to them all in, from a place, by the ways between them. */
export function bestOrder(...asked: Parameters<typeof orderOf>): number[] {
  const search = orderOf(...asked);
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
}
/** The same, stopping after each way between two. */
function* orderOf(start: Place, all: readonly Place[], air: Pick<Air, 'far'>): Generator<void, number[]> {
  const count = all.length;
  const between = all.map(() => all.map(() => 0));
  const from: number[] = [];
  for (let i = 0; i < count; i++) {
    from.push(air.far(start, all[i]));
    yield;
    for (let j = 0; j < i; j++) {
      between[i][j] = between[j][i] = air.far(all[j], all[i]);
      yield;
    }
  }
  const full = 1 << count;
  const [cost, last] = [new Float64Array(full * count).fill(Infinity), new Int8Array(full * count).fill(-1)];
  for (let i = 0; i < count; i++) cost[(1 << i) * count + i] = from[i];
  for (let been = 1; been < full; been++) for (let i = 0; i < count; i++) {
    const now = cost[been * count + i];
    if (!(been & (1 << i)) || !Number.isFinite(now)) continue;
    for (let j = 0; j < count; j++) {
      if (been & (1 << j)) continue;
      const to = (been | (1 << j)) * count + j;
      if (now + between[i][j] < cost[to]) [cost[to], last[to]] = [now + between[i][j], i];
    }
  }
  let [been, at] = [full - 1, 0];
  for (let i = 1; i < count; i++) if (cost[been * count + i] < cost[been * count + at]) at = i;
  const order: number[] = [];
  while (at >= 0) {
    order.unshift(at);
    const before = last[been * count + at];
    [been, at] = [been & ~(1 << at), before];
  }
  return order;
}

export function* layHall({ storeys }: Pick<DressedCastle, 'storeys'>, level: Level, round: Round, seed: number, room: Room): Generator<void, Hall | undefined> {
  const floor = (room.floor - 1) * 2 - storeys.dropOf(room);
  const air = yield* airIn(storeys, level, room, floor);
  if (!air) return undefined;
  const rng = createRng(seed * 47 + round);
  const { candles: count } = MEASURES[round];
  /** Clear floor, to stand on. */
  const stands = (at: Place, radius: number) => {
    const y = level.surfaceBelow(at.x, at.z, floor + 0.2, floor - 0.2);
    return y !== undefined && !level.nearest(at.x, at.z, y + 0.06, y + metres(1.7), radius);
  };
  for (let attempt = 0; attempt < 6; attempt++) {
    yield;
    const chosen: Place[] = [];
    let start: Place | undefined;
    for (let tries = 0; tries < 400 && chosen.length < count; tries++) {
      const at = air.places[Math.floor(rng() * air.places.length)];
      if (!stands(at, start ? HALL.off : metres(0.4))) continue;
      if (!start) start = at;
      else if ([start, ...chosen].every((one) => Math.hypot(one.x - at.x, one.z - at.z) > HALL.apart)) chosen.push(at);
    }
    if (!start || chosen.length < count) continue;
    yield;
    const order = yield* orderOf(start, chosen, air);
    const best: Place[] = [];
    for (const [k, i] of order.entries()) {
      best.push(...air.round(k === 0 ? start : chosen[order[k - 1]], chosen[i]));
      yield;
    }
    const flown = flownAlong(start, best, air);
    yield;
    if (!chosen.every((one) => passes(flown, one))) continue;
    const last = chosen[order.at(-1)!];
    const beside = Array.from({ length: 12 }, (_, k) => ({ x: last.x + Math.cos((k * Math.PI) / 6) * metres(1.3), z: last.z + Math.sin((k * Math.PI) / 6) * metres(1.3) })).find((one) => stands(one, metres(0.4)));
    if (!beside) continue;
    const clear: Place[] = [];
    for (const [k, at] of air.places.entries()) {
      if (k % 40 === 0) yield;
      if ([...chosen, ...clear].every((one) => Math.hypot(one.x - at.x, one.z - at.z) > metres(1)) && stands(at, metres(0.4))) clear.push(at);
    }
    const heading = (from: Place, to: Place) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
    const corners = room.cells.flatMap((id) => storeys.cells.get(id)!.sides.map(({ from: [x, y] }) => ({ x, z: -y })));
    return { room: room.id, round, seed, floor, y: floor + HALL.high, air, start: { ...start, y: floor, yaw: heading(start, best[0]) }, candles: chosen, best, length: flown.at(-1)!.s, ends: { ...beside, y: floor, yaw: heading(beside, last) }, clear, corners };
  }
  return undefined;
}

/** So many of the largest are looked in first, in an order from the seed; then the rest. */
const LARGEST = 8;
/** A hall for a round and a seed, or none. It stops every few milliseconds, with nothing, for a page that has pictures to draw. */
export function* findHall(castle: { dressed: Pick<DressedCastle, 'storeys'>; level: Level }, round: Round, seed: number, wanted?: string): Generator<void, Hall | undefined> {
  const rng = createRng(seed * 7 + 5);
  const all = hallsOf(castle.dressed).filter(({ id }) => wanted === undefined || id === wanted);
  const order = [...all.slice(0, LARGEST).map((room) => ({ room, at: rng() })).sort((a, b) => a.at - b.at).map(({ room }) => room), ...all.slice(LARGEST)];
  for (const room of order) {
    const hall = yield* layHall(castle.dressed, castle.level, round, seed, room);
    if (hall) return hall;
  }
  return undefined;
}
