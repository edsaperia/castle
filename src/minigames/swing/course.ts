// The way that he swings along: a level stretch of a way through the castle, its corners rounded, with things hung from its
// ceiling. They are laid out so that each can be reached from the one before, with a moment to let go in, by swinging it
// out here. Along the way in metres; places in the drawing's coordinates. Plain data.
import { distancesFrom, findPath, type NavGraph } from '../../guards/navigation';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import { metres, METRES_PER_UNIT } from '../../scale';
import type { Round } from '../frame';
import type { Spot } from '../minigame';
import { BODY, MEASURES, SWINGING, WAY } from './measures';

export type ThingKind = 'chandelier' | 'beam' | 'rope' | 'bell rope';
/** Something to swing on: how far along the way, how high over the floor what it hangs from is, how long it is, and how high the ceiling over it. */
export interface Thing { readonly kind: ThingKind; readonly s: number; readonly top: number; readonly long: number; readonly ceiling: number; readonly phase: number }

export interface Course {
  readonly round: Round;
  readonly seed: number;
  /** Its floor, in the drawing's coordinates. */
  readonly floor: number;
  /** A place every `STEP` metres along it, with how high the ceiling is over the floor there, in metres. */
  readonly places: readonly { readonly x: number; readonly z: number; readonly ceiling: number }[];
  readonly length: number;
  readonly things: readonly Thing[];
  readonly start: Spot;
  readonly ends: Spot;
}
export const STEP = 0.1;
/** Flat ways are looked at up to this long. */
const LONGEST = 46;

export function along({ places }: Pick<Course, 'places'>, s: number): { x: number; z: number; yaw: number; ceiling: number } {
  const i = Math.min(places.length - 1.001, Math.max(0, s / STEP));
  const [a, b] = [places[Math.floor(i)], places[Math.floor(i) + 1]];
  const k = i - Math.floor(i);
  // The way it goes is taken over a little of it, for it to turn smoothly.
  const [c, d] = [places[Math.max(0, Math.floor(i) - 3)], places[Math.min(places.length - 1, Math.floor(i) + 4)]];
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(-(d.x - c.x), -(d.z - c.z)), ceiling: a.ceiling };
}

/** From a thing's top to the middle of him, hanging from it. */
export const armOf = ({ long }: Pick<Thing, 'long'>): number => long + BODY.hangs;
/** How fast he goes at an angle, swinging up to `SWINGING.up`, round what the thing hangs from. */
export const paceAt = (arm: number, angle: number): number => Math.sqrt(Math.max(0, (2 * SWINGING.falls / arm) * (Math.cos(angle) - Math.cos(SWINGING.up))));

/** Whether letting go of one at an angle brings him to the next, however late he takes it, with no stone over him on the way. */
export function carries(from: Thing, to: Thing, angle: number, reach: number, ceilingAt: (s: number) => number): boolean {
  const arm = armOf(from);
  const pace = paceAt(arm, angle) * arm * SWINGING.springs;
  let [x, y] = [from.s + Math.sin(angle) * arm, from.top - Math.cos(angle) * arm];
  const vx = pace * Math.cos(angle);
  let vy = pace * Math.sin(angle);
  const [hx, hy] = [to.s, to.top - to.long];
  let within = 0;
  for (let t = 0; t < 2; t += 1 / 60) {
    if (Math.hypot(x - hx, y - hy) < BODY.hangs + reach) within++;
    else if (within > 0) break;
    [x, y] = [x + vx / 60, y + vy / 60];
    vy -= SWINGING.floats / 60;
    if (y + BODY.round > ceilingAt(x) || y < BODY.feet + 0.1) break;
  }
  // Time enough to see that he is there.
  return within >= 10;
}

/** For how long, on the first swing of a thing, letting go brings him to the next. */
export function momentOf(from: Thing, to: Thing, reach: number, ceilingAt: (s: number) => number): number {
  const arm = armOf(from);
  let [angle, most, now] = [-0.5, 0, 0];
  for (let t = 0; t < 3 && angle < SWINGING.up - 0.02; t += 1 / 60) {
    now = carries(from, to, angle, reach, ceilingAt) ? now + 1 / 60 : 0;
    most = Math.max(most, now);
    angle += Math.max(0.05, paceAt(arm, angle)) / 60;
  }
  return most;
}

/** The corners of a way rounded, and a place at every step of it. */
export function rounded(corners: readonly { x: number; z: number }[]): { x: number; z: number }[] {
  let points = corners.filter(({ x, z }, i) => i === 0 || Math.hypot(x - corners[i - 1].x, z - corners[i - 1].z) > 1e-3);
  for (let again = 0; again < 4; again++) points = points.flatMap((to, i) => {
    if (i === 0) return [to];
    const from = points[i - 1];
    const cut = (k: number) => ({ x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k });
    return i === 1 && i === points.length - 1 ? [to] : i === 1 ? [cut(0.75)] : i === points.length - 1 ? [cut(0.25), to] : [cut(0.25), cut(0.75)];
  });
  const step = metres(STEP);
  const every: { x: number; z: number }[] = [points[0]];
  let left = step;
  for (let i = 1; i < points.length; i++) {
    const [from, to] = [points[i - 1], points[i]];
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    let at = left;
    for (; at <= far; at += step) every.push({ x: from.x + ((to.x - from.x) * at) / far, z: from.z + ((to.z - from.z) * at) / far });
    left = at - far;
  }
  return every;
}

/** The first level stretch of a way on the guards' graph, from its beginning. */
export function levelPart(graph: NavGraph, path: readonly number[]): number[] {
  const isLevel = (node: number) => Number.isFinite(graph.height[node]) && graph.kind[node] !== 'stair';
  if (path.length === 0 || !isLevel(path[0])) return [];
  const end = path.findIndex((node) => !isLevel(node) || Math.abs(graph.height[node] - graph.height[path[0]]) > 0.05);
  return path.slice(0, end < 0 ? undefined : end);
}

const heading = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

/** Hangs things along a level way, or says that it is too short or too low. It stops every few milliseconds. */
export function* hangOn(level: Level, graph: NavGraph, path: readonly number[], round: Round, seed: number): Generator<void, Course | undefined> {
  const part = levelPart(graph, path);
  if (part.length < 3) return undefined;
  const { things: [least, most], moment, reach } = MEASURES[round];
  const floor = graph.height[part[0]];
  const all = rounded(part.map((node) => ({ x: graph.x[node], z: -graph.y[node] }))).slice(0, LONGEST / STEP);
  if (all.length * STEP < WAY.first + WAY.last + (least - 1) * WAY.apart) return undefined;
  const places: Course['places'][number][] = [];
  for (const [i, { x, z }] of all.entries()) {
    if (i % 12 === 0) yield;
    if (i % 2 === 0 && level.nearest(x, z, floor + metres(WAY.clear), floor + metres(2.2), metres(WAY.beside))) break;
    const up = level.cast?.(x, floor + metres(1), z, 0, 1, 0, 12);
    places.push({ x, z, ceiling: up ? 1 + up.distance * METRES_PER_UNIT : 12 });
  }
  const length = (places.length - 1) * STEP;
  if (length < WAY.first + WAY.last + (least - 1) * WAY.apart) return undefined;
  /** The lowest of it round there: an arch he goes under. */
  const ceilingAt = (s: number) => { let low = 12; for (let k = -2; k <= 2; k++) low = Math.min(low, places[Math.min(places.length - 1, Math.max(0, Math.round(s / STEP) + k))].ceiling); return low; };
  const rng = createRng(seed * 53 + round);
  /** Something that hangs there, if there is room under the ceiling for him to swing on it. */
  const hung = (s: number, kind: ThingKind): Thing | undefined => {
    const ceiling = ceilingAt(s);
    const lowest = BODY.hangs + BODY.feet + WAY.clear;
    const room = ceiling - WAY.under - lowest;
    if (along({ places }, s).ceiling > WAY.highest || room < WAY.long[0]) return undefined;
    const long = Math.min(WAY.long[1], WAY.long[0] + (room - WAY.long[0]) * (0.55 + 0.45 * rng()));
    // In a high room they hang on chains, and he goes no higher than he must.
    return { kind, s, long, top: Math.min(ceiling - WAY.under, lowest + long + 0.5 * rng()), ceiling: along({ places }, s).ceiling, phase: rng() * Math.PI * 2 };
  };
  const KINDS = ['chandelier', 'beam', 'rope'] as const;
  let best: Thing[] = [];
  for (let attempt = 0; attempt < 10; attempt++) {
    yield;
    const things: Thing[] = [];
    let from: Thing | undefined;
    for (let s: number = WAY.first; s < Math.min(length, WAY.first + 0.8) && !from; s += 0.2) from = hung(s, KINDS[Math.floor(rng() * 3)]);
    while (from) {
      things.push(from);
      if (things.length >= most) break;
      const last: Thing = from;
      from = undefined;
      const kind = KINDS[(KINDS.indexOf(last.kind as (typeof KINDS)[number]) + 1 + Math.floor(rng() * 2)) % 3];
      // The furthest that can be reached in time, and then somewhat nearer by the seed.
      const can: Thing[] = [];
      for (let far = 5.2; far >= WAY.apart && can.length < 7; far -= 0.15) {
        if (last.s + far > length - WAY.last) continue;
        const to = hung(last.s + far, kind);
        if (to && momentOf(last, to, reach, ceilingAt) >= moment) can.push(to);
        yield;
      }
      from = can[Math.floor(rng() * can.length)];
    }
    if (things.length > best.length) best = things;
    if (best.length >= Math.min(most, Math.floor(length / 3))) break;
  }
  if (best.length < least) return undefined;
  const things = best.map((one, i): Thing => (i === best.length - 1 ? { ...one, kind: 'bell rope' } : one));
  const way = { places };
  const under = (s: number): Spot => { const { x, z, yaw } = along(way, s); return { x, y: floor, z, yaw }; };
  return { round, seed, floor, places, length, things, start: { ...under(0), yaw: heading(places[0], places[Math.min(places.length - 1, 12)]) }, ends: under(things.at(-1)!.s) };
}

/** A way for it by itself, from somewhere to somewhere else in the castle, by the seed. */
export function* findCourse(level: Level, graph: NavGraph, round: Round, seed: number, wanted?: string): Generator<void, Course | undefined> {
  const rng = createRng(seed * 11 + 3);
  const cells = graph.kind.flatMap((kind, node) => (kind === 'cell' && graph.next[node].length > 0 && !/stair|court|wallWalk|bridge/i.test(graph.roomKind[node]) ? [node] : []));
  const starts = cells.filter((node) => wanted === undefined || graph.room[node] === wanted);
  for (let tries = 0; tries < 60 && starts.length > 0; tries++) {
    yield;
    const from = starts[Math.floor(rng() * starts.length)];
    const near = distancesFrom(graph, from, LONGEST * metres(1));
    const ends = cells.filter((node) => (near.get(node) ?? 0) > metres(17) && Math.abs(graph.height[node] - graph.height[from]) < 0.05);
    if (ends.length === 0) continue;
    const path = findPath(graph, from, ends[Math.floor(rng() * ends.length)]);
    const course = path && (yield* hangOn(level, graph, path, round, seed + tries));
    if (course) return course;
  }
  return undefined;
}
