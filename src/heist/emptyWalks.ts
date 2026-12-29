// The longest stretches of a heist's walks with nothing on them that somebody has to mind: beside those the two guards who
// have nodded off lie (dozing.ts), for there one comes upon them best. It is no measure of how good a walk is: walking is fun
// (Ed, docs/RULINGS.md), and none is cut or filled for what this says. Plain data.
import { stepLength, type NavGraph } from '../guards/navigation';
import { metres } from '../scale';
import type { Beat, Plan } from './plan';

export const EMPTY = {
  /** As strangers walked, finding their way by the words: 1.05 m a second. */
  pace: metres(1.05),
  /** A stretch of so many seconds is one for him. */
  most: 60,
  /** Whoever is near the way is somebody to creep by. */
  near: metres(4),
} as const;

/** A stretch of a beat's way, from one place of its path to another, and how long it takes in seconds. */
export interface EmptyStretch { readonly beat: number; readonly from: number; readonly to: number; readonly seconds: number }

/** Who sleeps, and in which room: nobody is crept by through a wall. */
export interface Asleep { readonly room: string; readonly at: { readonly x: number; readonly y: number; readonly z: number } }

/** Which places along a beat's way have something: a game's room, a room gone dark, the jail, a way of their own such as a ledge, a door that is opened, somebody to creep by. Places are in the drawing's coordinates. */
export function thingsAlong(plan: Pick<Plan, 'beats' | 'darks' | 'doors'>, graph: NavGraph, i: number, jail: string | undefined, asleep: readonly Asleep[]): boolean[] {
  const dark = new Set((plan.darks ?? []).map(({ room }) => room));
  const isBy = (id: number, { x, y, z }: { x: number; y: number; z: number }) => Math.abs((graph.height[id] || y) - y) < 1 && Math.hypot(graph.x[id] - x, graph.y[id] + z) < EMPTY.near;
  const { route: { path, stretches }, game, onStairs }: Beat = plan.beats[i];
  const doors = (plan.doors ?? []).filter((door) => door.by === i || door.for === i).map(({ at: [x, y, z] }) => ({ x, y: z, z: -y }));
  return path.map((id, k) => {
    const room = graph.room[id];
    return (Boolean(room) && (room === game?.room || dark.has(room) || room === jail)) || stretches?.some(({ passage, from, to }) => passage !== undefined && k >= from && k <= to)
      || [...doors, ...asleep.flatMap(({ room: theirs, at }) => (!room || room === theirs ? [at] : [])), ...(onStairs ? [onStairs.watch.start] : [])].some((one) => isBy(id, one));
  });
}

/** Every stretch between two things of a beat's way: its beginning and its end are such too, for there the picture changes. */
export function emptyStretches(plan: Pick<Plan, 'beats' | 'darks' | 'doors'>, graph: NavGraph, jail: string | undefined, asleep: readonly Asleep[] = []): EmptyStretch[] {
  return plan.beats.flatMap(({ route: { path } }, i) => {
    const isThing = thingsAlong(plan, graph, i, jail, asleep);
    const found: EmptyStretch[] = [];
    let [from, long] = [0, 0];
    for (let k = 1; k < path.length; k++) {
      long += stepLength(graph, path[k - 1], path[k]);
      if (k < path.length - 1 && !isThing[k]) continue;
      found.push({ beat: i, from, to: k, seconds: long / EMPTY.pace });
      [from, long] = [k, 0];
    }
    return found;
  });
}
