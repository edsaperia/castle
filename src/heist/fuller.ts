// No scene of nothing (#425): somebody who has only a short way to go, to a room with nothing for them in it, is done as
// they step in. Often it was a longer way when it was asked for, and a link has made it short: Dog breaks a hole for Mouse,
// and Mouse is through it in four seconds. So where that room has a thing that this heist does not take yet, they take it.
// And a scene that is short still has a minigame of its own (games.ts `placeRough`).
import type { NavGraph, Solid } from '../guards/navigation';
import { isGreatPrize } from '../play/carry';
import { metres } from '../scale';
import { beatIn } from './beatMaker';
import { isGathered } from './goingOn';
import type { Guide } from './guide';
import { joined, walkOn } from './links';
import type { Beat, Plan } from './plan';
import { routeTo } from './route';

/** A way shorter than this, some 20 seconds, is no scene by itself. */
const SHORT = metres(45);

/** Whether a beat is a short walk with nothing at its end. A key that is taken on it is taken in passing. The first half of a walk in two (halfway.ts) is not one: it is there for what is put in it. */
export const isNothing = ({ kind, item, friend, game, comesIn, dinner, isHalfway, route }: Beat): boolean =>
  kind === 'walk' && !item && !friend && !game && !comesIn && !dinner && !isHalfway && !route.stretches && route.length < SHORT;

/** Whether a beat is so short that a minigame is put in it besides its round's (games.ts `placeRough`): a walk, or one that takes a thing, but not the great prize, which the heist ends with. */
export const isShortScene = ({ kind, item, friend, game, comesIn, dinner, isHalfway, route }: Beat): boolean =>
  (kind === 'walk' || (kind === 'pick up' && item !== undefined && !isGreatPrize(item.kind))) && !friend && !game && !comesIn && !dinner && !isHalfway && !route.stretches && route.length < SHORT;

/** The plan with something to take in each such scene, where its room has it and it can be walked up to. */
export function withSomething(plan: Plan, guide: Guide, level: Solid): Plan {
  const { graph, names } = guide;
  let now = plan;
  for (let i = 0; i < now.beats.length; i++) {
    const own = now.beats[i];
    const place = names.get(own.where.room);
    // The first round is the jail's alone, where the friend is freed first (games.ts).
    if (own.round === 1 && guide.storeys.plan.recipe.freesFirst > 0) continue;
    if (!isNothing(own) || !place?.source || isGreatPrize(place.source.kind) || now.beats.some(({ item }) => item?.kind === place.source!.kind)) continue;
    const end = own.route.path.at(-1)!;
    // On from where the way ends now, and not out of the room again.
    const outside = new Set(graph.room.flatMap((room, id) => (room === own.where.room ? [] : [id])));
    const inside = new Set(graph.room.flatMap((room, id) => (room === own.where.room && routeWithin(graph, end, id, outside) ? [id] : [])));
    const onTo = (ends: readonly number[]) => {
      const on = ends.includes(end) ? undefined : routeTo(graph, end, ends, outside, true);
      return ends.includes(end) ? own.route : on && joined(graph, own.route.path, on.path);
    };
    const made = beatIn({ graph, level, names, storeys: guide.storeys, marks: guide.marks, inside }, { at: own.route.path[0], stepBack: 0, hour: own.hour }, place, 'pick up', own.who, onTo, own.round);
    if (!made) continue;
    const isMoved = made.beat.route.path.at(-1) !== end;
    // Whoever begins the next round goes on from here, and is left to.
    if (isMoved && i + 1 < now.beats.length && isGathered(now, i + 1)) continue;
    const beat: Beat = { ...own, ...made.beat, needs: own.needs, leaves: own.leaves, slower: own.slower, ...(own.links && { links: own.links }), ...(own.hand !== undefined && { hand: own.hand }) };
    now = { ...now, beats: now.beats.map((one, k) => (k === i ? beat : one)) };
    if (isMoved) now = walkOn(now, guide, i, outside);
  }
  return now;
}

const routeWithin = (graph: NavGraph, from: number, to: number, outside: ReadonlySet<number>): boolean => from === to || routeTo(graph, from, [to], outside, true) !== undefined;
