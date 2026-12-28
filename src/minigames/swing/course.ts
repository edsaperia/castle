// The way that he swings along: a level stretch of a way through the castle, its corners rounded, with things hung from its
// ceiling. They are laid out so that each can be reached from the one before, with a moment to let go in, by swinging it
// out here. Along the way in metres; places in the drawing's coordinates. Plain data.
import type { NavGraph } from '../../guards/navigation';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import type { Round } from '../frame';
import type { Spot } from '../minigame';
import { along, findOnWays, levelWay, lowestAt, spotOn, startYaw, type LevelWay } from '../way';
import { BODY, MEASURES, SWINGING, WAY } from './measures';

export type ThingKind = 'chandelier' | 'beam' | 'rope' | 'bell rope';
/** Something to swing on: how far along the way, how high over the floor what it hangs from is, how long it is, and how high the ceiling over it. */
export interface Thing { readonly kind: ThingKind; readonly s: number; readonly top: number; readonly long: number; readonly ceiling: number; readonly phase: number }

export interface Course extends LevelWay {
  readonly round: Round;
  readonly seed: number;
  readonly things: readonly Thing[];
  readonly start: Spot;
  readonly ends: Spot;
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

/** Hangs things along a level way, or says that it is too short or too low. It stops every few milliseconds. */
export function* hangOn(level: Level, graph: NavGraph, path: readonly number[], round: Round, seed: number): Generator<void, Course | undefined> {
  const { things: [least, most], moment, reach } = MEASURES[round];
  const shortest = WAY.first + WAY.last + (least - 1) * WAY.apart;
  const way = yield* levelWay(level, graph, path, { shortest, from: WAY.clear, to: 2.2, beside: WAY.beside });
  if (!way) return undefined;
  const { places, length, floor } = way;
  const ceilingAt = (s: number) => lowestAt(way, s);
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
  return { round, seed, floor, places, length, things, start: { ...spotOn(way, 0), yaw: startYaw(way) }, ends: spotOn(way, things.at(-1)!.s) };
}

/** A way for it by itself, from somewhere to somewhere else in the castle, by the seed. */
export const findCourse = (level: Level, graph: NavGraph, round: Round, seed: number, wanted?: string): Generator<void, Course | undefined> =>
  findOnWays(graph, seed, wanted, (path, own) => hangOn(level, graph, path, round, own));
