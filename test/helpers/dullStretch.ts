// How dull the walks of a heist are, by Ed's measure (#414, 2026-12-28: "If we walk through interesting locations (big rooms, along battlements) and have things to do (sneak around objects) they're fun enough"): the longest stretch of a way with neither a place worth walking through nor anything to do.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../../src/campaign/castles';
import { type DressedCastle } from '../../src/castle/dressCastle';
import { settle } from '../../src/castle/wish';
import type { Placed } from '../../src/clatter/clatter';
import type { Room } from '../../src/floorplan/floorPlan';
import { heightOf, type NavGraph } from '../../src/guards/navigation';
import { nameRooms } from '../../src/heist/places';
import type { Beat, Plan } from '../../src/heist/plan';
import type { Level } from '../../src/player/level';
import { metres } from '../../src/scale';
import { placedIn } from './clatterCastles';
import { pagePlan, standOn, waysIn, type WaysIn } from './pagePlan';
import { dressedInHooks } from './castleInHooks';

/** As people walk with looking about them: 1.2 m a second. */
export const PACE = metres(1.2);
/** A thing that can fall is something to go by from so near, and a guard on the stairs. */
const NEAR = metres(3);
const PLACES: ReadonlySet<Room['kind']> = new Set(['wallWalk', 'bridge', 'courtyard', 'cloister', 'stairwell', 'greatHall']);

/** Whether a room is worth walking through by itself: great, two storeys high or more, or of four cells or more; an open stairwell, a wall-walk, a bridge, a court or a cloister. */
const isWorthIt = ({ kind, openToSky, floorsHigh, cells }: Room): boolean => PLACES.has(kind) || openToSky || (kind !== 'stairTower' && kind !== 'straightStair' && (floorsHigh >= 2 || (kind !== 'corridor' && cells.length >= 4)));

/** The room of each place along a way: a doorway or a step belongs to the room before it. */
function roomsAlong(graph: NavGraph, path: readonly number[]): string[] {
  const first = path.map((id) => graph.room[id]).find(Boolean) ?? '';
  return path.reduce<string[]>((all, id) => [...all, graph.room[id] || (all.at(-1) ?? first)], []);
}

/** The longest dull stretch of each beat's way, in seconds; with `areDone`, only what there is to do counts, and no place by itself. What it leaves out makes the truth a little better: views from windows, galleries that look down, and those who sleep elsewhere than in the jail. */
export function dullStretches({ dressed, graph, plan, things }: { dressed: DressedCastle; graph: NavGraph; plan: Plan; things: readonly Placed[] }, areDone = false): number[] {
  const rooms = new Map(dressed.storeys.plan.rooms.map((room) => [room.id, room]));
  const dark = new Set((plan.darks ?? []).map(({ room }) => room));
  const jail = dressed.dungeon?.places.room;
  return plan.beats.map(({ route: { path, stretches }, game, onStairs }: Beat) => {
    const along = roomsAlong(graph, path);
    let [longest, now] = [0, 0];
    for (let i = 1; i < path.length; i++) {
      const [a, b, room] = [path[i - 1], path[i], along[i - 1]];
      const long = Math.hypot(graph.x[b] - graph.x[a], graph.y[b] - graph.y[a], heightOf(graph.floor[b]) - heightOf(graph.floor[a]));
      const own = rooms.get(room);
      const isGood = game?.room === room || dark.has(room) || room === jail || (!areDone && own && isWorthIt(own)) || stretches?.some(({ passage, from, to }) => passage && i > from && i <= to);
      // Half a metre at a time.
      const parts = Math.max(1, Math.ceil(long / metres(0.5)));
      for (let k = 0; k < parts; k++) {
        const t = (k + 0.5) / parts;
        const [x, z] = [graph.x[a] + (graph.x[b] - graph.x[a]) * t, -graph.y[a] - (graph.y[b] - graph.y[a]) * t];
        const isBy = (at: { x: number; z: number }) => Math.hypot(at.x - x, at.z - z) < NEAR;
        const isSomething = isGood || things.some(({ at }) => Math.abs(at.y - heightOf(graph.floor[a])) < 1 && isBy(at)) || (onStairs !== undefined && isBy(onStairs.watch.start));
        now = isSomething ? 0 : now + long / parts;
        longest = Math.max(longest, now);
      }
    }
    return longest / PACE;
  });
}

/** A castle of the campaign keeps its heist's walks worth walking: no dull stretch of `MOST` seconds or more. */
export const MOST = 60;
export function walksAreWorthIt(id: string, seed: number, hasKeyWalk = false) {
  describe(`the walks of the heist of ${id} ${seed}`, () => {
    let [dressed, level, graph, ways, plan, things] = [] as unknown as [DressedCastle, Level, NavGraph, WaysIn, Plan, Placed[]];
    // A step in each hook, for each has a time of its own.
    dressedInHooks(settle(castleNamed(id)!.recipe, seed), seed, true, (own) => { dressed = own; });
    beforeAll(() => { ({ level, graph } = standOn(dressed)); }, 60_000);
    beforeAll(() => { ways = waysIn(dressed, level, graph); }, 60_000);
    beforeAll(() => { plan = pagePlan(dressed, level, graph, ways); }, 60_000);
    beforeAll(() => { things = placedIn({ dressed, level, graph, plan, names: nameRooms(dressed) }); }, 60_000);
    it(`have no ${MOST} seconds on end with neither a place worth walking through nor anything to do`, () => {
      const stretches = dullStretches({ dressed, graph, plan, things });
      stretches.forEach((seconds, i) => expect(seconds, `scene ${i}, the ${plan.beats[i].who}'s, to ${plan.beats[i].where.room}`).toBeLessThan(MOST));
    });
    // The coordinator, 2026-12-28: "leave its length ... see that it goes by something each minute".
    if (hasKeyWalk) it(`give Bat something to do in every minute of his walk with the key`, () => {
      const stretches = dullStretches({ dressed, graph, plan, things }, true).filter((_, i) => plan.beats[i].kind === 'pass' && plan.beats[i].who === 'bat');
      expect(stretches.length).toBeGreaterThan(0);
      for (const seconds of stretches) expect(seconds).toBeLessThan(MOST);
    });
  });
}
