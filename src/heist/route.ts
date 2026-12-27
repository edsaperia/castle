// The way from one place to another on the guards' navigation graph (src/guards/navigation.ts), and the rooms it passes.
import { findPathToAny, pathLength, type NavGraph } from '../guards/navigation';
import type { PlanRoute } from './plan';

/** The places of the graph in a room on a floor that can be got to from `from`. */
export const placesIn = (graph: NavGraph, room: string, reachable: ReadonlySet<number>): number[] =>
  graph.room.flatMap((own, id) => (own === room && graph.kind[id] === 'cell' && reachable.has(id) ? [id] : []));

/**
 * The shortest way from a place to the nearest of some others, with the rooms it passes through; undefined if none.
 * Places in `avoid` are kept off it, if there is a way without them; if `isStrict`, always.
 */
export function routeTo(graph: NavGraph, from: number, to: readonly number[], avoid?: ReadonlySet<number>, isStrict = false): PlanRoute | undefined {
  const around = avoid?.size ? { ...graph, next: graph.next.map((next, id) => (avoid.has(id) ? [] : next.filter((other) => !avoid.has(other)))) } : undefined;
  const path = (around && findPathToAny(around, from, new Set(to))) ?? (isStrict && around ? undefined : findPathToAny(graph, from, new Set(to)));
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
