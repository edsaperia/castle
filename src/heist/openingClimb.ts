// The climb that a heist opens with (docs/HEIST.md, *Minigames*): to an open window high up in a tall wall, which leads on
// to the fox's first beat; or over the battlements, in a castle with no such window. The fox goes on from where the climb
// comes out, wherever the plan would have started it.
import type { OpenCastle } from '../castle/createCastle';
import type { NavGraph } from '../guards/navigation';
import type { Climb } from '../minigames/climb/holds';
import { climbsIn, climbToWindow } from '../minigames/climb/onPage';
import type { Round } from '../minigames/frame';
import type { HeistStop } from './ask';
import type { PlanRoute, Start } from './plan';
import { placesIn, routeTo } from './route';

/** How far from a place of the graph one may come out over the top, 2 m, and how much higher or lower, 80 cm. */
const NEAR = { across: 1, up: 0.4 } as const;
/** No further to walk than this over the way from the fox's own start, 20 m, and no other wall is looked at. */
const NEAR_ENOUGH = 10;
/** No more climbs than this are laid. */
const TRIED = 12;

/** The minigame's round for it: the first thing that a player does in a heist. */
export const OPENING_ROUND = 1;

/** A climb, and the way from its top to the room of the fox's first beat. */
export interface OpeningClimb { readonly climb: Climb; readonly route: PlanRoute }

/** The one to the castle's open window; or else the one whose top is the shortest walk from the fox's first beat. It stops after each wall, for a page that has pictures to draw meanwhile. */
export function* findOpeningClimb(castle: Pick<OpenCastle, 'dressed' | 'level'>, graph: NavGraph, from: { readonly node: number } | undefined, round: Round, seed: number): Generator<void, OpeningClimb | undefined> {
  const { stops } = castle.dressed.storeys.plan.critical ?? { stops: [] };
  const first = stops.find((one) => one.given && !one.asked.wayIn && (one.asked as HeistStop).who === 'fox');
  if (!first?.given) return undefined;
  const goal = placesIn(graph, first.room, new Set(graph.x.keys()));
  const toWindow = climbToWindow(castle, round, seed);
  if (toWindow) {
    const at = placeNear(graph, toWindow.top.arrival);
    const route = at === undefined ? undefined : routeTo(graph, at, goal);
    if (route) return { climb: toWindow, route };
    yield;
  }
  const own = from ? routeTo(graph, from.node, goal)?.length ?? Infinity : Infinity;
  let best: OpeningClimb | undefined;
  let tried = 0;
  for (const climb of climbsIn(castle, round, seed)) {
    const at = placeNear(graph, climb.top.arrival);
    const route = at === undefined ? undefined : routeTo(graph, at, goal);
    if (route && route.length < (best?.route.length ?? Infinity)) best = { climb, route };
    if ((best && best.route.length < own + NEAR_ENOUGH) || ++tried >= TRIED) break;
    yield;
  }
  return best;
}

/** Where each of the crew starts, with the fox at the top of its climb. */
export function startsOver(starts: readonly Start[], { climb: { wall: { goal }, top: { arrival } }, route: { path: [node] } }: OpeningClimb, graph: NavGraph): Start[] {
  const { yaw, ...at } = arrival;
  return starts.map((one) => (one.who === 'fox' ? { ...one, by: goal === 'window' ? 'by a window' : 'over the wall', node, at, yaw, where: { room: graph.room[node]!, floor: graph.floor[node] } } : one));
}

/** The place of the graph nearest to somewhere to stand, if any is near: one that is in a room, before a join between two cells, which is in none and would leave a plan with no room to begin in. */
export function placeNear(graph: NavGraph, { x, y, z }: { x: number; y: number; z: number }): number | undefined {
  let [found, least]: [number | undefined, number] = [undefined, Infinity];
  for (let id = 0; id < graph.x.length; id++) {
    const far = Math.hypot(graph.x[id] - x, graph.y[id] + z);
    if (far >= NEAR.across || Math.abs(graph.height[id] - y) >= NEAR.up) continue;
    const counts = graph.room[id] ? far : far + NEAR.across;
    if (counts < least) [found, least] = [id, counts];
  }
  return found;
}
