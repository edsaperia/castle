// The hoops along a way down, and the lights that look across it in the later rounds. Each hoop is where the next can be
// seen from the last, and clear of the castle's stone. Plain data, in grid units.
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { SPACING, type Course, type Place } from './course';
import { FURTHEST_OFF, KEEPS_OFF, MEASURES } from './measures';

export interface Hoop {
  /** How far along the way, and how far to the right of it and over it. */
  readonly s: number;
  readonly right: number;
  readonly up: number;
  readonly radius: number;
  /** It goes so far to each side, there and back in `takes` seconds, from `phase`. */
  readonly moves: number;
  readonly takes: number;
  readonly phase: number;
}

/** A lantern's light that goes to and fro across the way. */
export interface Beam { readonly s: number; readonly from: Place; readonly moves: number; readonly takes: number; readonly phase: number }

export interface Glide {
  readonly course: Course;
  readonly hoops: readonly Hoop[];
  readonly beams: readonly Beam[];
  /** How far from the way one may be, at each of its places. */
  readonly tube: readonly number[];
}

/** A place on the way: where, which way it goes there, level and up, and to its right. */
export interface OnWay extends Place { readonly yaw: number; readonly slope: number }

/** The way at a length along it. `yaw` is as the player's: 0 looks along -z. */
export function wayAt({ points, length }: Course, s: number): OnWay {
  const at = Math.min(length - 1e-6, Math.max(0, s)) / SPACING;
  const i = Math.floor(at);
  const k = at - i;
  const between = (j: number) => {
    // The direction at a place, from those on both sides of it.
    const [a, b] = [points[Math.max(0, j - 2)], points[Math.min(points.length - 1, j + 2)]];
    return [b.x - a.x, b.y - a.y, b.z - a.z];
  };
  const [d, e] = [between(i), between(i + 1)];
  const way = d.map((v, axis) => v + (e[axis] - v) * k);
  const [a, b] = [points[i], points[i + 1]];
  return {
    x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k,
    yaw: Math.atan2(-way[0], -way[2]), slope: Math.atan2(way[1], Math.hypot(way[0], way[2])),
  };
}

/** A place so far to the right of the way and over it. */
export function beside(course: Course, s: number, right: number, up: number): OnWay {
  const at = wayAt(course, s);
  const [sin, cos, tilt, stand] = [Math.sin(at.yaw), Math.cos(at.yaw), Math.sin(at.slope), Math.cos(at.slope)];
  // Over it is square to it, so leaning back where it goes up.
  return { ...at, x: at.x + cos * right + sin * tilt * up, y: at.y + stand * up, z: at.z - sin * right + cos * tilt * up };
}

/** Where a hoop is to the side of the way at a time. */
export const asideAt = ({ right, moves, takes, phase }: Pick<Hoop, 'right' | 'moves' | 'takes' | 'phase'>, time: number): number => right + moves * Math.sin(2 * Math.PI * (time / takes + phase));

/** Its first hoop is this long after it begins, in seconds, and its last so far before the window. */
const FIRST = 2.8;
const LAST = metres(17);
/** A hoop keeps so far off stone, and is never smaller than this. */
const OFF_STONE = metres(0.3);
const SMALLEST = metres(1.2);

const sees = (level: Level, a: Place, b: Place) => {
  const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const far = Math.hypot(dx, dy, dz);
  return far < 0.1 || !level.cast?.(a.x, a.y, a.z, dx / far, dy / far, dz / far, far);
};

export function layGlide(course: Course, level: Level): Glide {
  const { air, length, round, seed } = course;
  const own = MEASURES[round];
  const rng = createRng(seed * 31 + round * 7 + 3);
  // The room narrows before a narrow place and widens after it no faster than one can fly.
  const tube = air.map((free) => Math.max(0.1, Math.min(FURTHEST_OFF, free - KEEPS_OFF)));
  // At its end is the window, and nowhere else.
  tube[tube.length - 1] = 0.1;
  for (let i = 1; i < tube.length; i++) tube[i] = Math.min(tube[i], tube[i - 1] + 0.35 * SPACING);
  for (let i = tube.length - 2; i >= 0; i--) tube[i] = Math.min(tube[i], tube[i + 1] + 0.35 * SPACING);
  const airAt = (s: number) => {
    const i = Math.round(s / SPACING);
    return Math.min(...[-1, 0, 1].map((k) => air[Math.max(0, Math.min(air.length - 1, i + k))]));
  };

  const hoops: Hoop[] = [];
  const add = (s: number) => {
    const free = airAt(s) - OFF_STONE;
    const radius = Math.max(SMALLEST, Math.min(own.hoop, free));
    // Some of what is left is how far it is to the side, and some how far it moves.
    const spare = Math.max(0, free - radius);
    const isMoving = rng() < own.moving;
    const moves = isMoving ? Math.min(own.moves, spare) : 0;
    const angle = rng() * 2 * Math.PI;
    // Within the bat's own room too, or nobody could get to it.
    const aside = Math.min(own.aside, spare - moves, tube[Math.round(s / SPACING)]) * Math.sqrt(0.25 + 0.75 * rng());
    hoops.push({ s, right: Math.cos(angle) * aside, up: Math.sin(angle) * aside * 0.8, radius, moves, takes: own.takes, phase: rng() });
  };
  let last = 0;
  for (let s = own.cruise * FIRST; s < length - LAST; s = last + own.apart * (0.92 + 0.16 * rng())) {
    // Where the last one cannot be seen from, it comes sooner.
    let next = s;
    while (next > last + own.apart * 0.45 && !sees(level, wayAt(course, last), wayAt(course, next))) next -= 1;
    // And where there is most room, near there.
    const [best] = [0, -1, 1, 2].map((by) => next + by).filter((one) => one < length - LAST).sort((a, b) => Math.min(own.hoop + 0.3, airAt(b)) - Math.min(own.hoop + 0.3, airAt(a)));
    add(best);
    last = best;
  }

  const beams: Beam[] = [];
  if (own.lantern) {
    // Between two hoops, from the nearest of the castle's stone towards its middle.
    for (let i = 2; i + 1 < hoops.length; i += 3) {
      const s = (hoops[i].s + hoops[i + 1].s) / 2;
      const at = wayAt(course, s);
      const [dx, dy, dz] = [-at.x, course.window.y - at.y, -at.z];
      const far = Math.hypot(dx, dy, dz) || 1;
      const hit = level.cast?.(at.x, at.y, at.z, dx / far, dy / far, dz / far, far);
      if (!hit || hit.distance < metres(5)) continue;
      const back = hit.distance - 0.1;
      beams.push({ s, from: { x: at.x + (dx / far) * back, y: at.y + (dy / far) * back, z: at.z + (dz / far) * back }, moves: Math.min(metres(4), tube[Math.round(s / SPACING)]), takes: own.lantern, phase: rng() });
    }
  }
  return { course, hoops, beams, tube };
}
