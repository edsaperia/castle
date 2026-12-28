// What becomes of one of the crew whom a guard has caught (Ed, 2026-12-27: "another character can knock the guard out or
// spring them from the dungeon"): he leads them off by the scruff, along the way to the dungeon, and whoever of the others
// is near enough comes up behind him (src/minigames/bonk/). Who that is, and where, is worked out here while the scene
// past the guards is still being played, so that it is known the moment somebody is caught. Plain data: play.ts plays it.
import type { NavGraph } from '../guards/navigation';
import type { Round } from '../minigames/frame';
import type { Lead } from '../minigames/bonk/lead';
import { parOf } from '../minigames/bonk/bonk';
import { seekLead } from '../minigames/bonk/place';
import type { Level } from '../player/level';
import { metres } from '../scale';
import type { ThingKind } from '../play/carry';
import type { CrewName } from './ask';
import { HEIST } from './measures';
import type { PlanRoute } from './plan';
import { createRng } from '../rng';
import { routeTo } from './route';

export const RESCUE = {
  /** Whoever comes has to be this near to where they come up behind him, by the ways there are. */
  near: metres(120),
  /** The countdown is given this share of what a rescue takes, and of the walk back: a rescue costs time. */
  gives: 0.5,
  /** Too late, and whoever he has wriggles free by themselves, so many seconds the worse. */
  missed: 10,
} as const;

/** Who comes for whom, and the stretch of the guard's way on which they do. */
export interface Rescue {
  readonly caught: CrewName;
  readonly rescuer: CrewName;
  /** The guard's whole way, from where they are caught to the dungeon, or to somebody he wants to show them to first. */
  readonly route: PlanRoute;
  readonly lead: Lead;
}

/** Where somebody caught is, for whoever draws the plan on the table, or plays or says something of it. */
export interface CaptureView {
  readonly who: CrewName;
  /** The room he takes them to. */
  readonly room: string;
  /** His way there, as places of the graph, and how much of it is behind him, 0 to 1. */
  readonly way: readonly number[];
  readonly along: number;
  readonly phase: 'led off' | 'freed on the way' | 'got loose' | 'locked up' | 'sprung';
  readonly rescuer: CrewName;
  /** What they have on them. */
  readonly carrying: readonly ThingKind[];
}

/** Everything a rescue is worked out from: places of the graph for where the one who may be caught is, for the dungeon, and for each of the others. */
export interface Asked {
  readonly caught: CrewName;
  readonly from: number;
  /** Where he may take them: the first of these that has a good stretch on the way to it. */
  readonly to: readonly (readonly number[])[];
  readonly others: ReadonlyMap<CrewName, number>;
  readonly round: Round;
  readonly seed: number;
}

/** So many other places are thought of, where the way to the dungeon is all stairs and corners. */
const ELSEWHERE = 12;

/** Where a guard may take somebody, the best first: the dungeon, the gate, and then, as if to show them to somebody, rooms here and there. */
export function placesToTake(graph: NavGraph, dungeon: string | undefined, gate: number, seed: number): number[][] {
  const rng = createRng(seed ^ 0x6d2b);
  const cells = graph.kind.flatMap((kind, id) => (kind === 'cell' && graph.next[id].length ? [id] : []));
  return [
    ...(dungeon === undefined ? [] : [cells.filter((id) => graph.room[id] === dungeon)]), ...(gate < 0 ? [] : [[gate]]),
    ...Array.from({ length: cells.length ? ELSEWHERE : 0 }, () => [cells[Math.floor(rng() * cells.length)]]),
  ].filter((places) => places.length);
}

/** Who comes, if anybody is near enough and there is a stretch of the way on which it can be done. It stops every few milliseconds. */
export function* seekRescue(graph: NavGraph, level: Level, { caught, from, to, others, round, seed }: Asked): Generator<void, Rescue | undefined> {
  for (const places of to) {
    yield;
    const route = routeTo(graph, from, places);
    const lead = route && (yield* seekLead(graph, route.path, level, round, seed));
    if (!lead) continue;
    const start = placeBy(graph, route.path, lead.way[0]);
    const near = [...others].flatMap(([who, at]) => {
      const way = who === caught ? undefined : routeTo(graph, at, [start]);
      return way && way.length <= RESCUE.near ? [{ who, length: way.length }] : [];
    }).sort((a, b) => a.length - b.length)[0];
    if (near) return { caught, rescuer: near.who, route, lead };
  }
  return undefined;
}

/** The place of a way nearest to a spot in the drawing's coordinates. */
function placeBy(graph: NavGraph, path: readonly number[], { x, y, z }: { x: number; y: number; z: number }): number {
  const far = (id: number) => Math.hypot(graph.x[id] - x, graph.y[id] + z) + 3 * Math.abs((Number.isNaN(graph.height[id]) ? y : graph.height[id]) - y);
  return path.reduce((best, id) => (far(id) < far(best) ? id : best), path[0]);
}

/** How much of his whole way is behind him, 0 to 1, with him at a spot on it. */
export function shareOf(graph: NavGraph, { path }: Pick<PlanRoute, 'path'>, at: { x: number; y: number; z: number }): number {
  return path.length < 2 ? 0 : path.indexOf(placeBy(graph, path, at)) / (path.length - 1);
}

/** What the countdown is given as somebody sets out to the rescue: less than it is meant to take. */
export const rescueSeconds = ({ lead }: Rescue): number => Math.round(parOf(lead) * RESCUE.gives);

/** What more it is given once they are free, for what it took and for how much further their way is from there: never so much that a rescue would gain time. */
export const rescuedSeconds = (rescue: Rescue, took: number, further: number): number =>
  Math.max(0, Math.round((took + further / HEIST.pace) * RESCUE.gives) - rescueSeconds(rescue));
