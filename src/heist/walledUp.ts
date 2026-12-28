// The doorway that is walled up until Dog breaks it (docs/WAYS.md, *The weak wall*), on the graph of a castle's ways, and her
// ram there. Whoever has a scene before hers goes round it.
import type { DressedCastle } from '../castle/dressCastle';
import type { ShutWay } from '../castle/shutWays';
import { placeAt, type NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import type { HeistGame } from './games/game';
import type { LaidRam } from '../minigames/ram/onPage';
import { withGame } from './games';
import { withBroken } from './links';
import { HEIST_GAMES } from './games/list';
import type { NamedRoom } from './places';
import type { Plan } from './plan';

/**
 * The ways as they are while these are shut: none goes through them, and the doorway that was walled up is one like any
 * other once nothing shuts it.
 */
export function roundShut(graph: NavGraph, shut: readonly ShutWay[]): NavGraph {
  const places = new Set(shut.map(({ at: [x, y, z] }) => placeAt(graph, Math.round(z / 2) + 1, x, y)).filter((id) => id >= 0));
  if (places.size === 0) return graph.walled === undefined ? graph : { ...graph, walled: undefined };
  return { ...graph, walled: undefined, next: graph.next.map((next, id) => (places.has(id) ? [] : next.some((to) => places.has(to)) ? next.filter((to) => !places.has(to)) : next)) };
}

/** The plan with Dog's ram at the doorway that is walled up, in the first scene that goes through it. */
export function* placeAtWall(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, graph: NavGraph, games: readonly HeistGame[] = HEIST_GAMES): Generator<void, Plan> {
  const place = graph.walled;
  const i = place === undefined ? -1 : plan.beats.findIndex(({ route }) => route.path.includes(place));
  const beat = plan.beats[i];
  const game = games.find(({ goesBy }) => goesBy === 'forced');
  if (!beat || beat.game || !game || game.who !== beat.who) return plan;
  const { path } = beat.route;
  const room = path.slice(0, path.indexOf(place!)).reverse().map((id) => graph.room[id]).find(Boolean);
  const onInto = path.slice(path.indexOf(place!) + 1).map((id) => graph.room[id]).find(Boolean);
  if (room === undefined || onInto === undefined) return plan;
  const seed = plan.seed * 31 + i;
  for (const round of game.harder[Math.min(beat.round ?? 1, game.harder.length) - 1]) {
    const found = yield* game.place({ dressed, level, graph }, { room, round, seed, beat, onInto });
    if (!found) continue;
    const broken = { ...plan, beats: plan.beats.map((one, k) => (k === i ? withGame(beat, game, room, round, seed, found, names.get(room), game.isRough, plan.beats) : one)) };
    // The first of the others who comes by it after her is told whose doing it is.
    const need = plan.beats.findIndex((one, k) => k > i && one.who !== beat.who && one.kind !== 'out' && one.route.path.includes(place!));
    if (need < 0) return broken;
    const theirs = plan.beats[need].route.path;
    const comes = theirs.indexOf(place!);
    const [from, to] = [graph.room[theirs[comes - 1]], graph.room[theirs[comes + 1]]];
    return from && to ? withBroken(broken, { graph, storeys: dressed.storeys }, { by: i, need, way: place!, from, to, laid: found.laid as LaidRam }) : broken;
  }
  return plan;
}
