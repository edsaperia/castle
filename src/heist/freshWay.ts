// Another way than the shortest, for a scene that would go back through rooms that somebody has walked already (#414: two
// strangers in Belfry Crag found the last scenes dull, for they had seen those rooms as somebody else): a gallery over the
// same hall, the court in place of its corridor, the wall-walk. Only where the castle has one about as good. Plain data.
import { stepLength, type NavGraph } from '../guards/navigation';
import { metres } from '../scale';
import type { Beat, PlanRoute } from './plan';
import { routeTo } from './route';

export const FRESH = {
  /** A step in a room that has been walked counts for so many. */
  old: 3,
  /** It may be so much longer than the shortest: a share of that, and so much besides, 12 m. */
  longer: 0.25, besides: metres(12),
  /** And has to spare so much of the old at the least, 10 m, and so much for each metre that it is longer. */
  spares: metres(10), each: 1,
} as const;

/** The rooms that some ways have gone through, but for some that are as good as new. */
export const roomsWalked = (graph: Pick<NavGraph, 'room'>, walked: Iterable<number>, asNew: ReadonlySet<string> = new Set()): Set<string> => new Set([...walked].map((id) => graph.room[id]).filter((room) => room && !asNew.has(room)));

/** How much of a way is through some rooms. A doorway or a step is of the room before it. */
export function oldOf(graph: NavGraph, path: readonly number[], rooms: ReadonlySet<string>): number {
  let [old, room] = [0, ''];
  for (let i = 1; i < path.length; i++) {
    room = graph.room[path[i - 1]] || room;
    if (rooms.has(room)) old += stepLength(graph, path[i - 1], path[i]);
  }
  return old;
}

/** The way from a place to the nearest of some others that goes round by rooms nobody has walked, if there is one about as good as `shortest`; or else that. */
export function freshWay(graph: NavGraph, from: number, to: readonly number[], avoid: ReadonlySet<number> | undefined, rooms: ReadonlySet<string>, shortest: PlanRoute | undefined, isStrict = false): PlanRoute | undefined {
  if (!shortest || !rooms.size) return shortest;
  const was = oldOf(graph, shortest.path, rooms);
  if (was < FRESH.spares) return shortest;
  // A doorway between two places counts as the place that it leads to.
  const round = routeTo(graph, from, to, avoid, isStrict, (id) => (rooms.has(graph.room[id]) || (!graph.room[id] && graph.next[id].every((next) => !graph.room[next] || rooms.has(graph.room[next]))) ? FRESH.old : 1));
  if (!round || round.length > shortest.length * (1 + FRESH.longer) + FRESH.besides) return shortest;
  return was - oldOf(graph, round.path, rooms) >= FRESH.spares + FRESH.each * Math.max(0, round.length - shortest.length) ? round : shortest;
}

/** The rooms that a scene would go back through, put in the plan as beat `at`: all that have been walked before it, from the second round on. */
export const oldBefore = (graph: Pick<NavGraph, 'room'>, beats: readonly Beat[], at: number): Set<string> => ((beats[at]?.round ?? 1) > 1 ? roomsWalked(graph, beats.slice(0, at).flatMap(({ route }) => route.path)) : new Set());
