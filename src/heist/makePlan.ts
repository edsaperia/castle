// A plan for any castle: about six beats in its real rooms (the kitchen, the library, the chapel, the stables, the great
// hall, the crown and so on), the same for the same castle. Each beat's target is the length of the way there at the
// walking pace, and an allowance for its kind (measures.ts).
import type { DressedCastle } from '../castle/dressCastle';
import { reachable, type NavGraph, type Solid } from '../guards/navigation';
import { createRng } from '../rng';
import { BEAT_KINDS } from './beats';
import { HEIST } from './measures';
import type { Beat, Plan } from './plan';
import { nameRooms, type NamedRoom } from './places';
import { placesIn, routeTo } from './route';
import { roomMap, roomsOf } from './stages';
import { beatIn, type Walker } from './beatMaker';

/** Rooms that are only ways between others are passed, never gone to. */
const ONLY_WAYS: ReadonlySet<NamedRoom['kind']> = new Set(['corridor', 'stairTower', 'straightStair', 'stairwell', 'courtyard', 'wallWalk', 'bridge', 'gateHall']);
/** Each next room is one of this many nearest. */
const NEAREST = 3;
/** How much longer than the straight way the way round the crown room may be. */
const DETOUR = 1.5;
/** At most so many beats pick something up, the crown's among them. */
const MOST_PICKED = 3;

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
  // Shuffled by the seed, so that of rooms as near as each other, which comes first is the seed's.
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const hasCrown = crownRoom !== undefined && placesIn(graph, crownRoom.room, inside).length > 0;
  /** The crown room is kept for the last beat: no way before it leads through it, if there is another. */
  const crownPlaces = new Set(crownRoom ? graph.room.flatMap((room, id) => (room === crownRoom.room ? [id] : [])) : []);
  const wanted = HEIST.beats - (hasCrown ? 1 : 0);

  const beats: Beat[] = [];
  let walker: Walker = { at: gate, stepBack: 0, hour: HEIST.firstHour };
  let picked = 0;
  /** Adds a beat in a room, of a kind, if the way there can be walked. */
  const add = (place: NamedRoom, kindName: string) => {
    const made = beatIn({ graph, level, names, map, inside }, walker, place, kindName, 'fox', (ends) => {
      const found = routeTo(graph, walker.at, ends, place === crownRoom ? undefined : crownPlaces);
      if (!found || place === crownRoom) return found;
      // A room got to only the long way round the crown room is left for another: the crown room is kept for the last.
      const straight = routeTo(graph, walker.at, ends);
      return !straight || (crownRoom && roomsOf(graph, found).includes(crownRoom.room)) || found.length > straight.length * DETOUR + 10 ? undefined : found;
    });
    if (!made) return false;
    beats.push(made.beat);
    walker = made.walker;
    return true;
  };

  // Each next room one of the few nearest to where the last beat ended, by the seed, so that a heist keeps to one part
  // of the castle more than another, and does not cross it end to end each time.
  const left = [...candidates];
  while (beats.length < wanted && left.length) {
    const near = left.map((place, i) => ({ i, length: routeTo(graph, walker.at, placesIn(graph, place.room, inside), crownPlaces)?.length ?? Infinity }))
      .filter(({ length }) => Number.isFinite(length)).sort((a, b) => a.length - b.length);
    if (!near.length) break;
    const { i } = near[Math.floor(rng() * Math.min(NEAREST, near.length))];
    const [place] = left.splice(i, 1);
    // Some beats pick something up, where there is something to; the rest walk. A room that can be neither is passed over.
    const wantsThing = place.source && picked < MOST_PICKED - (hasCrown ? 1 : 0) && rng() < 0.6;
    if (wantsThing && add(place, 'pick up')) picked++;
    else add(place, 'walk');
  }
  if (hasCrown) add(crownRoom, 'pick up');
  return { seed, crew: ['fox'], beats };
}

/** The kinds a plan can be made of, for the timeline page's key. */
export const KINDS = BEAT_KINDS.map(({ kind }) => kind);
