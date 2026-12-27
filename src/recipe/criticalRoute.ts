// The critical route: the rooms and ways that a heist's plan uses, which a castle is built round (docs/CRITICAL_ROUTE.md).
// It is what the generator reads of a heist's ask, as plain data. The heist's own types (src/heist/ask.ts) fit these and
// may say more, such as what is to be picked up, which the generator leaves alone.

/** What a stop's room is for. `way` is any room that the route goes through, and `court` a court. The last three are where a way in leads. */
export const STOP_PURPOSES = [
  'gate hall', 'crown room', 'kitchen', 'chapel', 'library', 'great hall', 'stables', 'guard room', 'games room', 'study', 'bath room',
  'portrait gallery', 'best bedchamber', 'court', 'way', 'store room', 'wall-walk', 'cellar',
] as const;
export type StopPurpose = (typeof STOP_PURPOSES)[number];

/** How one of the crew gets into the castle, other than by the gate. */
export const WAYS_IN = ['over the wall', 'from above', 'in a chest', 'underneath'] as const;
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
  where: { height: Height; near?: 'gate' | 'crown' | 'the stop before' };
  /** Where they get in, at the first stop of one who doesn't come by the gate. It says what the room is, but for one from above. */
  wayIn?: WayIn;
  /** Whether no other room of the castle may be the same. */
  isOnly?: boolean;
  rank: Rank;
}

const ROOM_OF: Record<WayIn, StopPurpose | null> = { 'over the wall': 'wall-walk', 'from above': null, 'in a chest': 'store room', underneath: 'cellar' };

/** The same ask with what each way in means for its stop's room. */
export const withWaysIn = ({ stops, ways }: CriticalRoute): CriticalRoute => ({
  ways, stops: stops.map((stop) => (stop.wayIn && ROOM_OF[stop.wayIn] ? { ...stop, purpose: ROOM_OF[stop.wayIn]! } : stop)),
});

/** The way from a stop to the same one's next. */
export interface CriticalWay {
  from: string;
  to: string;
  climb: Climb;
  /** At most so many things are passed between the two: rooms, stairs and stretches of corridor. */
  mostRooms: number;
  rank: Rank;
  /** Another way, which shares no room with the first. */
  second?: { climb: Climb; mostRooms: number; rank: Rank };
}

export interface CriticalRoute {
  stops: readonly CriticalStop[];
  ways: readonly CriticalWay[];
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
  for (const { from, to } of ways as CriticalWay[]) {
    const [one, other] = [byId.get(from), byId.get(to)];
    if (!one || !other) refusals.push(`The critical route has a way from "${from}" to "${to}", and one of them is no stop.`);
    else if (one.who !== other.who) refusals.push(`The critical route has a way from "${from}" to "${to}", which are stops of two of the crew.`);
  }
  return refusals;
}
