// Lays out one drop: the bat's way round a room, what it drops in turn, and where the friend and the guards are, each where
// something let go on its way does come down. So there is always a moment that hits.
import type { DressedCastle } from '../../castle/dressCastle';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import type { Round } from '../frame';
import type { Spot } from '../minigame';
import { FLYING, MEASURES, STANDS } from './measures';
import { hungIn, seatsFor, type Seat } from './seat';
import { landingOf, onOval, ovalIn, tallRooms, type Oval } from './space';
import { THINGS, type Thing, type ThingName } from './things';

export interface Vec { readonly x: number; readonly y: number; readonly z: number }
/** A guard's round: from one place to the other and back, `phase` of it done as it begins. */
export interface GuardPost { readonly from: Vec; readonly to: Vec; readonly phase: number }

export interface Drop {
  readonly round: Round;
  readonly seed: number;
  readonly oval: Oval;
  /** How far to each side it may leave its way, in steps along it. */
  readonly room: readonly { readonly left: number; readonly right: number }[];
  readonly friend: Spot | undefined;
  readonly guards: readonly GuardPost[];
  readonly things: readonly Thing[];
  /** Where it begins, along its way. */
  readonly from: number;
  /** Where it is seen from. */
  readonly seat: Seat;
  /** Where Bat comes down when it is over. */
  readonly ends: Spot;
}

/** The way round has so many steps, and so many places to each side of it are tried for somebody to stand at, as shares of the most for the round. */
export const STEPS = 64;
const ASIDE = [0, 0.5, -0.5, 1, -1] as const;
/** Everything has to come down so near to somebody, as a share of what is a hit. */
const SURELY = 0.7;
/** A chandelier's ring of candles hangs so far under its hook. */
const RING_UNDER = 0.5;
/** A guard's round slants from Bat's way by no more than half of this. */
const SLANTS = 1;
/** A floor is flat to this, and is where the room's own is to this. */
const FLAT = 0.03;
const ITS_FLOOR = 0.35;

/** Free air to one side of the way at each step. */
function sideRoom(level: Level, oval: Oval, s: number, side: 1 | -1): number {
  const { x, z, yaw } = onOval(oval, s);
  const [rx, rz] = [Math.cos(yaw) * side, -Math.sin(yaw) * side];
  let free = 0;
  while (free < FLYING.furthest && !level.nearest(x + rx * (free + 0.1), z + rz * (free + 0.1), oval.y - 0.35, oval.y + 0.45, 0.4)) free += 0.1;
  return Math.min(FLYING.furthest, free);
}

/** What a heist asks of a drop: nobody of the crew below, only guards; or a friend, who is brought this first. By itself it asks nothing. */
export type Wants = { readonly friend: false } | { readonly brings: ThingName };

/** The things of a round, in turn. Without a friend they are all for guards. */
function thingsOf(round: Round, seed: number, wants: Wants | undefined): Thing[] {
  const rng = createRng(seed * 53 + round);
  const sorts = { friend: THINGS.filter((thing) => thing.for === 'friend'), guard: THINGS.filter((thing) => thing.for === 'guard') };
  const first = { friend: Math.floor(rng() * sorts.friend.length), guard: Math.floor(rng() * sorts.guard.length) };
  const isAlone = wants !== undefined && 'friend' in wants;
  const things = MEASURES[round].drops.map((who) => {
    const own = isAlone ? 'guard' : who;
    return sorts[own][first[own]++ % sorts[own].length];
  });
  if (!wants || isAlone) return things;
  // One thing is brought, once: the rest is for guards.
  const brought = THINGS.find(({ name }) => name === wants.brings)!;
  return [brought, ...things.filter((thing) => thing.for === 'guard')];
}

export function* layDrop({ storeys, cloths, lamps }: Pick<DressedCastle, 'storeys' | 'cloths' | 'lamps'>, level: Level, round: Round, seed: number, oval: Oval, wants?: Wants): Generator<void, Drop | undefined> {
  const own = MEASURES[round];
  const rng = createRng(seed * 41 + round);
  yield;
  const room = Array.from({ length: STEPS }, (_, i) => {
    const s = (i / STEPS) * oval.length;
    return { left: sideRoom(level, oval, s, -1), right: sideRoom(level, oval, s, 1) };
  });
  const things = thingsOf(round, seed, wants);

  /** The floor at a place, if somebody can stand there. */
  const floorAt = (x: number, z: number): number | undefined => {
    const y = level.surfaceBelow(x, z, oval.floor + ITS_FLOOR, oval.floor - ITS_FLOOR);
    if (y === undefined || level.nearest(x, z, y + 0.06, y + STANDS.height, STANDS.radius)) return undefined;
    const cell = storeys.cellAt(x, -z);
    if (!cell || !storeys.plan.rooms.find(({ id }) => id === oval.room)!.cells.includes(cell)) return undefined;
    const isFlat = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => Math.abs((level.surfaceBelow(x + i * STANDS.radius, z + j * STANDS.radius, y + 0.2, y - 0.2) ?? 9) - y) < FLAT);
    return isFlat ? y : undefined;
  };
  /** Nothing is in the way of what falls to there. */
  const isOpenAbove = (path: readonly Vec[], head: number) => path.every(({ x, y, z }) => y < head || !level.nearest(x, z, y - 0.1, y + 0.1, 0.12));

  const stood: Vec[] = [];
  const isApart = (at: Vec, least: number = STANDS.apart) => stood.every((one) => Math.hypot(one.x - at.x, one.z - at.z) > least);
  /** Where each of the things comes down, let go from each place on the way and beside it: a rope falls shorter than a ring of keys. */
  const falls = new Map<Thing, { x: number; z: number }[]>();
  for (const thing of new Set(things)) {
    const all: { x: number; z: number }[] = [];
    for (let i = 0; i < STEPS; i++) {
      if (i % 8 === 0) yield;
      for (const share of ASIDE) all.push(landingOf(oval, (i / STEPS) * oval.length, share * own.aside * (share > 0 ? room[i].right : room[i].left), 0, own.speed, thing.drag, oval.floor, level));
    }
    falls.set(thing, all);
  }
  /** Whether everything that is for a friend, or for a guard, can come down there. */
  const isInReach = (who: Thing['for'], at: Vec) => {
    const reach = SURELY * (who === 'friend' ? own.paws : own.head);
    return [...falls].every(([thing, all]) => thing.for !== who || all.some(({ x, z }) => Math.hypot(x - at.x, z - at.z) < reach));
  };
  /** Somewhere that `thing` comes down when it is let go somewhere on the way, and so does all else for whoever stands there. */
  function place(thing: Thing): (Vec & { readonly along: number }) | undefined {
    const start = Math.floor(rng() * STEPS);
    for (let n = 0; n < STEPS; n++) {
      // All round it, and not one after another.
      const i = (start + n * 23) % STEPS;
      const s = (i / STEPS) * oval.length;
      for (const share of ASIDE) {
        const right = share * own.aside * (share > 0 ? room[i].right : room[i].left);
        const landing = landingOf(oval, s, right, 0, own.speed, thing.drag, oval.floor, level);
        const y = floorAt(landing.x, landing.z);
        if (y === undefined || !isApart({ ...landing, y }) || !isOpenAbove(landing.path, y + STANDS.height)) continue;
        if (!isInReach(thing.for, { ...landing, y })) continue;
        const { yaw } = onOval(oval, s);
        return { x: landing.x, y, z: landing.z, along: Math.atan2(-Math.cos(yaw), -Math.sin(yaw)) };
      }
    }
    return undefined;
  }

  let friend: Spot | undefined;
  const guards: GuardPost[] = [];
  for (const thing of things) {
    yield;
    if (thing.for === 'friend') {
      if (friend) continue;
      const found = place(thing);
      if (!found) return undefined;
      const { along: _, ...at } = found;
      stood.push(at);
      friend = { ...at, yaw: Math.atan2(at.x - oval.x, at.z - oval.z) };
      continue;
    }
    const found = place(thing);
    if (!found) return undefined;
    const { along, ...at } = found;
    // His round goes through there, more or less the way Bat flies, so that the mark goes over him every time round, wherever on it
    // he is; and as far to each side as there is floor for him and nobody else.
    const turn = (rng() - 0.5) * SLANTS;
    let post: GuardPost = { from: at, to: at, phase: rng() };
    let widest = 0;
    for (let k = 0; own.walks > 0 && k < 5; k++) {
      const angle = along + (k === 0 ? turn : ((k - 2.5) / 3) * SLANTS);
      const reach = (side: number) => {
        let far = 0;
        while (far < own.walks) {
          const next = { x: at.x + Math.cos(angle) * (far + 0.15) * side, y: at.y, z: at.z + Math.sin(angle) * (far + 0.15) * side };
          const y = floorAt(next.x, next.z);
          if (y === undefined || Math.abs(y - at.y) > FLAT || !isApart(next, STANDS.apart * 0.7)) break;
          far += 0.15;
        }
        return far;
      };
      const [there, back] = [reach(1), reach(-1)];
      if (there + back <= widest) continue;
      widest = there + back;
      const end = (far: number) => ({ x: at.x + Math.cos(angle) * far, y: at.y, z: at.z + Math.sin(angle) * far });
      post = { ...post, from: end(-back), to: end(there) };
    }
    stood.push(at, post.from, post.to);
    guards.push(post);
  }
  yield;
  // Beside the friend, or where the first of the guards walks: clear floor, nearest to the middle of the room.
  const by = friend ?? guards[0].from;
  const inwards = Math.atan2(oval.z - by.z, oval.x - by.x);
  let ends: Spot | undefined;
  for (let k = 0; k < 16 && !ends; k++) {
    const angle = inwards + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
    const [x, z] = [by.x + Math.cos(angle) * STANDS.beside, by.z + Math.sin(angle) * STANDS.beside];
    const y = floorAt(x, z);
    if (y !== undefined) ends = { x, y, z, yaw: Math.atan2(x - by.x, z - by.z) };
  }
  if (!ends) return undefined;
  const laid = { round, seed, oval, room, friend, guards, things, ends, from: rng() * oval.length };
  const seat = yield* seatsFor(laid, level, hungIn({ cloths }, oval.room), lamps.filter(({ kind, room: own }) => kind === 'Chandelier' && own === oval.room).map(({ at: [x, y, up] }) => ({ x, y: up - RING_UNDER, z: -y })));
  return seat && { ...laid, seat };
}

/** A search within a search: its stops are the other's. */
function* nothing<Found>(search: Generator<void, Found>): Generator<undefined, Found> {
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
    yield undefined;
  }
}
/** A room is given up after so many ways to stand in it. */
const LAID = 3;
/** Every room of a castle that has one, the largest first. It stops every few milliseconds, with nothing, for a page that has pictures to draw. */
export function* dropsIn(castle: { dressed: Pick<DressedCastle, 'storeys' | 'lamps' | 'cloths'>; level: Level }, round: Round, seed: number, wanted?: string, wants?: Wants): Generator<Drop | undefined, undefined> {
  const { storeys, lamps } = castle.dressed;
  for (const room of tallRooms(castle.dressed)) {
    if (wanted !== undefined && room.id !== wanted) continue;
    const oval = yield* nothing(ovalIn(storeys, lamps, castle.level, room));
    // Everybody may have to stand elsewhere, to be in sight.
    let drop: Drop | undefined;
    for (let k = 0; oval && !drop && k < LAID; k++) drop = yield* nothing(layDrop(castle.dressed, castle.level, round, seed + k * 1009, oval, wants));
    if (drop) yield drop;
  }
  return undefined;
}
/** The largest rooms, so many, are looked in first, in an order from the seed. */
const LARGEST = 6;
/** One of them, for the seed: the first that will do, so that a page that waits for it does not wait for the rest. */
export function dropIn(castle: Parameters<typeof dropsIn>[0], round: Round, seed: number, wanted?: string): Drop | undefined {
  const rng = createRng(seed * 7 + 3);
  const all = tallRooms(castle.dressed).filter(({ id }) => wanted === undefined || id === wanted);
  const order = [...all.slice(0, LARGEST).map((room) => ({ room, at: rng() })).sort((a, b) => a.at - b.at).map(({ room }) => room), ...all.slice(LARGEST)];
  for (const { id } of order) for (const drop of dropsIn(castle, round, seed, id)) if (drop) return drop;
  return undefined;
}
