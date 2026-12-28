// The critical route: the rooms and ways that a heist's plan uses, which a castle is built round (docs/CRITICAL_ROUTE.md).
// It is what the generator reads of a heist's ask, as plain data. The heist's own types (src/heist/ask.ts) fit these and
// may say more, such as what is to be picked up, which the generator leaves alone.

/** What a stop's room is for. `way` is any room that the route goes through, and `court` a court. A `wall-walk` and a `cellar` are where a way in leads, and the `dungeon` is where somebody is locked up. */
export const STOP_PURPOSES = [
  'gate hall', 'crown room', 'kitchen', 'chapel', 'library', 'great hall', 'stables', 'guard room', 'games room', 'study', 'bath room',
  'portrait gallery', 'best bedchamber', 'court', 'way', 'store room', 'wall-walk', 'cellar', 'dungeon', 'bell tower', 'cloister', 'mill', 'strongroom',
] as const;
export type StopPurpose = (typeof STOP_PURPOSES)[number];

/** How one of the crew gets into the castle, other than by the gate. */
export const WAYS_IN = ['over the wall', 'by a window', 'from above', 'in a chest', 'underneath'] as const;
export type WayIn = (typeof WAYS_IN)[number];

/** Whether the plan can do without it. */
export type Rank = 'must' | 'would like';
/** The ground floor, the lower or the higher half of the floors between, or the top floor. */
export type Height = 'ground' | 'low' | 'high' | 'top';
export type Climb = 'level' | 'up' | 'down';

/** A place that one of the crew goes to. Those of each, in this order, are their route. */
export interface CriticalStop {
  id: string;
  /** Whose stop it is. */
  who: string;
  purpose: StopPurpose;
  where: { height: Height; near?: 'gate' | 'crown' | 'the stop before' | 'the top of its height' | 'the foot of its height' };
  /** Where they get in, at the first stop of one who doesn't come by the gate. It says what the room is, but for one from above or by a window. */
  wayIn?: WayIn;
  /** The round of the heist it is played in, from 1. After each, the whole crew leaves or goes on (Ed, 2026-12-27). A way in is before the first, and has none. */
  round?: number;
  /** Whether no other room of the castle may be the same. */
  isOnly?: boolean;
  rank: Rank;
}

const ROOM_OF: Record<WayIn, StopPurpose | null> = { 'over the wall': 'wall-walk', 'by a window': null, 'from above': null, 'in a chest': 'store room', underneath: 'cellar' };

/** The same ask with what each way in means for its stop's room. */
export const withWaysIn = ({ stops, ways, dungeon, places }: CriticalRoute): CriticalRoute => ({
  ways, ...(places ? { places } : {}), ...(dungeon ? { dungeon } : {}), stops: stops.map((stop) => (stop.wayIn && ROOM_OF[stop.wayIn] ? { ...stop, purpose: ROOM_OF[stop.wayIn]! } : stop)),
});

/**
 * How a stretch of a way is gone along (#273): on foot, or crept (round a room, behind a guard), balanced (along a beam or a
 * ledge), climbed, crawled (in a pipe or a crack), forced (through what has to be broken or shoved), or over the roofs.
 */
export const WAY_KINDS = ['walked', 'crept', 'balanced', 'climbed', 'crawled', 'forced', 'over'] as const;
export type WayKind = (typeof WAY_KINDS)[number];
/** Those that take a passage of their own: all but walking. */
export type PassageKind = Exclude<WayKind, 'walked'>;

/** The way from a stop to the same one's next. */
export interface CriticalWay {
  from: string;
  to: string;
  climb: Climb;
  /** At most so many things are passed between the two: rooms, stairs and stretches of corridor. */
  mostRooms: number;
  rank: Rank;
  /** Kinds of stretches that it is to have besides walking, in the order they come. Only a wish: what the castle has no passage for is walked. */
  kinds?: readonly PassageKind[];
  /** Whether it is to lead over a high bridge. Only a wish, and the first that is given up. */
  hasBridge?: true;
  /** Another way, which shares no room with the first. */
  second?: { climb: Climb; mostRooms: number; rank: Rank };
}

/** What a place can be asked for as: a room where the ways of two of the crew cross, a castle's own grand feature (#213), or the mill of one by a river, with a wall on the water. */
export const PLACE_KINDS = ['crossing', 'great hall', 'great tower', 'cloister', 'stairwell', 'hall over water', 'great kitchen', 'mill'] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];

/** One of the crew at a place: their own stop is there, or their way from one of their stops to the next leads through it. */
export type PlaceUse = { who: string; at: string } | { who: string; from: string; to: string };

/**
 * A place that the heist asks for by what it is, and that its stops and ways are then at. It is given only if all of `by`
 * is: a place that somebody's way goes round is no use to them. It names no minigame: the castle says what it offers.
 */
export interface CriticalPlace {
  id: string;
  is: PlaceKind;
  /** Who comes there, in the order that they do. */
  by: readonly PlaceUse[];
  where: { height: Height };
  /** The least it has to offer: a floor of so many tilted squares by so many, joined by arches; how many floors high; and whether another way looks down into it. */
  least?: { squares?: readonly [number, number]; high?: number; isOverlooked?: boolean };
  /** What a puzzle there would like besides, as far as there is space: so many of its squares off everybody's way, to put things aside in; and squares that nothing stands on. */
  wants?: { aside?: number; isClear?: boolean };
  /** Whose own room, a floor above, is to look down into it from a gallery. Only a wish: the place is given without. */
  overlookedBy?: string;
  rank: Rank;
}

export interface CriticalRoute {
  /** Whether the castle is to have a dungeon, for whoever is caught, though it is on nobody's route. One that is a stop is there besides. */
  dungeon?: boolean;
  stops: readonly CriticalStop[];
  ways: readonly CriticalWay[];
  /** Left out, the castle is the same as before there were any. */
  places?: readonly CriticalPlace[];
}

/** Why a critical route can't be read. What only can't be given is no reason: that is left out, and the castle says so. */
export function criticalRefusals(route: unknown): string[] {
  if (route === null) return [];
  const { stops, ways } = route as CriticalRoute;
  if (!Array.isArray(stops) || !Array.isArray(ways)) return ['A critical route needs a list of stops and a list of ways.'];
  const refusals: string[] = [];
  const byId = new Map<string, CriticalStop>();
  for (const stop of stops as CriticalStop[]) {
    if (byId.has(stop.id)) refusals.push(`Two stops of the critical route are called "${stop.id}".`);
    byId.set(stop.id, stop);
    if (!STOP_PURPOSES.includes(stop.purpose)) refusals.push(`The critical route's stop "${stop.id}" is for "${stop.purpose}", which no room is.`);
    if (stop.wayIn !== undefined && !WAYS_IN.includes(stop.wayIn)) refusals.push(`The critical route's stop "${stop.id}" is come in to "${stop.wayIn}", which is no way in.`);
    if (!['ground', 'low', 'high', 'top'].includes(stop.where?.height)) refusals.push(`The critical route's stop "${stop.id}" has no height: "ground", "low", "high" or "top".`);
  }
  const last = new Map<string, number>();
  for (const { id, who, round } of stops as CriticalStop[]) {
    if (round === undefined) continue;
    if (!Number.isInteger(round) || round < 1) refusals.push(`The critical route's stop "${id}" is in round ${round}. Rounds are 1, 2, 3 and so on.`);
    else if (round < (last.get(who) ?? 1)) refusals.push(`The critical route's stop "${id}" is in round ${round}, after one of round ${last.get(who)}.`);
    else last.set(who, round);
  }
  for (const { from, to, kinds = [] } of ways as CriticalWay[]) {
    for (const kind of kinds) if ((kind as WayKind) === 'walked' || !WAY_KINDS.includes(kind)) refusals.push(`The critical route's way from "${from}" to "${to}" has a stretch that is "${kind}", which is no kind of passage.`);
    const [one, other] = [byId.get(from), byId.get(to)];
    if (!one || !other) refusals.push(`The critical route has a way from "${from}" to "${to}", and one of them is no stop.`);
    else if (one.who !== other.who) refusals.push(`The critical route has a way from "${from}" to "${to}", which are stops of two of the crew.`);
  }
  const { places = [] } = route as CriticalRoute;
  if (!Array.isArray(places)) return [...refusals, 'The places of a critical route are a list.'];
  const called = new Set<string>();
  for (const { id, is, by, where, least, overlookedBy, wants } of places as CriticalPlace[]) {
    const refuse = (why: string) => refusals.push(`The critical route's place "${id}" ${why}.`);
    if (called.has(id)) refusals.push(`Two places of the critical route are called "${id}".`);
    called.add(id);
    if (!PLACE_KINDS.includes(is)) refuse(`is a "${is}", which no place is`);
    if (!['ground', 'low', 'high', 'top'].includes(where?.height)) refuse('has no height: "ground", "low", "high" or "top"');
    if (!Array.isArray(by) || !by.length) refuse('has nobody who comes there');
    else for (const use of by as PlaceUse[]) {
      if ('at' in use) {
        if (byId.get(use.at)?.who !== use.who) refuse(`is to have ${use.who}'s stop "${use.at}", and there is none`);
      } else if (byId.get(use.from)?.who !== use.who || !(ways as CriticalWay[]).some(({ from, to }) => from === use.from && to === use.to)) refuse(`is on ${use.who}'s way from "${use.from}" to "${use.to}", and there is none`);
    }
    if (is === 'crossing' && Array.isArray(by) && new Set(by.map(({ who }) => who)).size < 2) refuse('is a crossing, which takes two of the crew');
    if (overlookedBy !== undefined && !(stops as CriticalStop[]).some(({ who }) => who === overlookedBy)) refuse(`is to be looked down into by ${overlookedBy}, who has no stops`);
    if (wants?.aside !== undefined && (!Number.isInteger(wants.aside) || wants.aside < 1)) refuse('wants squares off the ways that are no whole number of them');
    const sides = [...(least?.squares ?? [1, 1]), least?.high ?? 1];
    if (sides.length !== 3 || sides.some((side) => !Number.isInteger(side) || side < 1)) refuse('asks for less than nothing: its squares are two whole numbers, and its height is one');
  }
  return refusals;
}
