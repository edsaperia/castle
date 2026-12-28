// A level stretch of a way through the castle, its corners rounded, for one who goes along it over the floor: the swing and
// the echo. Along it in metres; places in the drawing's coordinates. Plain data.
import { distancesFrom, findPath, type NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { createRng } from '../rng';
import { metres, METRES_PER_UNIT } from '../scale';
import type { Spot } from './minigame';

export interface LevelWay {
  /** Its floor, in the drawing's coordinates. */
  readonly floor: number;
  /** A place every `STEP` metres along it, with how high the ceiling is over the floor there, in metres. */
  readonly places: readonly { readonly x: number; readonly z: number; readonly ceiling: number }[];
  readonly length: number;
}
export const STEP = 0.1;
/** Level ways are looked at up to this long. */
const LONGEST = 46;

export function along({ places }: Pick<LevelWay, 'places'>, s: number): { x: number; z: number; yaw: number; ceiling: number } {
  const i = Math.min(places.length - 1.001, Math.max(0, s / STEP));
  const [a, b] = [places[Math.floor(i)], places[Math.floor(i) + 1]];
  const k = i - Math.floor(i);
  // The way it goes is taken over a little of it, for it to turn smoothly.
  const [c, d] = [places[Math.max(0, Math.floor(i) - 3)], places[Math.min(places.length - 1, Math.floor(i) + 4)]];
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(-(d.x - c.x), -(d.z - c.z)), ceiling: a.ceiling };
}

/** The lowest of the ceiling round there: an arch that is gone under. */
export function lowestAt({ places }: Pick<LevelWay, 'places'>, s: number): number {
  let low = Infinity;
  for (let k = -2; k <= 2; k++) low = Math.min(low, places[Math.min(places.length - 1, Math.max(0, Math.round(s / STEP) + k))].ceiling);
  return low;
}
export function spotOn(way: LevelWay, s: number): Spot { const { x, z, yaw } = along(way, s); return { x, y: way.floor, z, yaw }; }
export function startYaw({ places }: LevelWay): number { const [from, to] = [places[0], places[Math.min(places.length - 1, 12)]]; return Math.atan2(-(to.x - from.x), -(to.z - from.z)); }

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

/** What a way needs: how long it is at least, and how much air: between two heights over the floor, so far to each side. In metres. */
export interface AirWanted { readonly shortest: number; readonly from: number; readonly to: number; readonly beside: number }

/** The level stretch that a way on the guards' graph begins with, as far as there is air enough, or none if that is too short. It stops every few milliseconds. */
export function* levelWay(level: Level, graph: NavGraph, path: readonly number[], { shortest, from, to, beside }: AirWanted): Generator<void, LevelWay | undefined> {
  const part = levelPart(graph, path);
  if (part.length < 3) return undefined;
  const floor = graph.height[part[0]];
  const all = rounded(part.map((node) => ({ x: graph.x[node], z: -graph.y[node] }))).slice(0, LONGEST / STEP);
  if ((all.length - 1) * STEP < shortest) return undefined;
  const places: LevelWay['places'][number][] = [];
  for (const [i, { x, z }] of all.entries()) {
    if (i % 12 === 0) yield;
    if (i % 2 === 0 && level.nearest(x, z, floor + metres(from), floor + metres(to), metres(beside))) break;
    const up = level.cast?.(x, floor + metres(1), z, 0, 1, 0, 12);
    places.push({ x, z, ceiling: up ? 1 + up.distance * METRES_PER_UNIT : 25 });
  }
  const length = (places.length - 1) * STEP;
  return length < shortest ? undefined : { floor, places, length };
}

/** The first that will do of some ways from somewhere to somewhere else in the castle, by the seed, from `wanted` if a room is named. */
export function* findOnWays<Found>(graph: NavGraph, seed: number, wanted: string | undefined, look: (path: readonly number[], seed: number) => Generator<void, Found | undefined>): Generator<void, Found | undefined> {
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
    const found = path && (yield* look(path, seed + tries));
    if (found) return found;
  }
  return undefined;
}
