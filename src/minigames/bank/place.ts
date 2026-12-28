// A place for the bank shot, found in any castle: somewhere to stand, ropes that cannot be seen from there, round a corner
// or behind a pillar, and shields hung on the walls so that a bolt from there goes off them to each rope. The stone is
// asked for all of it. Each rope can be cut by construction: `aims` is the way to point for it.
import { isRoom, type Storeys } from '../../castle/storeys';
import { fits } from '../../play/body';
import { castIn, type Cast } from '../../play/bolts';
import { add, dot, length, lookWay, scale, sub, unit, type Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import { createRng, type Rng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { BANK, BELL, BELL_OFF, CAMERA, FURTHEST, SHIELD_OUT, SHOULDER, WIDEST, type BankRound } from './measures';
import { faceFor, pathOf, wayTo, type Rope, type Shield, type Table } from './path';

export interface Bank extends Table {
  readonly round: Round;
  readonly seed: number;
  readonly feet: Vec;
  readonly yaw: number;
  readonly pitch: number;
  readonly room: string;
  /** For each rope, the shields that lead to it, and where on the first of them to aim. */
  readonly ways: readonly { readonly shields: readonly number[]; readonly aim: Vec }[];
}

/** After so many rooms, one rope fewer will do. */
const ENOUGH = 10;
/** So many places to stand are tried in a room, and no more lines are looked along in it than this: some 35 ms on a computer. */
const TRIES = 24;
const MOST_CASTS = 2700;
/** Of the ropes near a place, no more than so many are thought of, the nearest first; and so many lines are looked along for walls. */
const NEAREST = 24;
const LINES = 60;
/** Shields are at least so far apart as Fox sees them, and ropes from each other. */
const APART = 0.24;
/** Aimed at the shield, the rope behind its corner is in the picture too, no further than this to the side of it. */
const TOGETHER = 0.72;
const ROPES_APART = metres(1.3);
/** A shield leans from its wall by no more than this: the cosine of 38°. */
const LEANS = 0.79;
/** A bolt turns by no less and no more than this at a shield, as cosines between the way back and the way on. */
const TURNS = { most: 0.8, least: -0.8 } as const;
/** So much is clear on each side of a bolt's way. */
const CLEAR = metres(0.12);
const HEIGHTS = [1.5, 1.9, 2.35] as const;
const ROPE_PART = { foot: metres(1.55), most: metres(2.2), least: metres(1.1) } as const;

export const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
export const sideOf = (from: Vec, to: Vec): number => Math.atan2(from.x - to.x, from.z - to.z);
/** Where the camera is for a bow held at `eye` that points some way. */
export function cameraAt(eye: Vec, yaw: number, pitch: number): Vec {
  const ahead = lookWay(yaw, pitch);
  return { x: eye.x - ahead.x * CAMERA.behind + Math.cos(yaw) * CAMERA.right, y: eye.y - ahead.y * CAMERA.behind + CAMERA.above, z: eye.z - ahead.z * CAMERA.behind - Math.sin(yaw) * CAMERA.right };
}

/** Whether nothing is between two places, with a little to spare on each side. */
function isClear(cast: Cast, from: Vec, to: Vec): boolean {
  const way = wayTo(from, to);
  const far = length(sub(to, from));
  const aside = unit({ x: way.z, y: 0, z: -way.x });
  return [0, CLEAR, -CLEAR].every((by) => !cast(add(from, aside, by), way, far));
}

interface Spot { shield: Vec; out: Vec }
/** Where a shield would be on the wall at the end of a line, if there is an upright one between so near and so far. */
function wallAlong(cast: Cast, from: Vec, way: Vec, [near, far]: readonly [number, number]): Spot | undefined {
  const hit = cast(from, way, far + SHIELD_OUT);
  if (!hit || hit.distance < near || Math.abs(hit.ny) > 0.15) return undefined;
  const out = unit({ x: hit.nx, y: 0, z: hit.nz });
  if (dot(out, way) > -0.25) return undefined;
  return { shield: add(add(from, way, hit.distance), out, SHIELD_OUT), out };
}
/** Whether the wall is flat behind all of a shield, and the shield in the clear from where the bolt comes. */
function suitsShield(cast: Cast, from: Vec, { shield, out }: Spot, size: number): boolean {
  const along = { x: out.z, y: 0, z: -out.x };
  const back = scale(out, -1);
  const edges = [add(shield, along, size), add(shield, along, -size), { ...shield, y: shield.y + size }, { ...shield, y: shield.y - size }];
  return edges.every((at) => Math.abs((cast(at, back, SHIELD_OUT * 3)?.distance ?? 99) - SHIELD_OUT) < metres(0.12)) && isClear(cast, from, shield);
}

/** Whether there is room for the camera behind the shoulder, turned that way, and nothing right before it. */
function hasRoomFor(cast: Cast, eye: Vec, side: number): boolean {
  const camera = cameraAt(eye, side, 0.05);
  const to = sub(camera, eye);
  const far = length(to);
  return !cast(eye, scale(to, 1 / far), far + metres(0.25)) && [-0.35, 0, 0.2].every((off) => !cast(camera, lookWay(side + off, 0), metres(1.7)));
}
/** Whether the camera sees all of a shield, and not half of it behind a corner. */
function isInSight(cast: Cast, eye: Vec, { shield }: Spot, size: number): boolean {
  const from = cameraAt(eye, sideOf(eye, shield), 0.05);
  const aside = unit({ x: shield.z - from.z, y: 0, z: from.x - shield.x });
  return isClear(cast, from, shield) && [-0.6, 0.6].every((by) => {
    const edge = add(shield, aside, by * size);
    return !cast(from, wayTo(from, edge), length(sub(edge, from)) - metres(0.1));
  });
}

/** Whether a bolt that comes from one place can go on to another off a shield on that wall: a sum, and nothing is looked at. */
function canTurn(from: Vec, { shield, out }: Spot, to: Vec, [near, far]: readonly [number, number]): boolean {
  const long = length(sub(to, shield));
  const turn = dot(wayTo(shield, from), wayTo(shield, to));
  return long >= near && long <= far && turn < TURNS.most && turn > TURNS.least && dot(faceFor(from, shield, to), out) >= LEANS;
}

type Found = Omit<Bank, 'round' | 'seed' | 'room'>;
/** What can be played from one place: every rope of the round, or, as `fewer`, all but the easiest. */
function* tryPlace(level: Level, cast: Cast, spots: readonly Rope[], feet: Vec, own: BankRound, rng: Rng): Generator<void, { all?: Found; fewer?: Found } | undefined> {
  const eye: Vec = { x: feet.x, y: feet.y + SHOULDER, z: feet.z };
  const middle = (rope: Rope): Vec => ({ x: rope.x, y: (rope.top + rope.foot) / 2, z: rope.z });
  // Ropes that are near enough, and hidden from here all the way down.
  const longest = own.first[1] + own.then[1] * 1.3;
  const isHidden = (rope: Rope, k: number) => {
    const to = { x: rope.x, y: rope.foot + (rope.top - rope.foot) * k, z: rope.z };
    return cast(eye, wayTo(eye, to), length(sub(to, eye))) !== undefined;
  };
  const hidden = spots.map((rope) => ({ rope, away: Math.hypot(rope.x - eye.x, rope.z - eye.z), side: sideOf(eye, middle(rope)) }))
    .filter(({ rope, away }) => away <= longest && away >= metres(2.5) && Math.abs(rope.floor - feet.y) <= metres(1.2))
    .sort((a, b) => a.away - b.away).slice(0, NEAREST * 2)
    .filter(({ rope }) => [0.5, 0.1, 0.9].every((k) => isHidden(rope, k))).slice(0, NEAREST);
  const fewest = own.bounces.length > 2 ? own.bounces.length - 1 : own.bounces.length;
  if (hidden.length < fewest) return undefined;
  yield;

  // Walls near the way to a hidden rope, for the rope behind its corner is to be in the same picture.
  const walls: (Spot & { side: number; isFit?: boolean })[] = [];
  const first = rng();
  for (let i = 0; i < LINES; i++) {
    const near = hidden[i % hidden.length];
    const side = near.side + (((i * 0.618 + first) % 1) * 2 - 1) * TOGETHER;
    if (walls.some((wall) => Math.abs(turnTo(wall.side, side)) < 0.06)) continue;
    const spot = wallAlong(cast, { ...eye, y: feet.y + metres(HEIGHTS[i % HEIGHTS.length]) }, lookWay(side, 0), own.first);
    if (spot) walls.push({ ...spot, side: sideOf(eye, spot.shield) });
  }
  if (walls.length < fewest) return undefined;
  yield;

  const shields: Shield[] = [];
  const ropes: Rope[] = [];
  const ways: { shields: number[]; aim: Vec }[] = [];
  const isFree = (rope: Rope) => ropes.every((other) => Math.hypot(other.x - rope.x, other.z - rope.z) > ROPES_APART);
  const isFit = (wall: (typeof walls)[number]) => (wall.isFit ??= hasRoomFor(cast, eye, wall.side) && suitsShield(cast, eye, wall, own.shield) && isInSight(cast, eye, wall, own.shield));
  const shieldFor = (from: Vec, at: Spot, to: Vec, turning = { by: 0, every: 1 }): Shield => ({ at: at.shield, out: at.out, size: own.shield, faces: faceFor(from, at.shield, to), turns: turning });
  const stands = own.bounces.length - own.turning;
  const steady = { by: 0, every: 1 };

  function* way(bounces: number, turns: { by: number; every: number }): Generator<void, boolean> {
    const from = Math.floor(rng() * walls.length);
    for (let w = 0; w < walls.length; w++) {
      const wall = walls[(from + w) % walls.length];
      const others = ways.map((one) => sideOf(eye, shields[one.shields[0]].at));
      if (others.some((other) => Math.abs(turnTo(other, wall.side)) < APART || Math.abs(turnTo(other, wall.side)) > WIDEST.side * 1.35)) continue;
      const seen = hidden.filter(({ rope, side }) => isFree(rope) && Math.abs(turnTo(wall.side, side)) < TOGETHER);
      if (bounces === 1) {
        const can = seen.filter(({ rope }) => canTurn(eye, wall, middle(rope), own.then));
        if (!can.length || !isFit(wall)) continue;
        yield;
        const start = Math.floor(rng() * can.length);
        const found = can.map((_, i) => can[(start + i) % can.length]).find(({ rope }) => isClear(cast, wall.shield, middle(rope)));
        if (!found) continue;
        shields.push(shieldFor(eye, wall, middle(found.rope), turns));
        ropes.push(found.rope);
        ways.push({ shields: [shields.length - 1], aim: wall.shield });
        return true;
      }
      if (!seen.length || !isFit(wall)) continue;
      yield;
      // By way of a second shield, anywhere that the first can see.
      const start = rng() * 7;
      for (let i = 0; i < 16; i++) {
        const at = start + (i / 16) * 2 * Math.PI;
        const line = { x: Math.cos(at), y: 0, z: Math.sin(at) };
        // Nothing goes on into the wall it hangs on.
        if (dot(line, wall.out) < 0.1) continue;
        const on = wallAlong(cast, wall.shield, line, own.then);
        if (!on || !canTurn(eye, wall, on.shield, own.then) || shields.some((other) => length(sub(other.at, on.shield)) < own.shield * 3)) continue;
        const can = seen.filter(({ rope }) => canTurn(wall.shield, on, middle(rope), own.then));
        if (!can.length || !suitsShield(cast, wall.shield, on, own.shield)) continue;
        const found = can.find(({ rope }) => isClear(cast, on.shield, middle(rope)));
        if (!found) continue;
        shields.push(shieldFor(eye, wall, on.shield, turns), shieldFor(wall.shield, on, middle(found.rope)));
        ropes.push(found.rope);
        ways.push({ shields: [shields.length - 2, shields.length - 1], aim: wall.shield });
        return true;
      }
    }
    return false;
  }
  // The hardest first, for the easiest is what can be left out.
  for (let n = own.bounces.length - 1; n >= 0; n--) {
    if (!(yield* way(own.bounces[n], n >= stands ? own.turns : steady)) && (n > 0 || ways.length < fewest)) return undefined;
  }
  // They are cut from the easiest on.
  ways.reverse();
  const order = ropes.slice().reverse();
  ropes.splice(0, ropes.length, ...order);
  const isWhole = ways.length === own.bounces.length;

  // Bells beside the way, where a bolt that goes straight for the rope clears them by a whisker.
  const bells: Vec[] = [];
  for (const [n, way] of ways.entries()) {
    if (bells.length >= own.bells) break;
    const last = shields[way.shields.at(-1)!].at;
    const to = middle(ropes[n]);
    const line = wayTo(last, to);
    const aside = unit({ x: line.z, y: 0, z: -line.x });
    for (const share of [0.72, 0.6, 0.82]) {
      const side = rng() < 0.5 ? 1 : -1;
      const at = add(add(last, line, length(sub(to, last)) * share), aside, side * (BELL + BELL_OFF));
      if (level.nearest(at.x, at.z, at.y - BELL, at.y + BELL, BELL + metres(0.1))) continue;
      if (!cast(at, { x: 0, y: 1, z: 0 }, metres(9))) continue;
      bells.push(at);
      break;
    }
  }
  if (bells.length < own.bells) return undefined;

  // Tried, as it will be played.
  const table = { shields, ropes, bells };
  const cuts = ropes.map(() => own.rope);
  const isSolved = ways.every(({ aim }, n) => {
    const end = pathOf(table, cuts, cast, eye, wayTo(eye, aim), 0).at(-1)!;
    return end.ends === 'rope' && end.which === n;
  });
  if (!isSolved) return undefined;
  // Facing the middle of the shields, with room for the camera behind the shoulder and nothing before it.
  const sides = ways.map(({ aim }) => sideOf(eye, aim));
  const turned = sides.map((side) => turnTo(sides[0], side));
  const yaw = sides[0] + (Math.min(...turned) + Math.max(...turned)) / 2;
  const faces = [yaw, ...sides].find((side) => sides.every((other) => Math.abs(turnTo(side, other)) < WIDEST.side) && hasRoomFor(cast, eye, side));
  if (faces === undefined) return undefined;
  const found = { shields, ropes, bells, feet, yaw: faces, pitch: 0.05, ways };
  return isWhole ? { all: found } : { fewer: found };
}

const known = new WeakMap<Level, Map<number, Rope[]>>();
/** Every place on a floor where a rope could hang from a ceiling, clear of what stands there: looked for once in a castle, for every room and round. */
function* ropesOn(storeys: Storeys, level: Level, floor: number): Generator<void, readonly Rope[]> {
  const own = known.get(level) ?? new Map<number, Rope[]>();
  known.set(level, own);
  const before = own.get(floor);
  if (before) return before;
  const rng = createRng(floor * 577 + 11);
  const cast = castIn(level);
  const base = (floor - 1) * 2;
  const ropes: Rope[] = [];
  for (const room of storeys.plan.rooms) {
    if (room.floor !== floor || !isRoom(room) || room.openToSky) continue;
    yield;
    for (const id of room.cells) {
      const [cx, cy] = storeys.cells.get(id)!.centre;
      for (let i = 0; i < 2; i++) {
        const [x, z] = [cx + (rng() - 0.5) * metres(1.8), -cy + (rng() - 0.5) * metres(1.8)];
        const y = level.surfaceBelow(x, z, base + metres(0.6), base - metres(1.2));
        if (y === undefined || level.nearest(x, z, y + metres(0.7), y + metres(3), metres(0.35))) continue;
        const up = cast({ x, y: y + metres(0.7), z }, { x: 0, y: 1, z: 0 }, FURTHEST / 3);
        if (!up) continue;
        const foot = y + ROPE_PART.foot;
        const top = Math.min(y + metres(0.7) + up.distance, foot + ROPE_PART.most);
        if (top - foot >= ROPE_PART.least) ropes.push({ x, z, foot, top, floor: y });
      }
    }
  }
  own.set(floor, ropes);
  return ropes;
}

/** The bank shot that a castle has for a round and a seed, if it has a place for one, stopping every few milliseconds for a page that has pictures to draw meanwhile. */
export function* findBank(storeys: Storeys, level: Level, round: Round, seed: number, inRoom?: string): Generator<void, Bank | undefined> {
  if (!level.cast) return undefined;
  const rng = createRng((seed * 6661 + round * 4733) ^ 0x51ab);
  const own = BANK[round];
  let casts = 0;
  const look = castIn(level);
  const cast: Cast = (from, way, far) => { casts++; return look(from, way, far); };
  const rooms = storeys.plan.rooms.filter((room) => isRoom(room) && room.kind !== 'wallWalk' && (inRoom === undefined || room.id === inRoom))
    .map((room) => ({ room, worth: Math.min(6, room.cells.length) + rng() * 5 })).sort((a, b) => b.worth - a.worth);
  // A castle with nowhere for them all may have somewhere for one fewer: the easiest is left out.
  let fewer: Bank | undefined;
  // Asked for by itself, with no room named, it may take its time.
  const [tries, most] = inRoom === undefined ? [90, 10200] : [TRIES, MOST_CASTS];
  for (const [n, { room }] of rooms.slice(0, 90).entries()) {
    if (fewer && n >= ENOUGH) break;
    const spots = yield* ropesOn(storeys, level, room.floor);
    yield;
    casts = 0;
    for (let i = 0; i < Math.min(tries, room.cells.length * (inRoom === undefined ? 21 : 7)) && casts < most; i++) {
      const [cx, cy] = storeys.cells.get(room.cells[Math.floor(rng() * room.cells.length)])!.centre;
      const [x, z] = [cx + (rng() - 0.5) * metres(1.2), -cy + (rng() - 0.5) * metres(1.2)];
      const base = (room.floor - 1) * 2;
      const y = level.surfaceBelow(x, z, base + metres(0.6), base - metres(1.2));
      if (y === undefined || !fits(level, { x, y, z })) continue;
      const found = yield* tryPlace(level, cast, spots, { x, y, z }, own, rng);
      if (found?.all) return { ...found.all, round, seed, room: room.id };
      if (found?.fewer) fewer ??= { ...found.fewer, round, seed, room: room.id };
    }
  }
  return fewer;
}

export function bankIn(...asked: Parameters<typeof findBank>): Bank | undefined {
  const search = findBank(...asked);
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
}
