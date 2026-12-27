// One beat of a plan, in a room, of a kind, by a way that its caller finds: shared by the plan made by searching a castle
// (makePlan.ts) and the plan told from a castle's answer to what a heist asked of it (fromAnswer.ts).
import type { NavGraph, Solid } from '../guards/navigation';
import { BODY_RADIUS } from '../player/measures';
import type { CrewName } from './ask';
import { kindOf } from './beats';
import { HEIST, ROUNDS } from './measures';
import type { Beat, PlanItem, PlanRoute } from './plan';
import type { NamedRoom } from './places';
import { placesIn } from './route';
import type { Storeys } from '../castle/storeys';
import { linesAlong } from './guide';
import type { Mark } from './places';
import { wordsFor } from './words';

/** What a beat is made with: the castle's graph, cleared of furniture, what the player meets, its rooms' names and map. */
export interface Making { graph: NavGraph; level: Solid; names: ReadonlyMap<string, NamedRoom>; storeys: Storeys; marks?: ReadonlyMap<string, readonly Mark[]>; inside: ReadonlySet<number> }
/** Where one of the crew is after their last beat: at a place of the graph, so far off it by a thing taken, at an hour. */
export interface Walker { at: number; stepBack: number; hour: number }

/** How far from a place of the graph a thing may be, to be walked up to straight. */
const APPROACH = 2.5;
/** The player's half width, and a little to spare, for walking up to a thing. */
const HALF_BODY = BODY_RADIUS + 0.01;

/**
 * Where a thing can be reached from: a place of the graph in its room, and the spot straight on from it, towards the
 * thing, where the thing is first within reach, with nothing in the way from one to the other. The nearest first.
 */
function approaches(graph: NavGraph, level: Solid, item: PlanItem, inRoom: readonly number[]): { from: number; stand: { x: number; y: number }; extra: number }[] {
  const [tx, ty] = [item.at.x, -item.at.z];
  const found: { from: number; stand: { x: number; y: number }; extra: number }[] = [];
  for (const id of inRoom) {
    const [x, y, height] = [graph.x[id], graph.y[id], graph.height[id]];
    const far = Math.hypot(tx - x, ty - y);
    if (far > APPROACH || Number.isNaN(height)) continue;
    const extra = Math.max(0, far - HEIST.reach * 0.9);
    let isClear = true;
    for (let k = 0; k <= Math.ceil(extra / 0.05) && isClear; k++) {
      const along = Math.min(extra, k * 0.05) / (far || 1);
      if (level.nearest(x + (tx - x) * along, -(y + (ty - y) * along), height + 0.25, height + 0.85, HALF_BODY)) isClear = false;
    }
    if (isClear) found.push({ from: id, stand: { x: x + (tx - x) * (extra / (far || 1)), y: y + (ty - y) * (extra / (far || 1)) }, extra });
  }
  return found.sort((a, b) => a.extra - b.extra);
}

/**
 * A beat in a room, of a kind, by the way `find` gives to the places it could end at; undefined if the room does not fit
 * the kind or there is no way. With it, where the walker is after it. The later the round, the less time it allows.
 */
export function beatIn(making: Making, walker: Walker, place: NamedRoom, kindName: string, who: CrewName, find: (ends: number[]) => PlanRoute | undefined, round?: number): { beat: Beat; walker: Walker } | undefined {
  const { graph, level, names, storeys, marks, inside } = making;
  const kind = kindOf(kindName);
  const fit = kind.fits(place);
  if (!fit) return undefined;
  const inRoom = placesIn(graph, place.room, inside);
  const ways = fit.item ? approaches(graph, level, fit.item, inRoom) : [];
  const ends = fit.item ? ways.map(({ from }) => from) : inRoom;
  const found = ends.length ? find(ends) : undefined;
  if (!found) return undefined;
  // To a thing, the last few steps from the graph to where it can be reached; and from one, the steps back.
  const way = ways.find(({ from }) => from === found.path.at(-1));
  const route = { ...found, length: found.length + (way?.extra ?? 0) + walker.stepBack };
  const item = fit.item && way ? { ...fit.item, stand: way.stand } : fit.item;
  const act = kind.act(place, item);
  const { words, named } = wordsFor(graph, route, place, act, names);
  const stages = linesAlong({ graph, storeys, names, marks }, route, act).map(({ room, words }) => ({ room, words }));
  const target = Math.round(route.length / HEIST.pace + HEIST.allowance[kindName] * (round ? ROUNDS[round - 1].allowance : 1));
  const beat: Beat = {
    kind: kindName, who, ...(round ? { round } : {}), where: { room: place.room, floor: place.floor }, hour: walker.hour, ...(item ? { item } : {}),
    route, target, needs: [], leaves: [], slower: {}, words, stages, named: { rooms: named, landmark: place.landmark! },
  };
  return { beat, walker: { at: route.path.at(-1)!, stepBack: way?.extra ?? 0, hour: walker.hour + target / 3600 } };
}
