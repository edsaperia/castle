// The way down that a castle has for the bat: from the open sky, round its towers and in at a high window. It is looked for
// backwards, from the window out, a step at a time, following the best few dozen ways at once; the castle's own stone says
// where there is air. A way likes to pass close by stone. Places are the drawing's: y up, in grid units.
import type { CastleWindow, DressedCastle } from '../../castle/dressCastle';
import { fits } from '../../play/body';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { COURSE, MEASURES } from './measures';

export interface Place { readonly x: number; readonly y: number; readonly z: number }

/** A window to fly in at, left open: the middle of the opening, the level way out of it, and where one stands inside. */
export interface OpenWindow extends Place {
  readonly room: string;
  readonly cell: string;
  readonly out: readonly [x: number, z: number];
  readonly width: number;
  readonly foot: number;
  readonly top: number;
  readonly inside: Place & { readonly yaw: number };
}

/** The way it is meant to go, by its length: where it is, and how much air there is round it, in all ways. */
export interface Course {
  readonly window: OpenWindow;
  readonly round: Round;
  readonly seed: number;
  readonly length: number;
  /** Places on it, `SPACING` apart, from the sky to the window. */
  readonly points: readonly Place[];
  readonly air: readonly number[];
}
/** How far apart the places that a way is kept by are. */
export const SPACING = 0.5;

/** The narrowest window that the bat gets through. */
const WIDE_ENOUGH = 0.8;
/** The lowest floor with a window for it, and how far a line from it must go in the open, so much up from level. */
const LOWEST_FLOOR = 3;
const VIEW = { far: metres(11), up: 0.3 } as const;

/** A window as a place to fly in at, if one can stand inside it and there is open air before it. */
export function openingAt({ storeys }: Pick<DressedCastle, 'storeys'>, level: Level, { room, cell, side, floor, storeys: tall, width, foot, top }: CastleWindow): OpenWindow | undefined {
  if (width < WIDE_ENOUGH || tall > 1) return undefined;
  const { centre, sides } = storeys.cells.get(cell)!;
  const { from, to } = sides[side];
  const [mx, my] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  const far = Math.hypot(mx - centre[0], my - centre[1]);
  // The way out is square to the wall.
  let [nx, ny] = [(to[1] - from[1]) / lengthOf(from, to), (from[0] - to[0]) / lengthOf(from, to)];
  if (nx * (mx - centre[0]) + ny * (my - centre[1]) < 0) [nx, ny] = [-nx, -ny];
  const at = { x: mx, y: (foot + top) / 2, z: -my };
  const base = (floor - 1) * 2;
  const stand = (share: number) => ({ x: mx + (centre[0] - mx) * share, z: -(my + (centre[1] - my) * share) });
  const inside = [1, 0.75, 1.2].map((share) => {
    const { x, z } = stand(share * Math.min(1, 1.3 / Math.max(far, 0.1)));
    const y = level.surfaceBelow(x, z, base + 0.4, base - 0.2);
    return y === undefined ? undefined : { x, y, z };
  }).find((place) => place && fits(level, place));
  if (!inside) return undefined;
  const long = Math.hypot(1, VIEW.up);
  const seen = level.cast?.(at.x + nx * 0.6, at.y, at.z - ny * 0.6, nx / long, VIEW.up / long, -ny / long, VIEW.far);
  if (seen) return undefined;
  return { ...at, room, cell, out: [nx, -ny], width, foot, top, inside: { ...inside, yaw: Math.atan2(nx, -ny) } };
}
const lengthOf = (from: readonly number[], to: readonly number[]) => Math.hypot(to[0] - from[0], to[1] - from[1]);

/** The castle's windows that a bat can come in at, the highest first and those alike by the seed. */
export function* openingsOf(dressed: Pick<DressedCastle, 'storeys' | 'windows'>, level: Level, seed: number): Generator<OpenWindow> {
  const rng = createRng(seed ^ 0x6a7);
  const all = dressed.windows.filter(({ floor }) => floor >= LOWEST_FLOOR).map((window) => ({ window, order: rng() }));
  for (const { window } of all.sort((a, b) => a.order - b.order)) {
    const own = openingAt(dressed, level, window);
    if (own) yield own;
  }
}

/** One way so far, backwards: the last of its places, the level way it is going, how steeply, and the way before. */
interface Way {
  readonly at: Place;
  readonly yaw: number;
  readonly turn: number;
  readonly slope: number;
  readonly score: number;
  readonly before: Way | undefined;
}

/** How big the castle is: how far out it goes, and how high. */
export interface Size { readonly far: number; readonly high: number }
export function sizeOf({ storeys }: Pick<DressedCastle, 'storeys'>): Size {
  const cells = new Set(storeys.plan.rooms.flatMap((room) => room.cells));
  return { far: Math.max(...[...cells].map((id) => Math.hypot(...storeys.cells.get(id)!.centre))) + 1.5, high: storeys.highest * 2 };
}

/** Which way a turn goes, in shares of the tightest. */
const TURNS = [-1, -0.5, 0, 0.5, 1] as const;
/** A turn changes by no more than this from one step to the next, and a slope by one in the list. */
const EASES = 0.5;
/** What a way is liked for. Only their sizes against each other matter. */
const LIKES = { close: 1.1, turning: 0.35, tooFar: 0.5, height: 0.13, away: 1.3, chance: 1.1 } as const;
/** From this share of the way back, it goes out to where the flight begins, over the land. */
const LEAVES = 0.66;
/** Ways are alike that are in the same box, going the same way; only the best of them is followed. */
const BOX = 2.4;

/** Air all round a place, no more than `COURSE.close`; none at all is 0. Asked about once for each small box of the castle. */
function airIn(level: Level, { far, high }: Size): (at: Place) => number {
  const known = new Map<number, number>();
  const { close, air, overGround } = COURSE;
  return ({ x, y, z }) => {
    if (y > high + 14 || Math.hypot(x, z) > far + close + 2) return close;
    const key = (Math.round(x * 2) + 512) * 1048576 + (Math.round(y * 2) + 512) * 1024 + Math.round(z * 2) + 512;
    let own = known.get(key);
    if (own !== undefined) return own;
    const near = level.nearest(x, z, y - air, y + air, close);
    own = near ? near.distance : close;
    if (level.surfaceBelow(x, z, y, y - overGround) !== undefined) own = 0;
    known.set(key, own);
    return own;
  };
}

const TIGHT = metres(4);
const isFree = (level: Level, { x, y, z }: Place, air: number) => !level.nearest(x, z, y - air, y + air, air);
const midway = (a: Place, b: Place): Place => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });

/** The best way to a window, or nothing where there is none. It stops every few milliseconds, for a page that has pictures to draw. */
export function* findCourse(level: Level, size: Size, window: OpenWindow, round: Round, seed: number): Generator<void, Course | undefined> {
  const { step, air, close, turns, slopes, straight, followed, overLand } = COURSE;
  const rng = createRng(seed * 977 + round);
  const airAt = airIn(level, size);
  const steps = Math.round(MEASURES[round].length / step);
  const outward = Math.atan2(window.out[1], window.out[0]);
  // Where it starts, well over the castle's roofs.
  const top = Math.max(size.high + 5, window.y + MEASURES[round].length * 0.2);
  let ways: Way[] = [1, 2, 3, 4, 5].map((slope) => ({ at: window, yaw: outward, turn: 0, slope, score: 0, before: undefined }));
  for (let i = 1; i <= steps; i++) {
    const best = new Map<string, Way>();
    const share = i / steps;
    for (const way of ways) {
      for (const turn of i <= straight ? [0] : TURNS) {
        if (Math.abs(turn - way.turn) > EASES + 1e-6) continue;
        const yaw = way.yaw + (turn * step) / turns;
        for (const slope of i <= straight ? [way.slope] : [way.slope - 1, way.slope, way.slope + 1]) {
          const down = slopes[slope];
          if (down === undefined) continue;
          const level_ = step / Math.hypot(1, down);
          const middle = way.yaw + (turn * step) / turns / 2;
          const at = { x: way.at.x + Math.cos(middle) * level_, y: way.at.y + level_ * down, z: way.at.z + Math.sin(middle) * level_ };
          const free = i === 1 ? close : airAt(at);
          // The boxes are coarse: where there is little room, it is tried just there, and half way there too.
          if (free < air * 0.5 || (free < TIGHT && i > 1 && !(isFree(level, at, air) && isFree(level, midway(way.at, at), air * 0.9)))) continue;
          const out = Math.hypot(at.x, at.z);
          if (out > size.far + 1 && level.surfaceBelow(at.x, at.z, at.y, at.y - overLand) !== undefined) continue;
          let score = way.score + rng() * LIKES.chance + LIKES.turning * Math.abs(turn);
          score += LIKES.close * ((close - free) / (close - air));
          score -= LIKES.height * Math.abs(at.y - (window.y + (top - window.y) * share));
          if (share < LEAVES) score -= LIKES.tooFar * Math.max(0, out - size.far - 5);
          else score += (LIKES.away * (at.x * Math.cos(yaw) + at.z * Math.sin(yaw))) / Math.max(out, 1);
          const key = `${Math.round(at.x / BOX)} ${Math.round(at.y / BOX)} ${Math.round(at.z / BOX)} ${Math.round((yaw * 4) / Math.PI)}`;
          if ((best.get(key)?.score ?? -Infinity) < score) best.set(key, { at, yaw, turn, slope, score, before: way });
        }
      }
    }
    ways = [...best.values()].sort((a, b) => b.score - a.score).slice(0, followed);
    if (ways.length === 0) return undefined;
    yield;
  }
  for (const way of ways.slice(0, 6)) {
    const course = courseOf(level, window, round, seed, way);
    yield;
    if (course) return course;
  }
  return undefined;
}

/** A way as a smooth line, with the air round every place on it tried again; nothing if it is too near stone anywhere. */
function courseOf(level: Level, window: OpenWindow, round: Round, seed: number, last: Way): Course | undefined {
  const knots: Place[] = [];
  for (let way: Way | undefined = last; way; way = way.before) knots.push(way.at);
  const points: Place[] = [];
  let over = 0;
  for (let i = 0; i + 1 < knots.length; i++) {
    const [a, b, c, d] = [knots[Math.max(0, i - 1)], knots[i], knots[i + 1], knots[Math.min(knots.length - 1, i + 2)]];
    const FINE = 16;
    let before = b;
    for (let k = 1; k <= FINE; k++) {
      const t = k / FINE;
      const mix = (p: number, q: number, r: number, s: number) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
      const at = { x: mix(a.x, b.x, c.x, d.x), y: mix(a.y, b.y, c.y, d.y), z: mix(a.z, b.z, c.z, d.z) };
      over += Math.hypot(at.x - before.x, at.y - before.y, at.z - before.z);
      before = at;
      if (over >= SPACING) {
        points.push(at);
        over -= SPACING;
      }
    }
  }
  points.push({ x: window.x, y: window.y, z: window.z });
  const air: number[] = [];
  const TRIED = [COURSE.close, 2.6, 2.1, 1.7, 1.35, 1.1, 0.8];
  for (const [i, { x, y, z }] of points.entries()) {
    const own = TRIED.find((r) => !level.nearest(x, z, y - r, y + r, r));
    // Before the window, its own wall is as near as it will be.
    const isComingIn = (points.length - 1 - i) * SPACING < metres(3.4);
    if (own === undefined && !isComingIn) return undefined;
    air.push(own ?? 0.3);
  }
  return { window, round, seed, points, air, length: (points.length - 1) * SPACING };
}
