// One beat of a plan, in a room, of a kind, by a way that its caller finds: shared by the plan made by searching a castle
// (makePlan.ts) and the plan told from a castle's answer to what a heist asked of it (fromAnswer.ts).
import type { NavGraph, Solid } from '../guards/navigation';
import { BODY_RADIUS } from '../player/measures';
import type { CrewName } from './ask';
import { kindOf } from './beats';
import type { Friend } from './friend';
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

/** How far from a place of the graph a thing may be, to be walked up to straight, or round something. */
const APPROACH = 2.5;
const FURTHEST = 5;
/** How finely the floor is searched for a way round. */
const PACE = 0.12;
/** The player's half width, and a little to spare, for walking up to a thing. */
const HALF_BODY = BODY_RADIUS + 0.01;

/** Where to stand to take a thing: this many ways round it, at these shares of the reach. */
const ROUND = 24;
const REACHES = [0.9, 0.75, 0.6];

interface Spot { x: number; y: number }
/** The last steps to a thing: from a place of the graph, round any bends, to where to stand, and how long that is. */
interface Approach { from: number; stand: Spot; bends: Spot[]; extra: number }

/**
 * Where a thing can be reached from: a place of the graph in its room, and a spot within reach of the thing to which one
 * can walk from there, whichever side of its table that is. The shortest walk first, one for each place that has a
 * straight one; if none has, the shortest way round what stands there.
 */
function approaches(graph: NavGraph, level: Solid, item: PlanItem, inRoom: readonly number[]): Approach[] {
  const [tx, ty] = [item.at.x, -item.at.z];
  const placed = inRoom.filter((id) => !Number.isNaN(graph.height[id]));
  if (!placed.length) return [];
  const height = graph.height[placed[0]];
  const isClear = (x: number, y: number) => !level.nearest(x, -y, height + 0.25, height + 0.85, HALF_BODY);
  const canWalk = (from: Spot, to: Spot) => {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.05) || 1;
    return Array.from({ length: steps + 1 }, (_, k) => k / steps).every((share) => isClear(from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share));
  };
  const stands = REACHES.flatMap((share) => Array.from({ length: ROUND }, (_, k): Spot => {
    const [far, angle] = [share * HEIST.reach, (k / ROUND) * Math.PI * 2];
    return { x: tx + Math.cos(angle) * far, y: ty + Math.sin(angle) * far };
  })).filter(({ x, y }) => isClear(x, y));
  const spotOf = (id: number): Spot => ({ x: graph.x[id], y: graph.y[id] });
  const away = ({ x, y }: Spot) => Math.hypot(tx - x, ty - y);
  const straight = placed.flatMap((from): Approach[] => {
    const here = spotOf(from);
    if (away(here) > APPROACH) return [];
    // It may be in reach from the place itself.
    if (away(here) <= HEIST.reach * REACHES[0] && isClear(here.x, here.y)) return [{ from, stand: here, bends: [], extra: 0 }];
    const best = stands.map((stand) => ({ stand, extra: Math.hypot(stand.x - here.x, stand.y - here.y) })).sort((a, b) => a.extra - b.extra).find(({ stand }) => canWalk(here, stand));
    return best ? [{ from, bends: [], ...best }] : [];
  });
  if (straight.length || !stands.length) return straight.sort((a, b) => a.extra - b.extra);

  // Out over the floor from every place at once, a pace at a time, until the thing is in reach.
  const starts = placed.filter((id) => away(spotOf(id)) <= FURTHEST && isClear(graph.x[id], graph.y[id])).sort((a, b) => away(spotOf(a)) - away(spotOf(b)));
  const cameFrom = new Map<string, { at: Spot; before: string | null; from: number }>(starts.map((from) => [`${from}`, { at: spotOf(from), before: null, from }]));
  const seen = new Set<string>();
  for (const [key, { at, from }] of cameFrom) {
    if (away(at) <= HEIST.reach * REACHES[0]) {
      const path: Spot[] = [];
      for (let k: string | null = key; k !== null; k = cameFrom.get(k)!.before) path.unshift(cameFrom.get(k)!.at);
      // Only the corners are kept.
      const turns: Spot[] = [path[0]];
      for (let i = 1; i < path.length; i++) if (!canWalk(turns.at(-1)!, path[i])) turns.push(path[i - 1]);
      const all = [...turns, at];
      const extra = all.slice(1).reduce((sum, spot, i) => sum + Math.hypot(spot.x - all[i].x, spot.y - all[i].y), 0);
      return [{ from, stand: at, bends: turns.slice(1), extra }];
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: at.x + dx * PACE, y: at.y + dy * PACE };
      const cell = `${Math.round(next.x / PACE)},${Math.round(next.y / PACE)}`;
      if (seen.has(cell) || away(next) > FURTHEST || !isClear(next.x, next.y)) continue;
      seen.add(cell);
      cameFrom.set(cell, { at: next, before: key, from });
    }
  }
  return [];
}

/**
 * A beat in a room, of a kind, by the way `find` gives to the places it could end at; undefined if the room does not fit
 * the kind or there is no way. With it, where the walker is after it. The later the round, the less time it allows.
 * With a `friend` to be let out, it ends before their door, `past` further on than the way there, for the keys, and `par` is what a minigame there takes.
 */
export function beatIn(making: Making, walker: Walker, place: NamedRoom, kindName: string, who: CrewName, find: (ends: number[]) => PlanRoute | undefined, round?: number, friend?: Friend & { past: number; par?: number }): { beat: Beat; walker: Walker } | undefined {
  const { graph, level, names, storeys, marks, inside } = making;
  const kind = kindOf(kindName);
  const fit = kind.fits(place);
  if (!fit) return undefined;
  const inRoom = placesIn(graph, place.room, inside);
  const ways = fit.item ? approaches(graph, level, fit.item, inRoom) : [];
  const ends = friend ? inRoom.filter((id) => id === friend.node) : fit.item ? ways.map(({ from }) => from) : inRoom;
  const found = ends.length ? find(ends) : undefined;
  if (!found) return undefined;
  // To a thing, the last few steps from the graph to where it can be reached; and from one, the steps back.
  const way = ways.find(({ from }) => from === found.path.at(-1));
  const route = { ...found, length: found.length + (way?.extra ?? 0) + (friend?.past ?? 0) + walker.stepBack };
  const item = fit.item && way ? { ...fit.item, stand: way.stand, ...(way.bends.length ? { bends: way.bends } : {}) } : fit.item;
  const act = kind.act(place, item, friend);
  const { words, named } = wordsFor(graph, route, place, act, names, storeys.plan.passages);
  const stages = linesAlong({ graph, storeys, names, marks }, route, act).map(({ room, words }) => ({ room, words }));
  // A minigame takes its own time in place of looking for the keys.
  const allowance = friend?.par !== undefined ? HEIST.allowance.walk + friend.par : HEIST.allowance[kindName] * (round ? ROUNDS[round - 1].allowance : 1);
  const target = Math.round(route.length / HEIST.pace + allowance);
  const beat: Beat = {
    kind: kindName, who, ...(round ? { round } : {}), where: { room: place.room, floor: place.floor }, hour: walker.hour, ...(item ? { item } : {}), ...(friend ? { friend: { who: friend.who, cell: friend.cell, ...(friend.roomOf && { roomOf: friend.roomOf }), by: friend.by, node: friend.node, ...(friend.game ? { game: friend.game } : {}), ...(friend.ring ? { ring: friend.ring } : {}) } } : {}),
    route, target, needs: [], leaves: [], slower: {}, words, stages, named: { rooms: named, landmark: place.landmark! },
  };
  return { beat, walker: { at: route.path.at(-1)!, stepBack: way?.extra ?? 0, hour: walker.hour + target / 3600 } };
}
