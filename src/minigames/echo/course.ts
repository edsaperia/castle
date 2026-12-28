// The way of the echo: a level stretch of a way through the castle, with things across it that hang from the ceiling, to be
// gone under, or stand on the floor, to be gone over; so many to a cry. Plain data.
import type { NavGraph } from '../../guards/navigation';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import type { Round } from '../frame';
import type { Spot } from '../minigame';
import { along, findOnWays, levelWay, lowestAt, spotOn, startYaw, type LevelWay } from '../way';
import { AIR, MEASURES, THINGS } from './measures';

/** Across the way, so far along it. `verse` is the cry that shows it. */
export interface Across { readonly s: number; readonly hangs: boolean; readonly verse: number; readonly ceiling: number }
export interface Course extends LevelWay {
  readonly round: Round;
  readonly seed: number;
  readonly things: readonly Across[];
  readonly start: Spot;
  readonly ends: Spot;
}

/** How many there are of the kind that there are fewer of. */
const fewerOf = (things: readonly Across[]) => { const hung = things.filter(({ hangs }) => hangs).length; return Math.min(hung, things.length - hung); };

export function* layAcross(level: Level, graph: NavGraph, path: readonly number[], round: Round, seed: number): Generator<void, Course | undefined> {
  const { verse, things: [least, most] } = MEASURES[round];
  const shortest = THINGS.first + (least - 1) * THINGS.apart[0] + THINGS.last;
  const way = yield* levelWay(level, graph, path, { shortest, ...AIR });
  if (!way) return undefined;
  const rng = createRng(seed * 59 + round);
  let best: Across[] = [];
  for (let attempt = 0; attempt < 8; attempt++) {
    yield;
    const things: Across[] = [];
    for (let s: number = THINGS.first; things.length < most && s <= way.length - THINGS.last;) {
      // Under an arch there is no room to go over anything, nor for anything to hang.
      if (lowestAt(way, s) < THINGS.lowest) { s += 0.2; continue; }
      const { ceiling } = along(way, s);
      const alike = things.length > 1 && things.at(-1)!.hangs === things.at(-2)!.hangs;
      const hangs = ceiling <= THINGS.highest && (alike ? !things.at(-1)!.hangs : rng() < 0.5);
      things.push({ s, hangs, verse: Math.floor(things.length / verse), ceiling });
      s += things.length % verse === 0 ? THINGS.between : THINGS.apart[0] + (THINGS.apart[1] - THINGS.apart[0]) * rng();
    }
    // A cry for one thing alone is no feat of memory.
    if (things.length > verse && things.length % verse === 1) things.pop();
    if (fewerOf(things) >= Math.max(1, Math.round(things.length * THINGS.fewer)) && things.length > best.length) best = things;
  }
  if (best.length < least) return undefined;
  const end = Math.min(way.length, best.at(-1)!.s + THINGS.last + 0.6);
  return { ...way, round, seed, things: best, start: { ...spotOn(way, 0), yaw: startYaw(way) }, ends: spotOn(way, end) };
}

export const findCourse = (level: Level, graph: NavGraph, round: Round, seed: number, wanted?: string): Generator<void, Course | undefined> =>
  findOnWays(graph, seed, wanted, (path, own) => layAcross(level, graph, path, round, own));
