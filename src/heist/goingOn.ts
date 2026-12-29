// Going on with a beat from somewhere else than its way begins: whoever plays the first beat after an offer begins where
// the offer was taken, and whoever has lost the way is put back on it. Where a minigame is still to come on the way, it is
// led to by the doorway that the game begins at, for a scene past the guards begins nowhere else. Plain data.
import { pathLength, type NavGraph } from '../guards/navigation';
import { metres } from '../scale';
import { HEIST } from './measures';
import type { Beat, Plan, PlanRoute } from './plan';
import { comeTo, routeTo } from './route';

/** Nobody is sent so much further than straight on for the sake of a minigame: 30 m. */
const FURTHER = metres(30);
/** Whoever is next stands so far from the one before, if there is a place on their way for it: 0.9 m. */
const ASIDE = metres(0.9);

/** Where along a beat's way its minigame begins, as a place in its path. */
function gameAt(graph: NavGraph, { game, route: { path } }: Pick<Beat, 'game' | 'route'>): number | undefined {
  if (!game) return undefined;
  const { watch, room } = game;
  if (!watch) { const at = path.findIndex((id) => graph.room[id] === room); return at < 0 ? undefined : at; }
  // Up to its room, and no further: past it the way may come near the start again.
  const last = path.findIndex((id) => graph.room[id] === room);
  const far = (id: number) => Math.hypot(graph.x[id] - watch.start.x, graph.y[id] + watch.start.z);
  return path.slice(0, last + 1).reduce<number | undefined>((best, id, i) => (best === undefined || far(id) < far(path[best]) ? i : best), undefined);
}

/** The way from a place to where a beat's own way ends, past where its minigame begins if that is still to come. */
export function onwardFrom(graph: NavGraph, beat: Pick<Beat, 'game' | 'route'>, from: number, isGameToCome: boolean, via?: number): PlanRoute | undefined {
  const { path } = beat.route;
  // To a key first, which is to be brought to its end: however much further that is.
  const toIt = via === undefined ? undefined : routeTo(graph, from, [path[via]]);
  if (toIt) return comeTo(graph, toIt.path, beat.route, via!);
  const straight = routeTo(graph, from, [path.at(-1)!]);
  const at = isGameToCome ? gameAt(graph, beat) : undefined;
  if (at === undefined) return straight;
  // Not through its room on the way there: that would be coming in by another door.
  const own = new Set(graph.room.flatMap((room, id) => (room === beat.game!.room && id !== path[at] ? [id] : [])));
  const first = routeTo(graph, from, [path[at]], beat.game!.watch && !own.has(from) ? own : undefined, true);
  if (!first) return straight;
  const whole = comeTo(graph, first.path, beat.route, at);
  return straight && whole.length > straight.length + FURTHER ? straight : whole;
}

/** The way from a place by where Bat goes down on his wings (glides.ts), if that is still before him and no minigame comes first. */
function byGlide(graph: NavGraph, beat: Pick<Beat, 'game' | 'route' | 'glide'>, from: number): PlanRoute | undefined {
  const { route, glide } = beat;
  const at = glide && route.stretches?.find(({ passage }) => passage === glide.id)?.from;
  if (at === undefined || (gameAt(graph, beat) ?? Infinity) <= at) return undefined;
  const first = routeTo(graph, from, [route.path[at]]);
  return first && comeTo(graph, first.path, route, at);
}

/** A beat begun from somewhere else, its target longer or shorter by the walk; `times` is how the plan's times are paced. */
export function begunFrom(graph: NavGraph, beat: Beat, from: number, times = 1): Beat {
  if (beat.route.path[0] === from) return beat;
  const route = byGlide(graph, beat, from) ?? onwardFrom(graph, beat, from, true);
  if (!route) return beat;
  const steps = beat.route.length - pathLength(graph, beat.route.path);
  const length = route.length + steps;
  return { ...beat, route: { ...route, length }, target: beat.target + ((length - beat.route.length) / HEIST.pace) * times };
}

/** What has been walked already is walked again for so much of it, 8 m, to find one's feet; and less than this is not worth sparing, 14 m. */
const LEAD_IN = metres(8);
const WORTH_IT = metres(14);
/** How many places of the way short of its room a minigame that is being tried begins. */
const SHORT_OF = 2;
/** Nobody is put down so near to where they are going, 12 m, though all of it has been walked. */
const LEAST = metres(12);

/**
 * Where a scene may begin, along a way whose first part the player has walked already as somebody else: shortly before it
 * comes to anywhere new. Undefined where that would spare them little. Never on a stair, or in a doorway.
 */
export function beginsWhereNew(graph: NavGraph, path: readonly number[], walked: ReadonlySet<number>): number | undefined {
  const isNew = path.findIndex((id) => !walked.has(id));
  const known = isNew < 0 ? path.length - 1 : isNew - 1;
  const left = (from: number) => pathLength(graph, path.slice(from));
  let at = known;
  while (at > 0 && (pathLength(graph, path.slice(at, known + 1)) < LEAD_IN || left(at) < LEAST || graph.kind[path[at]] !== 'cell' || !graph.room[path[at]] || Number.isNaN(graph.height[path[at]]))) at--;
  return at > 0 && pathLength(graph, path.slice(0, at + 1)) >= WORTH_IT ? path[at] : undefined;
}

/** Where a heist opened at a minigame begins: two places short of its room, which `into` is the first of, or where the way begins. Never on a stair, whose height the graph does not know. */
export function shortOf(graph: Pick<NavGraph, 'height'>, path: readonly number[], into: number): number {
  let at = Math.max(0, into - SHORT_OF);
  while (at > 0 && Number.isNaN(graph.height[path[at]])) at--;
  return at;
}

/** Whether beat `i` is the first of a round after the first, by somebody who does not come in by a way of their own. */
export function isGathered({ beats }: Pick<Plan, 'beats'>, i: number): boolean {
  const [before, beat] = [beats[i - 1], beats[i]];
  return before !== undefined && beat !== undefined && beat.kind !== 'out' && !beat.comesIn && (beat.round ?? 1) > (before.round ?? 1);
}

/** Where whoever is next stands, beside the one before them: the first place of their way that is clear of that one, in the same room. */
export function standsBeside(graph: NavGraph, { path }: PlanRoute, other: { x: number; z: number }): number {
  const room = graph.room[path[0]];
  const own = path.slice(0, 4).filter((id, i) => i === 0 || graph.room[id] === room);
  return own.find((id) => Math.hypot(graph.x[id] - other.x, graph.y[id] + other.z) >= ASIDE) ?? path[0];
}
