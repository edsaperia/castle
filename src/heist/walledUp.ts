// The doorway that is walled up until Dog breaks it (docs/WAYS.md, *The weak wall*), on the graph of a castle's ways, and her
// ram there. Whoever has a scene before hers goes round it.
import type { DressedCastle } from '../castle/dressCastle';
import type { ShutWay } from '../castle/shutWays';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import type { HeistGame } from './games/game';
import { withGame } from './games';
import { HEIST_GAMES } from './games/list';
import type { NamedRoom } from './places';
import type { Plan } from './plan';

/** The graph's place in a doorway: on a floor, with its middle there. */
export const placeAt = (graph: NavGraph, floor: number, x: number, y: number): number => graph.kind.findIndex((kind, id) => kind === 'way' && graph.floor[id] === floor && Math.hypot(graph.x[id] - x, graph.y[id] - y) < 0.01);

/** The place of the doorway that is walled up. Undefined where the castle has none. */
export function walledPlace(graph: NavGraph, { walledUp }: Pick<FloorPlan, 'walledUp'>): number | undefined {
  if (!walledUp) return undefined;
  const { floor, edge: [[ax, ay], [bx, by]] } = walledUp;
  const id = placeAt(graph, floor, (ax + bx) / 2, (ay + by) / 2);
  return id < 0 ? undefined : id;
}

/** The same graph, with no way through some of its places. */
export function without(graph: NavGraph, places: readonly (number | undefined)[]): NavGraph {
  const shut = new Set(places.filter((id) => id !== undefined && id >= 0));
  return shut.size === 0 ? graph : { ...graph, next: graph.next.map((next, id) => (shut.has(id) ? [] : next.some((to) => shut.has(to)) ? next.filter((to) => !shut.has(to)) : next)) };
}

/** The same graph with no way through what is shut. */
export const roundShut = (graph: NavGraph, shut: readonly ShutWay[]): NavGraph => without(graph, shut.map(({ at: [x, y, z] }) => placeAt(graph, Math.round(z / 2) + 1, x, y)));

/** The plan with Dog's ram at the doorway that is walled up, in the first scene that goes through it. */
export function* placeAtWall(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, graph: NavGraph, games: readonly HeistGame[] = HEIST_GAMES): Generator<void, Plan> {
  const place = walledPlace(graph, dressed.storeys.plan);
  const i = place === undefined ? -1 : plan.beats.findIndex(({ route }) => route.path.includes(place));
  const beat = plan.beats[i];
  const game = games.find(({ goesBy }) => goesBy === 'forced');
  if (!beat || beat.game || !game || game.who !== beat.who) return plan;
  const { path } = beat.route;
  const room = path.slice(0, path.indexOf(place!)).reverse().map((id) => graph.room[id]).find(Boolean);
  if (room === undefined) return plan;
  const seed = plan.seed * 31 + i;
  for (const round of game.harder[Math.min(beat.round ?? 1, game.harder.length) - 1]) {
    const found = yield* game.place({ dressed, level, graph }, { room, round, seed, beat });
    if (found) return { ...plan, beats: plan.beats.map((one, k) => (k === i ? withGame(beat, game, room, round, seed, found, names.get(room), game.isRough, plan.beats) : one)) };
  }
  return plan;
}
