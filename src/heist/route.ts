// The way from one place to another on the guards' navigation graph (src/guards/navigation.ts), and the rooms it passes.
import { findPathToAny, pathLength, type NavGraph } from '../guards/navigation';
import type { PassageTaken } from '../floorplan/floorPlan';
import type { PlanRoute, Stretch } from './plan';

/** The places of the graph in a room on a floor that can be got to from `from`. */
export const placesIn = (graph: NavGraph, room: string, reachable: ReadonlySet<number>): number[] =>
  graph.room.flatMap((own, id) => (own === room && graph.kind[id] === 'cell' && reachable.has(id) ? [id] : []));

/**
 * The shortest way from a place to the nearest of some others, with the rooms it passes through; undefined if none.
 * Places in `avoid` are kept off it, if there is a way without them; if `isStrict`, always. `weigh` has it go round by better places (freshWay.ts).
 */
export function routeTo(graph: NavGraph, from: number, to: readonly number[], avoid?: ReadonlySet<number>, isStrict = false, weigh?: (id: number) => number): PlanRoute | undefined {
  const around = avoid?.size ? { ...graph, next: graph.next.map((next, id) => (avoid.has(id) ? [] : next.filter((other) => !avoid.has(other)))) } : undefined;
  const path = (around && findPathToAny(around, from, new Set(to), weigh)) ?? (isStrict && around ? undefined : findPathToAny(graph, from, new Set(to), weigh));
  if (!path) return undefined;
  const rooms: string[] = [];
  for (const id of path) if (graph.room[id] && rooms.at(-1) !== graph.room[id]) rooms.push(graph.room[id]);
  return { path, length: pathLength(graph, path), through: rooms.slice(1, -1) };
}

/** Whether the way goes up or down through a room it passes: by the floors of the places before and after it. */
export function wayThrough(graph: NavGraph, { path }: PlanRoute, room: string): 'up' | 'down' | 'level' {
  const first = path.findIndex((id) => graph.room[id] === room);
  let last = first;
  while (last + 1 < path.length && (graph.room[path[last + 1]] === room || !graph.room[path[last + 1]])) last++;
  const height = (id: number | undefined) => (id === undefined ? NaN : Number.isNaN(graph.height[id]) ? (graph.floor[id] - 1) * 2 : graph.height[id]);
  const [before, after] = [height(path[Math.max(0, first - 1)]), height(path[Math.min(path.length - 1, last + 1)])];
  return after > before + 0.5 ? 'up' : after < before - 0.5 ? 'down' : 'level';
}

/** The place of the graph where the castle's front gate is, or -1. */
export const gatePlace = (graph: NavGraph, { cell, floor }: { cell: string; floor: number }): number =>
  graph.cell.findIndex((own, id) => own === cell && graph.floor[id] === floor && graph.kind[id] === 'cell');

/** The graph as it is for one who goes by these passages, each joined to the rooms at its ends. */
export function withPassages(graph: NavGraph, ids: readonly string[]): NavGraph {
  const own = (graph.passages ?? []).filter(({ id }) => ids.includes(id));
  if (!own.length) return graph;
  const next = [...graph.next];
  for (const { places, ends: [from, to] } of own) {
    const all = [from, ...places, to];
    all.forEach((id, i) => { next[id] = [...next[id], ...(i > 0 ? [all[i - 1]] : []), ...(i + 1 < all.length ? [all[i + 1]] : [])]; });
  }
  return { ...graph, next };
}

/** How a way is gone along: its own stretches, or walked from end to end. */
export const stretchesOf = ({ path, stretches }: PlanRoute): readonly Stretch[] => stretches ?? [{ kind: 'walked', from: 0, to: path.length - 1 }];

/** The way from a place by these passages, one after the other, to the nearest of some others: walked between them as `routeTo` walks it. */
export function routeBy(graph: NavGraph, from: number, taken: readonly PassageTaken[], to: readonly number[], avoid?: ReadonlySet<number>, isStrict = false): PlanRoute | undefined {
  const path = [from];
  const stretches: Stretch[] = [];
  const walk = (ends: readonly number[]) => {
    const leg = routeTo(graph, path.at(-1)!, ends, avoid, isStrict);
    if (!leg) return false;
    if (leg.path.length > 1) stretches.push({ kind: 'walked', from: path.length - 1, to: path.length + leg.path.length - 2 });
    path.push(...leg.path.slice(1));
    return true;
  };
  for (const { passage, kind, isBackwards } of taken) {
    const own = graph.passages?.find(({ id }) => id === passage);
    if (!own) return undefined;
    const line = [own.ends[0], ...own.places, own.ends[1]];
    if (isBackwards) line.reverse();
    if (!walk([line[0]])) return undefined;
    stretches.push({ kind, passage, from: path.length - 1, to: path.length + line.length - 2 });
    path.push(...line.slice(1));
  }
  if (!walk(to)) return undefined;
  const rooms = path.reduce<string[]>((all, id) => (graph.room[id] && all.at(-1) !== graph.room[id] ? [...all, graph.room[id]] : all), []);
  return { path, length: pathLength(graph, path), through: rooms.slice(1, -1), stretches };
}

/**
 * A way that is come to from somewhere else: by the places of `first`, whose last is place `at` of its path, and on from
 * there as it was, by the same passages. Any that begins before `at` is behind them.
 */
export function comeTo(graph: NavGraph, first: readonly number[], { path, stretches }: PlanRoute, at = 0): PlanRoute {
  const whole = [...first, ...path.slice(at + 1)];
  const by = first.length - 1 - at;
  const rooms = whole.reduce<string[]>((all, id) => (graph.room[id] && all.at(-1) !== graph.room[id] ? [...all, graph.room[id]] : all), []);
  const route = { path: whole, length: pathLength(graph, whole), through: rooms.slice(1, -1) };
  const taken = (stretches ?? []).flatMap((one) => (one.passage && one.from >= at ? [{ ...one, from: one.from + by, to: one.to + by }] : []));
  if (!taken.length) return route;
  // What is between them is walked.
  const all: Stretch[] = [];
  let walked = 0;
  for (const one of taken) {
    if (one.from > walked) all.push({ kind: 'walked', from: walked, to: one.from });
    all.push(one);
    walked = one.to;
  }
  if (walked < whole.length - 1) all.push({ kind: 'walked', from: walked, to: whole.length - 1 });
  return { ...route, stretches: all };
}
