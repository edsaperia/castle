// Where things that can fall stand beside the ways of a heist: near enough to be touched by one who hurries, and never so
// near any way through the room that one who keeps to its middle has less than the round's free room. Each is found by
// trying the castle's own stone and furniture. Plans' places are the graph's: x and y in plan, which are the drawing's x and -z.
import type { DressedCastle } from '../castle/dressCastle';
import { livingOf, type Living } from '../castle/means';
import type { Storeys } from '../castle/storeys';
import { heightOf as heightOfFloor, type NavGraph } from '../guards/navigation';
import { isInStone } from '../houses';
import { FOLLOW } from '../player/followCamera';
import type { Level } from '../player/level';
import { BODY_RADIUS, EYE_HEIGHT } from '../player/measures';
import { createRng } from '../rng';
import type { Placed, Vec } from './clatter';
import { FALLS, type FallKind } from './kinds';
import { metres } from '../scale';
import { APART, BY_A_DROP, MOST, MOST_OPEN, NONE_FOR, PLACING, SEEN } from './measures';

/** A way that is walked, as places of the graph, and the round that it is walked in, from 1. */
export interface Way { readonly path: readonly number[]; readonly round: number }
export interface PlacingAsked {
  readonly ways: readonly Way[];
  /** What must stay easy to get to and to see: things to be taken. */
  readonly keepOff: readonly Vec[];
  /** The signs on the walls, which nothing is to stand before. */
  readonly signs?: readonly Vec[];
  /** Cells where nothing stands, by the height of their floor: those of a place the heist asked for, and Dog's board. */
  readonly keepOffCells?: readonly { readonly cell: string; readonly height: number }[];
  readonly starts: readonly Vec[];
  readonly seed: number;
  /** So many rounds on in how near they stand and how many there are, for a harder heist. */
  readonly harder?: number;
  /** Suits of armour that the castle has already, by the wall behind them: where in plan, and which way they face. */
  readonly suits?: readonly Suit[];
}
export interface Suit { readonly at: readonly [number, number, number]; readonly facing: number; readonly room: string }

/** Those of a castle that can be knocked over. */
export const suitsOf = ({ furnishings: { models, pieces } }: Pick<DressedCastle, 'furnishings'>): Suit[] => pieces.filter(({ model, isLoose }) => isLoose && models[model].kind === 'Suit of armour');

/** What stands in which rooms, the likeliest twice. Nothing on a stair. */
const IN: Partial<Record<string, readonly FallKind[]>> = {
  gateHall: ['armour', 'armour', 'vase'], corridor: ['vase', 'vase', 'armour', 'candlestick'], bridge: ['vase', 'candlestick'],
  chamber: ['vase', 'candlestick', 'candlestick', 'armour'], destinationRoom: ['armour', 'vase', 'candlestick'], topRoom: ['armour', 'candlestick'], crypt: ['candlestick'], storeRoom: ['vase'],
  // Under the sky, or open to it.
  wallWalk: ['flowers', 'flowers', 'statue'], courtyard: ['flowers', 'flowers', 'statue'], cloister: ['flowers', 'statue'],
};
/** As the house can afford it (`falls` in src/castle/means.ts): no vases where they drink from clay. */
const kindsIn = ({ kind, purpose }: { kind: string; purpose?: string }, falls: Living['falls']): readonly FallKind[] | undefined =>
  (purpose === 'kitchen' ? (['pans', 'pans', 'candlestick'] as const) : purpose === 'store room' ? (['vase', 'pans'] as const) : IN[kind])?.map((one) => falls?.[one] ?? one);

/** Where the kinds of the open stand. */
const OUTSIDE_ROOMS: ReadonlySet<string> = new Set(['wallWalk', 'courtyard']);
const OPEN_ROOMS: ReadonlySet<string> = new Set([...OUTSIDE_ROOMS, 'cloister']);
/** So much further from the way than they need be: up to 1.2 m. */
const BACK = [0, 0.2, 0.4, 0.6] as const;

/** Tried so many ways round each place on the way, and so far on along it at a time. */
const ROUND = 16;
const STEP = 0.35;
/** A corner is cut from so far before it to so far after. */
const CUTS = 1.1;
/** A way that comes no nearer to a thing than this has nothing to do with it. */
const PASSES = 0.9;
/** Nearer than this it is something to go by, 3 m. */
const WITH_IT = metres(3);
/** One who walks a way looks so far on along it. */
const LOOKS = 0.7;
/** One who cuts across so much of a turn has so much room beside it, 4 cm. */
const CROOK = 0.02;
/** The floor under it is flat to this. */
const FLAT = 0.01;

/** How far a place is from a line between two others, level. */
function offLine(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const [dx, dy] = [bx - ax, by - ay];
  const size = dx * dx + dy * dy;
  const k = size > 0 ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / size)) : 0;
  return Math.hypot(px - ax - dx * k, py - ay - dy * k);
}

/** It stops every few places tried, for a page that has pictures to draw. */
export function* placeFallible(graph: NavGraph, storeys: Storeys, level: Level, { ways, keepOff, signs = [], keepOffCells = [], starts, seed, harder = 0, suits = [] }: PlacingAsked): Generator<void, Placed[]> {
  const rooms = new Map(storeys.plan.rooms.map((room) => [room.id, room]));
  const { falls } = livingOf(storeys.plan.recipe.means);
  const placed: Placed[] = [];
  // A beat begins where whoever's it is left off, which may be nobody's first place.
  const begins: Vec[] = [...starts, ...ways.map(({ path: [first] }) => ({ x: graph.x[first], y: Number.isNaN(graph.height[first]) ? heightOfFloor(graph.floor[first]) : graph.height[first], z: -graph.y[first] }))];
  const heightOf = (id: number) => (Number.isNaN(graph.height[id]) ? undefined : graph.height[id]);
  /** Every join of the graph, on the floor it is on, by where it is: any way that somebody may walk. */
  const joins = new Map<string, [number, number][]>();
  const boxOf = (x: number, y: number, height: number) => `${Math.round(height)} ${Math.floor(x / 3)} ${Math.floor(y / 3)}`;
  graph.next.forEach((next, a) => next.forEach((b) => {
    if (b < a) return;
    // A way up is kept clear of on both its floors, and steps from the floor that they stand on.
    const known = [heightOf(a), heightOf(b)].filter((height) => height !== undefined);
    const heights = known.length ? [...new Set(known)] : [heightOfFloor(graph.floor[a])];
    // In every box that it goes through, or by the corner of, however long it is.
    const parts = Math.ceil(Math.hypot(graph.x[b] - graph.x[a], graph.y[b] - graph.y[a]) / 1.5) + 1;
    const boxes = new Set(Array.from({ length: parts + 1 }, (_, i) => i / parts).flatMap((k) => heights.map((height) => boxOf(graph.x[a] + (graph.x[b] - graph.x[a]) * k, graph.y[a] + (graph.y[b] - graph.y[a]) * k, height))));
    for (const key of boxes) joins.set(key, [...(joins.get(key) ?? []), [a, b]]);
  }));
  /** How near any way passes to a place. */
  const nearestWay = (x: number, y: number, height: number) => {
    let least = Infinity;
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const [a, b] of joins.get(boxOf(x + i * 3, y + j * 3, height)) ?? []) least = Math.min(least, offLine(x, y, graph.x[a], graph.y[a], graph.x[b], graph.y[b]));
    return least;
  };

  /** Whether a thing can stand there: on flat floor, touching nothing. */
  const stands = (x: number, y: number, floor: number, radius: number, height: number) => {
    if (level.nearest(x, -y, floor + 0.02, floor + height, radius + 0.03)) return false;
    return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => Math.abs((level.surfaceBelow(x + i * radius, -y + j * radius, floor + 0.05, floor - 0.1) ?? 9) - floor) < FLAT);
  };

  /** Whether there is a drop close by it that somebody could be squeezed over: all round it there is floor, or a wall first. */
  const isByDrop = (x: number, y: number, floor: number, radius: number) => Array.from({ length: 12 }, (_, k) => (k * Math.PI) / 6).some((angle) => {
    const [dx, dy, far] = [Math.cos(angle), Math.sin(angle), radius + BY_A_DROP];
    if (level.cast?.(x, floor + 0.2, -y, dx, 0, -dy, far)) return false;
    return level.surfaceBelow(x + dx * far, -y - dy * far, floor + 0.2, floor - 0.2) === undefined;
  });

  /** Each way with how far along it things are, and the doorways that it comes in by. */
  const walked = [...ways].sort((a, b) => a.round - b.round).map(({ path, round }) => {
    const along = [0];
    for (let i = 1; i < path.length; i++) along.push(along[i - 1] + Math.hypot(graph.x[path[i]] - graph.x[path[i - 1]], graph.y[path[i]] - graph.y[path[i - 1]]));
    const at = (s: number) => {
      let i = 1;
      while (i < path.length - 1 && along[i] < s) i++;
      const [a, b] = [path[i - 1], path[i]];
      const k = Math.min(1, Math.max(0, (s - along[i - 1]) / Math.max(1e-6, along[i] - along[i - 1])));
      return { x: graph.x[a] + (graph.x[b] - graph.x[a]) * k, y: graph.y[a] + (graph.y[b] - graph.y[a]) * k, height: heightOf(a) !== undefined && heightOf(a) === heightOf(b) ? heightOf(a) : undefined, room: graph.room[a] || graph.room[b] };
    };
    const length = along.at(-1) ?? 0;
    return { path, round, at, length, steps: Array.from({ length: Math.ceil(length / STEP) }, (_, i) => ({ s: i * STEP, ...at(i * STEP) })) };
  });

  /** Where the camera behind a shoulder is, for somebody at a place who looks along a way of length 1: nearer than it would be, with stone behind them. */
  const cameraOf = (x: number, y: number, z: number, dx: number, dz: number, right: number) => {
    const [bx, by, bz] = [-dx * FOLLOW.behind - dz * right, FOLLOW.above, -dz * FOLLOW.behind + dx * right];
    const long = Math.hypot(bx, by, bz);
    const free = Math.max(0, (level.cast?.(x, y + FOLLOW.pivot, z, bx / long, by / long, bz / long, long)?.distance ?? long + FOLLOW.clearance) - FOLLOW.clearance) / long;
    return { x: x + bx * free, y: y + FOLLOW.pivot + by * free, z: z + bz * free };
  };
  /** Whether everybody who comes by a place on any of the ways has it in plain sight all the way up to it, and ahead of them. */
  const isPlain = (x: number, y: number, floor: number, height: number, radius: number) => walked.every(({ at, steps }) => steps.every(({ s, x: px, y: py, height: here }, i) => {
    const near = (k: number) => (steps[k] ? Math.hypot(steps[k].x - x, steps[k].y - y) : Infinity);
    // Each time that the way comes nearest to it, if that is near.
    if (here === undefined || Math.abs(here - floor) > 1 || Math.hypot(px - x, py - y) > PASSES || near(i - 1) < near(i) || near(i + 1) <= near(i)) return true;
    function isPlainFrom(from: { x: number; y: number; height: number | undefined }, next: { x: number; y: number }): boolean {
      const [foot, going] = [from.height ?? floor, Math.atan2(next.y - from.y, next.x - from.x)];
      const aside = Math.atan2(y - from.y, x - from.x) - going;
      if (Math.abs(Math.atan2(Math.sin(aside), Math.cos(aside))) > SEEN.within) return false;
      return [{ x: from.x, y: foot + EYE_HEIGHT, z: -from.y }, ...[FOLLOW.right, -FOLLOW.right].map((right) => cameraOf(from.x, foot, -from.y, Math.cos(going), -Math.sin(going), right))].every((eye) => {
        const [dx, dy, dz] = [x - eye.x, floor + height * 0.75 - eye.y, -y - eye.z];
        const long = Math.hypot(dx, dy, dz);
        return !level.cast?.(eye.x, eye.y, eye.z, dx / long, dy / long, dz / long, long - radius);
      });
    }
    return SEEN.from.every((far) => {
      if (s < far) return true;
      const [on, next, last] = [at(s - far), at(s - far + LOOKS), at(Math.max(0, s - far - LOOKS))];
      // On the way itself, and where somebody is who cuts its corners by a little or all the way.
      const [cutX, cutY] = [(last.x + next.x) / 2 - on.x, (last.y + next.y) / 2 - on.y];
      return [0, 0.5, 1].every((share) => isPlainFrom({ ...on, x: on.x + cutX * share, y: on.y + cutY * share }, next));
    });
  }));
  /** Whether it is out of the way of the doorways, further from those that somebody comes in by, who has had no time to look. */
  const isClearOfDoors = (x: number, y: number, room: string, radius: number, wayIn: number) => walked.every(({ path }) => path.every((id, i) =>
    graph.kind[id] !== 'way' || Math.hypot(graph.x[id] - x, graph.y[id] - y) > radius + (path.slice(i + 1, i + 3).some((next) => graph.room[next] === room) ? wayIn : APART.doorway)));

  /** Whether it is out of the crook of every turn: whoever only looks a little way on along a way cuts across that, and has no room to go round what stands there. */
  const isClearOfCrooks = (x: number, y: number, floor: number, radius: number) => walked.every(({ at, steps }) => steps.every(({ s, x: px, y: py, height: here }) => {
    if (here === undefined || Math.abs(here - floor) > 1 || Math.hypot(px - x, py - y) > PASSES + LOOKS) return true;
    const on = at(s + LOOKS);
    return offLine(x, y, px, py, on.x, on.y) >= radius + BODY_RADIUS + CROOK;
  }));

  // Those that the castle has stand where they always did, a hand's breadth from the wall; but not in a small side room
  // where nobody would have room to go by.
  for (const { at: [x, y, z], facing, room } of suits) {
    const out = FALLS.armour.radius + 0.02;
    const [px, py] = [x + Math.cos(facing) * out, y + Math.sin(facing) * out];
    if (nearestWay(px, py, z) >= FALLS.armour.radius + BODY_RADIUS + PLACING.at(-1)!.room) placed.push({ kind: 'armour', at: { x: px, y: z, z: -py }, turn: facing - Math.PI / 2, room });
  }

  // Indoors first, and then under the sky with rolls of its own: so that what stands indoors is the same with it or without.
  for (const [isOpen, rng, most] of [[false, createRng(seed ^ 0x7c1a), MOST], [true, createRng(seed ^ 0x51e7), MOST_OPEN]] as const) {
    const before = placed.length;
    for (const { round, at, length } of walked) {
      const { room: free, every, pairs, wayIn, things } = PLACING[Math.min(PLACING.length, Math.max(1, round + harder)) - 1];
      let tried = 0;
      /** How far along it one last went by a thing. */
      let last = 0;
      for (let s = every * (0.35 + 0.4 * rng()); s < length - 1 && (!isOpen || placed.length < before + most); s += STEP) {
        if (++tried % 2 === 0) yield;
        const on = at(s);
        const { height } = on;
        if (height !== undefined && placed.some(({ at: thing }) => Math.hypot(thing.x - on.x, thing.z + on.y) < WITH_IT && Math.abs(thing.y - height) < 1)) last = s;
        if (placed.length >= before + most && s - last < NONE_FOR) continue;
        const room = rooms.get(on.room);
        const kinds = room && kindsIn(room, falls);
        if (!kinds || on.height === undefined || OPEN_ROOMS.has(room.kind) !== isOpen || (room.openToSky && !isOpen)) continue;
        const floor = on.height;
        // Where one who cuts the corner goes by: half way from a little before to a little after.
        const [from, to] = [at(Math.max(0, s - CUTS)), at(s + CUTS)];

        /** Whether any of a thing standing there, with so much round it, would be on a cell kept clear. */
        const isOnKeptCell = (x: number, y: number, height: number, radius: number) => keepOffCells.length > 0 && [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius]]
          .some(([dx, dy]) => { const cell = storeys.cellAt(x + dx, y + dy); return keepOffCells.some((one) => one.cell === cell && Math.abs(one.height - height) < 1); });
        /** Puts one there, on the side that is asked for if one is: the nearest to where corners are cut of the places that will do. */
        const put = (beside?: Vec): Vec | undefined => {
          const rolled = kinds[Math.floor(rng() * kinds.length)];
          // A house's statues are of its own animal.
          const kind = rolled === 'statue' && isInStone(storeys.plan.recipe.house) ? 'beast' : rolled;
          const { radius, height } = FALLS[kind];
          const off = free + BODY_RADIUS + radius;
          const spin = rng() * 2 * Math.PI;
          const isApart = (x: number, y: number, all: readonly Vec[], far: number) => all.every((one) => Math.abs(one.y - floor) > 1.5 || Math.hypot(one.x - x, one.z + y) > far + radius);
          const others = placed.map((one) => one.at).filter((one) => one !== beside);
          // Under the sky it may stand back from the way, by the parapet.
          const spots = (OUTSIDE_ROOMS.has(room.kind) ? BACK : [0]).flatMap((back) => Array.from({ length: ROUND }, (_, k) => spin + (k / ROUND) * 2 * Math.PI)
            .map((angle) => ({ x: on.x + Math.cos(angle) * (off + 0.02 + back), y: on.y + Math.sin(angle) * (off + 0.02 + back) })))
            // The other of a pair is over the way from the first.
            .filter(({ x, y }) => !beside || (x - on.x) * (beside.x - on.x) + (y - on.y) * (-beside.z - on.y) < -0.8 * off * Math.hypot(beside.x - on.x, -beside.z - on.y))
            .map((spot) => ({ ...spot, cut: offLine(spot.x, spot.y, from.x, from.y, to.x, to.y) })).sort((a, b) => a.cut - b.cut);
          const best = spots.find(({ x, y }) => nearestWay(x, y, floor) >= off - 1e-6 && !isOnKeptCell(x, y, floor, radius)
            && isApart(x, y, others, APART.others) && isApart(x, y, keepOff, things) && isApart(x, y, signs, APART.signs) && isApart(x, y, begins, APART.starts)
            && isClearOfDoors(x, y, on.room, radius, wayIn) && isClearOfCrooks(x, y, floor, radius) && stands(x, y, floor, radius, height) && !(OUTSIDE_ROOMS.has(room.kind) && isByDrop(x, y, floor, radius)) && isPlain(x, y, floor, height, radius));
          if (!best) return undefined;
          // On the paving of a court, which is a finger's breadth over the ground.
          const spot = { x: best.x, y: OUTSIDE_ROOMS.has(room.kind) ? level.surfaceBelow(best.x, -best.y, floor + 0.05, floor - 0.1) ?? floor : floor, z: -best.y };
          // Armour and statues look at whoever comes by.
          placed.push({ kind, at: spot, turn: kind === 'armour' || rolled === 'statue' ? -Math.atan2(on.x - best.x, on.y - best.y) : rng() * 6, room: on.room, ...(OUTSIDE_ROOMS.has(room.kind) && { isOutside: true }) });
          return spot;
        };

        const first = put();
        if (!first) continue;
        if (rng() < pairs && placed.length < before + most) put(first);
        s += every * (0.75 + 0.5 * rng());
      }
    }
  }
  return placed;
}
export const allPlaced = (...asked: Parameters<typeof placeFallible>): Placed[] => { const placing = placeFallible(...asked); for (;;) { const { done, value } = placing.next(); if (done) return value; } };
