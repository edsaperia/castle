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

const TRIES = 26;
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
/** Somewhere on a wall for a shield, along a line, if there is one between so near and so far. */
function wallAlong(cast: Cast, from: Vec, way: Vec, [near, far]: readonly [number, number], size: number): Spot | undefined {
  const hit = cast(from, way, far + SHIELD_OUT);
  if (!hit || hit.distance < near || Math.abs(hit.ny) > 0.15) return undefined;
  const out = unit({ x: hit.nx, y: 0, z: hit.nz });
  if (dot(out, way) > -0.25) return undefined;
  const shield = add(add(from, way, hit.distance), out, SHIELD_OUT);
  // Flat wall behind all of it.
  const along = { x: out.z, y: 0, z: -out.x };
  const flat = [add(shield, along, size), add(shield, along, -size), { ...shield, y: shield.y + size }, { ...shield, y: shield.y - size }];
  const back = scale(out, -1);
  if (!flat.every((at) => Math.abs((cast(at, back, SHIELD_OUT * 3)?.distance ?? 99) - SHIELD_OUT) < metres(0.12))) return undefined;
  return isClear(cast, from, shield) ? { shield, out } : undefined;
}

function* tryPlace(level: Level, spots: readonly Rope[], feet: Vec, own: BankRound, rng: Rng): Generator<void, Omit<Bank, 'round' | 'seed' | 'room'> | undefined> {
  const cast = castIn(level);
  const eye: Vec = { x: feet.x, y: feet.y + SHOULDER, z: feet.z };
  // Ropes that are near enough, and hidden from here all the way down.
  const longest = own.first[1] + own.then[1] * 1.3;
  const hidden = spots.filter((rope) => {
    const away = Math.hypot(rope.x - eye.x, rope.z - eye.z);
    if (away > longest || away < metres(2.5) || Math.abs(rope.floor - feet.y) > metres(1.2)) return false;
    return [0.1, 0.5, 0.9].every((k) => {
      const to = { x: rope.x, y: rope.foot + (rope.top - rope.foot) * k, z: rope.z };
      return cast(eye, wayTo(eye, to), length(sub(to, eye))) !== undefined;
    });
  });
  if (hidden.length < own.bounces.length) return undefined;
  yield;

  const walls: Spot[] = [];
  const first = rng() * 7;
  for (let i = 0; i < 72; i++) {
    const at = first + (i / 72) * 2 * Math.PI;
    const up = feet.y + metres(HEIGHTS[i % HEIGHTS.length]);
    const spot = wallAlong(cast, { ...eye, y: up }, { x: Math.cos(at), y: 0, z: Math.sin(at) }, own.first, own.shield);
    if (spot && isClear(cast, eye, spot.shield)) walls.push(spot);
  }
  if (walls.length < own.bounces.length) return undefined;
  yield;

  const shields: Shield[] = [];
  const ropes: Rope[] = [];
  const ways: { shields: number[]; aim: Vec }[] = [];
  const isLeaning = (face: Vec, out: Vec) => dot(face, out) >= LEANS;
  const suits = (from: Vec, at: Vec, to: Vec) => {
    const turn = dot(wayTo(at, from), wayTo(at, to));
    return turn < TURNS.most && turn > TURNS.least;
  };
  const middle = (rope: Rope): Vec => ({ x: rope.x, y: (rope.top + rope.foot) / 2, z: rope.z });
  const isFree = (rope: Rope) => ropes.every((other) => Math.hypot(other.x - rope.x, other.z - rope.z) > ROPES_APART);
  const mostTurning = own.bounces.length - own.turning;
  for (const [n, bounces] of own.bounces.entries()) {
    const turns = n >= mostTurning ? own.turns : { by: 0, every: 1 };
    let isFound = false;
    for (const wall of walls.slice().sort(() => rng() - 0.5)) {
      yield;
      const side = sideOf(eye, wall.shield);
      const others = ways.map((way) => sideOf(eye, shields[way.shields[0]].at));
      if (others.some((other) => Math.abs(turnTo(other, side)) < APART || Math.abs(turnTo(other, side)) > WIDEST.side * 1.35)) continue;
      const reach = (from: Vec, at: Spot) => hidden.filter((rope) => {
        const to = middle(rope);
        const far = length(sub(to, at.shield));
        return isFree(rope) && Math.abs(turnTo(side, sideOf(eye, to))) < TOGETHER && far >= own.then[0] && far <= own.then[1] && suits(from, at.shield, to) && isLeaning(faceFor(from, at.shield, to), at.out) && isClear(cast, at.shield, to);
      });
      const shieldFor = (from: Vec, at: Spot, to: Vec, turning = { by: 0, every: 1 }): Shield => ({ at: at.shield, out: at.out, size: own.shield, faces: faceFor(from, at.shield, to), turns: turning });
      if (bounces === 1) {
        const all = reach(eye, wall);
        if (!all.length) continue;
        const rope = all[Math.floor(rng() * all.length)];
        shields.push(shieldFor(eye, wall, middle(rope), turns));
        ropes.push(rope);
        ways.push({ shields: [shields.length - 1], aim: wall.shield });
        isFound = true;
        break;
      }
      // By way of a second shield, anywhere that the first can see.
      const start = rng() * 7;
      for (let i = 0; i < 24 && !isFound; i++) {
        const at = start + (i / 24) * 2 * Math.PI;
        const on = wallAlong(cast, wall.shield, { x: Math.cos(at), y: 0, z: Math.sin(at) }, own.then, own.shield);
        if (!on || !suits(eye, wall.shield, on.shield) || !isLeaning(faceFor(eye, wall.shield, on.shield), wall.out)) continue;
        if (shields.some((other) => length(sub(other.at, on.shield)) < own.shield * 3)) continue;
        const all = reach(wall.shield, on);
        if (!all.length) continue;
        const rope = all[Math.floor(rng() * all.length)];
        shields.push(shieldFor(eye, wall, on.shield, turns), shieldFor(wall.shield, on, middle(rope)));
        ropes.push(rope);
        ways.push({ shields: [shields.length - 2, shields.length - 1], aim: wall.shield });
        isFound = true;
      }
      if (isFound) break;
    }
    if (!isFound) return undefined;
  }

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
  const isSeen = [yaw, ...sides].every((side) => {
    const camera = cameraAt(eye, side, 0.05);
    const to = sub(camera, eye);
    const far = length(to);
    return !cast(eye, scale(to, 1 / far), far + metres(0.25)) && [-0.4, -0.2, 0, 0.2].every((off) => !cast(camera, lookWay(side + off, 0), metres(2.2)));
  });
  if (!isSeen || !ways.every(({ aim }) => { const from = cameraAt(eye, sideOf(eye, aim), 0.05); 
    // All of the shield in sight, and not half of it behind a corner.
    const aside = unit({ x: aim.z - from.z, y: 0, z: from.x - aim.x });
    return isClear(cast, from, aim) && [-0.6, 0.6].every((by) => {
      const edge = add(aim, aside, by * own.shield);
      return !cast(from, wayTo(from, edge), length(sub(edge, from)) - metres(0.1));
    });
  })) return undefined;
  return { shields, ropes, bells, feet, yaw, pitch: 0.05, ways };
}

/** Every place on a floor where a rope could hang from a ceiling, clear of what stands there. */
function* ropesOn(storeys: Storeys, level: Level, floor: number, rng: Rng): Generator<void, Rope[]> {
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
  return ropes;
}

/** The bank shot that a castle has for a round and a seed, if it has a place for one, stopping every few milliseconds for a page that has pictures to draw meanwhile. */
export function* findBank(storeys: Storeys, level: Level, round: Round, seed: number, inRoom?: string): Generator<void, Bank | undefined> {
  if (!level.cast) return undefined;
  const rng = createRng((seed * 6661 + round * 4733) ^ 0x51ab);
  const own = BANK[round];
  const spots = new Map<number, Rope[]>();
  const rooms = storeys.plan.rooms.filter((room) => isRoom(room) && room.kind !== 'wallWalk' && (inRoom === undefined || room.id === inRoom))
    .map((room) => ({ room, worth: Math.min(6, room.cells.length) + rng() * 5 })).sort((a, b) => b.worth - a.worth);
  // A castle with nowhere for them all may have somewhere for one fewer: the easiest is left out.
  for (const wants of own.bounces.length > 2 ? [own, { ...own, bounces: own.bounces.slice(1) }] : [own]) {
    for (const { room } of rooms.slice(0, 40)) {
      if (!spots.has(room.floor)) spots.set(room.floor, yield* ropesOn(storeys, level, room.floor, rng));
      yield;
      for (let i = 0; i < Math.min(TRIES, room.cells.length * 3); i++) {
        const [cx, cy] = storeys.cells.get(room.cells[Math.floor(rng() * room.cells.length)])!.centre;
        const [x, z] = [cx + (rng() - 0.5) * metres(1.2), -cy + (rng() - 0.5) * metres(1.2)];
        const base = (room.floor - 1) * 2;
        const y = level.surfaceBelow(x, z, base + metres(0.6), base - metres(1.2));
        if (y === undefined || !fits(level, { x, y, z })) continue;
        const found = yield* tryPlace(level, spots.get(room.floor)!, { x, y, z }, wants, rng);
        if (found) return { ...found, round, seed, room: room.id };
      }
    }
  }
  return undefined;
}

export function bankIn(...asked: Parameters<typeof findBank>): Bank | undefined {
  const search = findBank(...asked);
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
}
