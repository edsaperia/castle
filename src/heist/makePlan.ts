// A plan for any castle: about six beats in its real rooms (the kitchen, the library, the chapel, the stables, the great
// hall, the crown and so on), the same for the same castle. Each beat's target is the length of the way there at the
// walking pace, and an allowance for its kind (measures.ts).
import type { DressedCastle } from '../castle/dressCastle';
import { reachable, type NavGraph, type Solid } from '../guards/navigation';
import { BODY_RADIUS } from '../player/measures';
import { createRng } from '../rng';
import { BEAT_KINDS, kindOf } from './beats';
import { HEIST } from './measures';
import type { Beat, Plan, PlanItem } from './plan';
import { nameRooms, type NamedRoom } from './places';
import { placesIn, routeTo } from './route';
import { wordsFor } from './words';
import { roomMap, stagesOf } from './stages';

/** Rooms that are only ways between others are passed, never gone to. */
const ONLY_WAYS: ReadonlySet<NamedRoom['kind']> = new Set(['corridor', 'stairTower', 'straightStair', 'stairwell', 'courtyard', 'wallWalk', 'bridge', 'gateHall']);
/** At most so many beats pick something up, the crown's among them. */
const MOST_PICKED = 3;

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

/** The graph must be cleared of furniture first (`clearJoins`), as the guards' is. `level` is what the player meets. */
export function makePlan(dressed: DressedCastle, graph: NavGraph, level: Solid, seed: number = dressed.plan.seed): Plan {
  const { plan } = dressed;
  const rng = createRng((seed * 7919) ^ 0x4e157);
  const names = nameRooms(dressed);
  const map = roomMap(dressed.storeys);
  const gate = graph.cell.findIndex((cell, id) => cell === plan.gate.cell && graph.floor[id] === plan.gate.floor && graph.kind[id] === 'cell');
  if (gate < 0) return { seed, crew: ['fox'], beats: [] };
  const inside = reachable(graph, gate);

  // The rooms a beat can be in, each once: named only by itself, with something to know it by, and somewhere to stand.
  const crownRoom = [...names.values()].find(({ kind }) => kind === 'topRoom');
  const candidates = [...names.values()].filter((place) => place.isOnly && place.isNotable && place.landmark && !ONLY_WAYS.has(place.kind) && place !== crownRoom
    && placesIn(graph, place.room, inside).length > 0);
  // Shuffled by the seed, then the first few; the crown last, if it can be reached.
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const hasCrown = crownRoom !== undefined && placesIn(graph, crownRoom.room, inside).length > 0;
  const chosen = candidates.slice(0, HEIST.beats - (hasCrown ? 1 : 0));

  const beats: Beat[] = [];
  let at = gate;
  let picked = 0;
  let hour = HEIST.firstHour;
  /** How far the last beat ended off the graph, by a thing it picked up. */
  let stepBack = 0;
  /** Adds a beat in a room, of a kind, if the way there can be walked. */
  const add = (place: NamedRoom, kindName: string) => {
    const kind = kindOf(kindName);
    const fit = kind.fits(place);
    if (!fit) return false;
    const inRoom = placesIn(graph, place.room, inside);
    const ways = fit.item ? approaches(graph, level, fit.item, inRoom) : [];
    const ends = fit.item ? ways.map(({ from }) => from) : inRoom;
    const found = ends.length ? routeTo(graph, at, ends) : undefined;
    if (!found) return false;
    // To a thing, the last few steps from the graph to where it can be reached; and from one, the steps back.
    const way = ways.find(({ from }) => from === found.path.at(-1));
    const route = { ...found, length: found.length + (way?.extra ?? 0) + stepBack };
    stepBack = way?.extra ?? 0;
    if (fit.item && way) fit.item = { ...fit.item, stand: way.stand };
    const act = kind.act(place, fit.item);
    const { words, named } = wordsFor(graph, route, place, act, names);
    const stages = stagesOf(graph, route, map, names, act);
    const target = Math.round(route.length / HEIST.pace + HEIST.allowance[kindName]);
    beats.push({
      kind: kindName, who: 'fox', where: { room: place.room, floor: place.floor }, hour, ...(fit.item ? { item: fit.item } : {}),
      route, target, needs: [], leaves: [], slower: {}, words, stages, named: { rooms: named, landmark: place.landmark! },
    });
    hour += target / 3600;
    at = route.path.at(-1)!;
    return true;
  };

  // In the order that walks least: always on to the nearest of those left.
  const left = [...chosen];
  while (left.length) {
    let best = 0;
    let bestLength = Infinity;
    left.forEach((place, i) => {
      const length = routeTo(graph, at, placesIn(graph, place.room, inside))?.length ?? Infinity;
      if (length < bestLength) [best, bestLength] = [i, length];
    });
    const [place] = left.splice(best, 1);
    // Some beats pick something up, where there is something to; the rest walk.
    const wantsThing = place.source && picked < MOST_PICKED - (hasCrown ? 1 : 0) && rng() < 0.6;
    if (wantsThing && add(place, 'pick up')) picked++;
    else add(place, 'walk');
  }
  if (hasCrown) add(crownRoom, 'pick up');
  return { seed, crew: ['fox'], beats };
}

/** The kinds a plan can be made of, for the timeline page's key. */
export const KINDS = BEAT_KINDS.map(({ kind }) => kind);
