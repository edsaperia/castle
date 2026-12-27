// The course of Dog's tray: a way through the castle, down its stairs, made into a smooth line that keeps clear of the
// stone, with how much room there is on either side of it all along. The stone is asked for all of it.
import type { Level } from '../../player/level';
import { metres } from '../../scale';
import { HALF, RIDE, SPIRAL } from './measures';

/** One point of the line, `STEP` after the last: where it is, the way it goes, how it bends, how steep it is, and the room to the left and right of its middle for hers. */
export interface CoursePoint {
  readonly x: number; readonly y: number; readonly z: number;
  /** The way it goes, level, of length 1. */
  readonly dx: number; readonly dz: number;
  /** To the right is more than 0: one over how wide it bends. */
  readonly bend: number;
  /** Down is more than 0: how much it drops for each unit along. */
  readonly drop: number;
  readonly left: number; readonly right: number;
}
export interface Course { readonly points: readonly CoursePoint[]; readonly length: number; readonly drops: number }

/** So far from one point of the line to the next. */
export const STEP = metres(0.25);
/** Smoothed so many times; and she keeps so far from stone where she can. */
const SMOOTHS = 60;
const CLEAR = metres(0.62);
/** The room to a side is looked for no further than this. */
const WIDEST = metres(1.5);
/** On a stair its own steps are not in the way: only what is higher than this. */
const OVER_STEPS = metres(0.95);
const OVER_FLOOR = metres(0.12);
const TOP = metres(1.2);

type Mutable = { x: number; y: number; z: number };

/** A line through these places, `y` undefined where only the steps know. It stops every few milliseconds. */
export function* courseAlong(level: Level, places: readonly { readonly x: number; readonly z: number; readonly y: number | undefined }[]): Generator<void, Course | undefined> {
  if (places.length < 2) return undefined;
  // Heights where only the steps know them: between those that are known, by how far along, and then as the steps are.
  const along = [0];
  for (let i = 1; i < places.length; i++) along.push(along[i - 1] + Math.hypot(places[i].x - places[i - 1].x, places[i].z - places[i - 1].z));
  const heights = places.map(({ y }) => y);
  for (let i = 0; i < heights.length; i++) {
    if (heights[i] !== undefined) continue;
    const [a, b] = [i - 1, heights.findIndex((y, k) => k > i && y !== undefined)];
    if (a < 0 || b < 0) return undefined;
    heights[i] = heights[a]! + (heights[b]! - heights[a]!) * (along[i] - along[a]) / Math.max(1e-6, along[b] - along[a]);
  }
  // Laid out in even steps.
  let line: Mutable[] = [];
  for (let i = 0, s = 0; s <= along.at(-1)!; s += STEP) {
    while (i < places.length - 2 && along[i + 1] < s) i++;
    const k = Math.min(1, (s - along[i]) / Math.max(1e-6, along[i + 1] - along[i]));
    line.push({ x: places[i].x + (places[i + 1].x - places[i].x) * k, y: heights[i]! + (heights[i + 1]! - heights[i]!) * k, z: places[i].z + (places[i + 1].z - places[i].z) * k });
  }
  if (line.length < 8) return undefined;
  yield;
  const isSteep = (i: number) => { const [a, b] = [line[Math.max(0, i - 3)], line[Math.min(line.length - 1, i + 3)]]; return Math.abs(a.y - b.y) > STEP * 0.9; };
  let steep = line.map((_, i) => isSteep(i));
  for (let round = 0; round < SMOOTHS; round++) {
    const was = line;
    line = was.map((point, i) => {
      if (i === 0 || i === was.length - 1) return point;
      // On a stair it is held to the walk's own line; elsewhere it cuts corners as far as the stone lets it.
      const reach = steep[i] ? 1 : 3;
      let [x, z, count] = [0, 0, 0];
      for (let k = -reach; k <= reach; k++) { const { x: ox, z: oz } = was[Math.min(was.length - 1, Math.max(0, i + k))]; [x, z, count] = [x + ox, z + oz, count + 1]; }
      return { x: x / count, y: point.y, z: z / count };
    });
    if (round % 3 === 2) for (let i = 1; i < line.length - 1; i++) {
      const point = line[i];
      const near = level.nearest(point.x, point.z, point.y + (steep[i] ? OVER_STEPS : OVER_FLOOR), point.y + TOP, CLEAR);
      if (near && near.distance > 1e-4) {
        const push = (CLEAR - near.distance) * 0.5 / near.distance;
        point.x -= near.dx * push;
        point.z -= near.dz * push;
      }
      if (i % 60 === 0) yield;
    }
  }
  // Even steps again, for corners have been cut.
  const even: Mutable[] = [line[0]];
  for (let i = 1, left = STEP; i < line.length; ) {
    const from = even.at(-1)!;
    const far = Math.hypot(line[i].x - from.x, line[i].z - from.z);
    if (far < left) { i++; continue; }
    const k = left / far;
    even.push({ x: from.x + (line[i].x - from.x) * k, y: from.y + (line[i].y - from.y) * k, z: from.z + (line[i].z - from.z) * k });
    left = STEP;
  }
  line = even;
  steep = line.map((_, i) => isSteep(i));
  yield;
  // As the floor and the steps are, evened out.
  const floor = line.map((point, i) => level.surfaceBelow(point.x, point.z, point.y + metres(steep[i] ? 0.8 : 0.5), point.y - metres(0.9)) ?? point.y);
  const evened = floor.map((_, i) => { let [sum, count] = [0, 0]; for (let k = -3; k <= 3; k++) if (floor[i + k] !== undefined) [sum, count] = [sum + floor[i + k], count + 1]; return sum / count; });
  const points: CoursePoint[] = [];
  for (let i = 0; i < line.length; i++) {
    if (i % 50 === 49) yield;
    const [a, b] = [line[Math.max(0, i - 2)], line[Math.min(line.length - 1, i + 2)]];
    const long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const [dx, dz] = [(b.x - a.x) / long, (b.z - a.z) / long];
    const { x, z } = line[i];
    const y = evened[i];
    /** How far there is floor and no stone, to one side. */
    const room = (sx: number, sz: number) => {
      const up = steep[i] ? OVER_STEPS : metres(0.3);
      const hit = level.cast?.(x, y + up, z, sx, 0, sz, WIDEST);
      const most = hit ? hit.distance : WIDEST;
      let far = 0;
      while (far + metres(0.2) <= most) {
        const under = level.surfaceBelow(x + sx * (far + metres(0.2)), z + sz * (far + metres(0.2)), y + metres(0.45), y - metres(0.45));
        if (under === undefined) break;
        far += metres(0.2);
      }
      return Math.max(0, Math.min(most, far + metres(0.1)) - HALF);
    };
    points.push({ x, y, z, dx, dz, bend: 0, drop: 0, left: room(dz, -dx), right: room(-dz, dx) });
  }
  const last = points.length - 1;
  const made = points.map((point, i) => {
    const [a, b] = [points[Math.max(0, i - 3)], points[Math.min(last, i + 3)]];
    const span = Math.max(1, Math.min(last, i + 3) - Math.max(0, i - 3)) * STEP;
    // From one way to the next, to the right.
    const turn = Math.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz);
    // No wider all at once than it is a little before and after, so that no jamb stands out without warning.
    let [left, right] = [Infinity, Infinity];
    for (let k = -2; k <= 2; k++) { const near = points[Math.min(last, Math.max(0, i + k))]; [left, right] = [Math.min(left, near.left), Math.min(right, near.right)]; }
    return { ...point, bend: turn / span, drop: (a.y - b.y) / span, left, right };
  });
  // Where there is no way through for the shield, the course is only what is before it or after it: whichever drops most.
  const isTight = made.map(({ x, y, z }, i) => level.nearest(x, z, y + (steep[i] ? OVER_STEPS : metres(0.2)), y + metres(steep[i] ? 1.1 : 0.9), metres(0.16)) !== undefined);
  let best: Course | undefined;
  for (let from = 0, i = 0; i <= made.length; i++) {
    if (i < made.length && !isTight[i]) continue;
    const own = made.slice(from, i);
    from = i + 1;
    if (own.length < 2) continue;
    const course = { points: own, length: (own.length - 1) * STEP, drops: own[0].y - own.at(-1)!.y };
    if (course.length >= RIDE.least && course.drops >= RIDE.drops && (!best || course.drops + course.length * 0.02 > best.drops + best.length * 0.02)) best = course;
  }
  if (!best || best.length <= RIDE.most) return best;
  // Too long a one begins further on.
  const shorter = best.points.slice(best.points.length - Math.floor(RIDE.most / STEP));
  return { points: shorter, length: (shorter.length - 1) * STEP, drops: shorter[0].y - shorter.at(-1)!.y };
}

/** A place on the course, `s` along it and `u` to the right of its line. */
export function at({ points }: Course, s: number, u = 0): { x: number; y: number; z: number; dx: number; dz: number; bend: number; drop: number; left: number; right: number } {
  const f = Math.min(points.length - 1.001, Math.max(0, s / STEP));
  const [a, b, k] = [points[Math.floor(f)], points[Math.floor(f) + 1], f % 1];
  const mix = (p: number, q: number) => p + (q - p) * k;
  const [dx, dz] = [mix(a.dx, b.dx), mix(a.dz, b.dz)];
  const long = Math.hypot(dx, dz) || 1;
  return { x: mix(a.x, b.x) - (dz / long) * u, y: mix(a.y, b.y), z: mix(a.z, b.z) + (dx / long) * u, dx: dx / long, dz: dz / long, bend: mix(a.bend, b.bend), drop: mix(a.drop, b.drop), left: mix(a.left, b.left), right: mix(a.right, b.right) };
}

/**
 * Which way to look from all along a course, as a turn about the upright for each of its points: the way it goes on the
 * whole. Round a spiral stair, where that is no way at all, it comes round slowly from the way in to the way out, so that
 * she goes round in the picture and not the picture round her.
 */
export function looksAlong({ points }: Course): number[] {
  const [behind, ahead] = [Math.round(metres(4) / STEP), Math.round(metres(6) / STEP)];
  const ways = points.map((_, i) => {
    let [x, z, count] = [0, 0, 0];
    for (let k = Math.max(0, i - behind); k <= Math.min(points.length - 1, i + ahead); k++) [x, z, count] = [x + points[k].dx, z + points[k].dz, count + 1];
    return Math.hypot(x, z) / count > 0.55 ? Math.atan2(-x, -z) : undefined;
  });
  const known = ways.findIndex((way) => way !== undefined);
  if (known < 0) return ways.map(() => Math.atan2(-points[0].dx, -points[0].dz));
  const looks: number[] = ways.map((way) => way ?? 0);
  for (let i = 0; i < known; i++) looks[i] = ways[known]!;
  const turned = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  for (let i = known + 1; i < ways.length; i++) {
    if (ways[i] !== undefined) { looks[i] = looks[i - 1] + turned(looks[i - 1], ways[i]!); continue; }
    let on = i;
    while (on < ways.length && ways[on] === undefined) on++;
    const from = looks[i - 1];
    const by = on < ways.length ? turned(from, ways[on]!) : 0;
    for (let k = i; k < on; k++) looks[k] = from + by * (k - i + 1) / (on - i + 1);
    i = on - 1;
  }
  // Evened out, over a couple of metres.
  const by = Math.round(metres(2) / STEP);
  return looks.map((_, i) => { let [sum, count] = [0, 0]; for (let k = Math.max(0, i - by); k <= Math.min(looks.length - 1, i + by); k++) [sum, count] = [sum + looks[k], count + 1]; return sum / count; });
}

/** How much of a spiral stair each point of a course is on, from 0 to 1, evened out over a few steps before and after. */
export function windingAlong({ points }: Course): number[] {
  const by = Math.round(metres(1.6) / STEP);
  const tight = points.map(({ bend, drop }) => (Math.abs(bend) > SPIRAL && drop > 0.15 ? 1 : 0));
  return tight.map((_, i) => { let [sum, count] = [0, 0]; for (let k = Math.max(0, i - by); k <= Math.min(tight.length - 1, i + by); k++) [sum, count] = [sum + tight[k], count + 1]; const k = Math.min(1, sum / count * 1.4); return k * k * (3 - 2 * k); });
}
