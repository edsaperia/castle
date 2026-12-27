// Where the bonk can be: a level stretch of a guard's way, long enough to come up behind him on. Whether it can be done
// there is asked of somebody patient (patience.ts), in the castle's own stone and furniture; if not, it isn't offered.
import type { Storeys } from '../../castle/storeys';
import { buildNavGraph, clearJoins, findPath, type NavGraph } from '../../guards/navigation';
import type { Level } from '../../player/level';
import { FOLLOW, freeShare } from '../../player/followCamera';
import { EYE_HEIGHT } from '../../player/measures';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { isClearIn } from '../evade/sight';
import { startBonk } from './bonk';
import { along, leadOff, lengthOf, type Lead, type Spot } from './lead';
import { BONK, LEADING } from './measures';
import { playPatiently } from './patience';

/** No more of a way is used than this. */
const LONGEST = metres(32);
/** He is in view for this share at least of so much of the way, looked at so many times; and the next stretch looked at begins so much further on. */
const IN_VIEW = 0.8;
const SEEN_FOR = metres(7);
const VIEWS = 8;
const SLIDES = metres(2);
/** This much of the camera's own distance has to be free behind whoever begins. */
const ROOM = 0.7;
/** Pairs of places tried for one by itself. */
const TRIES = 60;

/** How long a stretch has to be: the distance they begin behind him, and room for two looks back at least. */
export const leastLength = (round: Round): number => BONK.startsBehind + BONK.least * 0.65 * LEADING[round].pace;

/** The level stretches of a way on the guards' graph that are long enough, the first first. */
export function stretchesOf(graph: NavGraph, path: readonly number[], round: Round): Spot[][] {
  const stretches: Spot[][] = [[]];
  for (const id of path) {
    const y = graph.height[id];
    const last = stretches.at(-1)!;
    if (Number.isNaN(y) || (last.length && Math.abs(last[0].y - y) > 0.01)) {
      if (last.length) stretches.push([]);
      if (Number.isNaN(y)) continue;
    }
    stretches.at(-1)!.push({ x: graph.x[id], y, z: -graph.y[id] });
  }
  return stretches.filter((way) => way.length > 1 && lengthOf(way) >= leastLength(round));
}

/** A part of a way, from so far along it to so far, or to its end. */
export function part(way: readonly Spot[], from: number, to: number): Spot[] {
  const own: Spot[] = [along(way, from)];
  let gone = 0;
  for (let i = 1; i < way.length; i++) {
    gone += lengthOf([way[i - 1], way[i]]);
    if (gone >= to) break;
    if (gone > from + 0.01) own.push(way[i]);
  }
  const end = along(way, Math.min(to, lengthOf(way)));
  if (lengthOf([own.at(-1)!, end]) > 0.01) own.push(end);
  return own.map(({ x, y, z }) => ({ x, y, z }));
}

/** Whether whoever follows sees him: for all but so much of the first part of the way, at the distance they begin at. */
function isInView(way: readonly Spot[], level: Level): boolean {
  const isClear = isClearIn(level);
  const eye = (at: Spot) => ({ x: at.x, y: at.y + metres(1.4), z: at.z });
  const moments = Array.from({ length: VIEWS }, (_, k) => (k / (VIEWS - 1)) * SEEN_FOR);
  const seen = moments.map((gone) => isClear(eye(along(way, gone)), eye(along(way, gone + BONK.startsBehind))));
  return seen[0] && seen.filter(Boolean).length >= VIEWS * IN_VIEW;
}

/** Whether there is room for the camera behind whoever begins there, as they face him: with a wall at their back they would see little but the floor. */
function hasRoom(way: readonly Spot[], level: Level): boolean {
  const [at, him] = [along(way, 0), along(way, BONK.startsBehind)];
  const far = Math.hypot(him.x - at.x, him.z - at.z) || 1;
  const [dx, dz] = [(at.x - him.x) / far, (at.z - him.z) / far];
  return freeShare(level, [at.x, at.y + EYE_HEIGHT, at.z], [dx * FOLLOW.behind, FOLLOW.above, dz * FOLLOW.behind]) >= ROOM;
}

/** The first stretch of a way on which it can be done, if any. It stops after each it looks at, which costs some milliseconds, for a page that has pictures to draw. */
export function* seekLead(graph: NavGraph, path: readonly number[], level: Level, round: Round, seed: number): Generator<void, Lead | undefined> {
  for (const whole of stretchesOf(graph, path, round)) for (let from = 0; from + leastLength(round) <= lengthOf(whole); from += SLIDES) {
    const way = part(whole, from, from + LONGEST);
    if (!isInView(way, level) || !hasRoom(way, level)) continue;
    // On the floor as it is there, which a rug or a threshold may raise.
    const lead = leadOff(way.map((at) => ({ ...at, y: level.surfaceBelow(at.x, at.z, at.y + metres(0.35), at.y - metres(0.35)) ?? at.y })), round, seed);
    const { isFreed, happenings } = playPatiently(startBonk(lead, level));
    yield;
    if (isFreed && happenings.every(({ kind }) => kind !== 'unsure')) return lead;
  }
  return undefined;
}

/** The same all at once. */
export function leadAlong(...asked: Parameters<typeof seekLead>): Lead | undefined {
  const seeking = seekLead(...asked);
  for (;;) {
    const { done, value } = seeking.next();
    if (done) return value;
  }
}

const graphs = new WeakMap<object, NavGraph>();
/** The guards' graph of a castle, cleared of furniture, made once. */
function graphOf(storeys: Storeys, level: Level): NavGraph {
  let graph = graphs.get(storeys);
  if (!graph) {
    graphs.set(storeys, graph = buildNavGraph(storeys));
    while (!clearJoins(graph, level)(1000));
  }
  return graph;
}

/** One by itself, with no heist to say where he goes: between two places of the castle, far apart. The same castle, round and seed always give the same. */
export function leadIn(storeys: Storeys, level: Level, round: Round, seed: number): Lead | undefined {
  const graph = graphOf(storeys, level);
  const rng = createRng((seed * 2741 + round * 7919) ^ 0x51c3);
  const cells = graph.kind.flatMap((kind, id) => (kind === 'cell' && graph.next[id].length ? [id] : []));
  if (!cells.length) return undefined;
  const any = () => cells[Math.floor(rng() * cells.length)];
  for (let i = 0; i < TRIES; i++) {
    const path = findPath(graph, any(), any());
    const lead = path && leadAlong(graph, path, level, round, seed);
    if (lead) return lead;
  }
  return undefined;
}
