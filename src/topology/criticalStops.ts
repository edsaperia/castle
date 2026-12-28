// Where the stops of a critical route go on a castle's paths (docs/CRITICAL_ROUTE.md): each of the crew has a path, and
// their stops stand on it in order.
import type { Climb, CriticalPlace, CriticalRoute, CriticalStop, CriticalWay, Height, StopPurpose } from '../recipe/criticalRoute';

/** Stops that are not rooms of their own on a path: its two ends, and those that are found on the finished plan. */
const FOUND: ReadonlySet<StopPurpose> = new Set(['gate hall', 'crown room', 'court', 'way', 'wall-walk', 'cellar', 'dungeon', 'cloister', 'strongroom']);
const ON_GROUND: ReadonlySet<StopPurpose> = new Set(['gate hall', 'court', 'store room', 'cellar', 'dungeon', 'cloister', 'strongroom']);
/** Rooms that nobody walks through on the way to another. They stand beside the path. */
export const BESIDE_THE_WAY: ReadonlySet<StopPurpose> = new Set(['chapel', 'bath room', 'best bedchamber']);

/** The floors of each height, lowest first. */
export function floorsOf(height: Height, floors: number): number[] {
  if (height === 'ground') return [1];
  if (height === 'top') return [floors];
  const between = Array.from({ length: Math.max(0, floors - 2) }, (_, i) => i + 2);
  if (between.length === 0) return [height === 'low' ? 1 : floors];
  const half = Math.ceil(between.length / 2);
  return height === 'low' ? between.slice(0, half) : between.slice(between.length - half);
}

const climbs = (climb: Climb, from: number, to: number) => (climb === 'level' ? from === to : climb === 'up' ? to > from : to < from);

/**
 * The floor of each stop of one of the crew: one of its height's, so that each way climbs as it is asked to, with as few
 * floors between as can be.
 */
export function floorsFor(stops: readonly CriticalStop[], ways: readonly CriticalWay[], floors: number): number[] {
  /** For each floor a stop can be on, the least that the way there costs, and by which floor before. */
  let best = new Map<number, { cost: number; route: number[] }>();
  stops.forEach((stop, i) => {
    const way = ways.find(({ from, to }) => i > 0 && from === stops[i - 1].id && to === stop.id);
    const choices = ON_GROUND.has(stop.purpose) ? [1] : stop.purpose === 'crown room' ? [floors]
      // The wall-walk is on one of these, whichever the walls come out with.
      : stop.purpose === 'wall-walk' ? [2, 3].filter((floor) => floor <= floors)
        : (stop.wayIn === 'from above' || stop.wayIn === 'by a window') && floors > 1 ? floorsOf(stop.where.height === 'ground' ? 'high' : stop.where.height, floors) : floorsOf(stop.where.height, floors);
    const next: typeof best = new Map();
    for (const floor of choices) {
      const own = stop.where.near === 'gate' ? floor * 0.1 : stop.where.near === 'crown' ? -floor * 0.1 : stop.where.near === 'the top of its height' ? -floor * 2 : stop.where.near === 'the foot of its height' ? floor * 2 : 0;
      if (i === 0) next.set(floor, { cost: own, route: [floor] });
      for (const [from, { cost, route }] of best) {
        const total = cost + own + Math.abs(floor - from) + (way && !climbs(way.climb, from, floor) ? 20 : 0);
        if (total < (next.get(floor)?.cost ?? Infinity)) next.set(floor, { cost: total, route: [...route, floor] });
      }
    }
    best = next;
  });
  return [...best.values()].reduce((least, one) => (one.cost < least.cost ? one : least), { cost: Infinity, route: [] as number[] }).route;
}

/** One of the crew's stops as rooms on a path: floor by floor, in the order they are passed going up. */
export interface CrewPath {
  who: string;
  stops: { stop: CriticalStop; floor: number }[];
  /** The floors that their route goes over, the gate hall's and the top room's among them. */
  from: number;
  to: number;
  startsAtGate: boolean;
  isOverWall: boolean;
  endsAtCrown: boolean;
  /** For each second way: the stops at its two ends, as they stand on the path. None is the gate hall's end of it, or the top room's. */
  loops: { before: string | null; after: string | null }[];
}

/**
 * A crossing: the room of one's stop, which stands on the path of another, whose way leads through it. The two paths have
 * to be neighbours, and then the one whose stop it is has a door to it from beside.
 */
export interface Crossing {
  place: CriticalPlace;
  /** Whose stop is there, and who comes through. */
  who: string;
  through: string;
  stop: CriticalStop;
  floor: number;
  /** The stop on the path of the one who comes through that it stands right before, going up; null for after the last. */
  before: string | null;
  /** Where the other has a stop there too, that stop: the one room is both. */
  shared?: string;
  /** The stop of a third of them right above its floor, whose room is to look down into it. */
  seenFrom?: string;
}

/** The crossings that the floors of the stops allow: a stop on a floor that the other's way goes over, and which has a room of its own to walk through. */
export function crossingsOf({ stops, ways, places = [] }: CriticalRoute, floors: number): Crossing[] {
  const paths = new Map(crewPaths({ stops, ways }, floors).map((path) => [path.who, path]));
  const floorOf = new Map([...paths.keys()].flatMap((who) => {
    const own = stops.filter((stop) => stop.who === who);
    return floorsFor(own, ways, floors).map((floor, i) => [own[i].id, floor] as const);
  }));
  /** Of whoever is to look down into a place, the first stop on the floor above it that has a room of its own. */
  const above = ({ overlookedBy }: CriticalPlace, floor: number) => {
    const seen = overlookedBy === undefined ? undefined : paths.get(overlookedBy)?.stops.find((one) => one.floor === floor + 1 && !FOUND.has(one.stop.purpose) && one.stop.purpose !== 'chapel');
    return seen ? { seenFrom: seen.stop.id } : {};
  };
  return places.flatMap((place): Crossing[] => {
    if (place.by.length < 2) return [];
    const [at, other] = place.by;
    const by = place.by.find((use) => 'from' in use);
    const stop = 'at' in at ? stops.find(({ id }) => id === at.at) : undefined;
    if (!stop || FOUND.has(stop.purpose)) return [];
    if (other && 'at' in other) {
      const shared = stops.find(({ id }) => id === other.at)!;
      return FOUND.has(shared.purpose) || BESIDE_THE_WAY.has(shared.purpose) || floorOf.get(stop.id) !== floorOf.get(shared.id) ? []
        : [{ place, who: stop.who, through: shared.who, stop, floor: floorOf.get(stop.id)!, before: null, shared: shared.id, ...above(place, floorOf.get(stop.id)!) }];
    }
    if (!by || !('from' in by) || BESIDE_THE_WAY.has(stop.purpose)) return [];
    const [floor, from, to] = [stop.id, by.from, by.to].map((id) => floorOf.get(id)!);
    if (floor < Math.min(from, to) || floor > Math.max(from, to)) return [];
    // Between the two of them, on its own floor: a stop found later has no place on the path, and is taken to be at its floor's end.
    const on = paths.get(by.who)!.stops;
    const upper = from < to || (from === to && on.findIndex(({ stop: { id } }) => id === by.from) < on.findIndex(({ stop: { id } }) => id === by.to)) ? by.to : by.from;
    const isBelow = on.some(({ stop: { id } }) => id === upper) && floorOf.get(upper) === floor;
    const next = isBelow ? upper : on.find((one) => one.floor > floor)?.stop.id ?? null;
    return [{ place, who: stop.who, through: by.who, stop, floor, before: next, ...above(place, floor) }];
  });
}

export function crewPaths({ stops, ways }: CriticalRoute, floors: number): CrewPath[] {
  return [...new Set(stops.map(({ who }) => who))].map((who) => {
    const own = stops.filter((stop) => stop.who === who);
    const at = floorsFor(own, ways, floors);
    const placed = own.map((stop, i) => ({
      stop, floor: at[i], i,
      // On their way down they pass a floor's stops the other way round.
      isGoingUp: (i > 0 && at[i - 1] !== at[i] ? at[i - 1] < at[i] : i + 1 < own.length ? (at.slice(i + 1).find((floor) => floor !== at[i]) ?? at[i] + 1) > at[i] : true),
    }));
    const end = ({ stop: { purpose } }: { stop: CriticalStop }) => (purpose === 'gate hall' ? -1 : purpose === 'crown room' ? 1 : 0);
    placed.sort((x, y) => x.floor - y.floor || end(x) - end(y) || (x.isGoingUp && y.isGoingUp ? x.i - y.i : y.i - x.i));
    const rooms = placed.filter(({ stop }) => !FOUND.has(stop.purpose));
    const [startsAtGate, endsAtCrown] = [own.some(({ purpose }) => purpose === 'gate hall'), own.some(({ purpose }) => purpose === 'crown room')];
    const order = placed.filter(({ stop }) => !FOUND.has(stop.purpose) || stop.purpose === 'gate hall' || stop.purpose === 'crown room').map(({ stop }) => stop);
    const orderOf = (id: string) => order.findIndex((stop) => stop.id === id);
    const loops = ways.filter(({ from, to, second }) => second && orderOf(from) >= 0 && orderOf(to) >= 0).map(({ from, to }) => {
      const [before, after] = [orderOf(from), orderOf(to)].sort((x, y) => x - y).map((i) => order[i]);
      return { before: before.purpose === 'gate hall' ? null : before.id, after: after.purpose === 'crown room' ? null : after.id };
    });
    const [lowest, highest] = [Math.min(...at), Math.max(...at)];
    return { who, stops: rooms.map(({ stop, floor }) => ({ stop, floor })), from: lowest, to: highest, startsAtGate, isOverWall: own.some(({ purpose }) => purpose === 'wall-walk'), endsAtCrown, loops };
  });
}
