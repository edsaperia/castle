// The heist written first, from a seed: who goes where in which round, before there is a castle. The castle is then built
// round it (docs/CRITICAL_ROUTE.md), and `fromAnswer.ts` tells the plan from what the castle gave.
import type { ThingKind } from '../play/carry';
import { DEFAULT_RECIPE, readRecipe, type Captive, type GrandFeature, type LootChoice, type RecipeRequest } from '../recipe/recipe';
import type { Climb, CriticalPlace, CriticalWay, PlaceUse, Height, StopPurpose, WayIn } from '../recipe/criticalRoute';
import { createRng } from '../rng';
import { CREW_NAMES, type CrewName, type HeistAsk, type HeistStop } from './ask';
import { ROUNDS } from './measures';

/** How each of the crew gets in (#94): the fox climbs, the mouse hides in a chest, the bat flies and the dachshund digs. */
const WAY_IN: Record<CrewName, { wayIn: WayIn; purpose: StopPurpose; height: Height }> = {
  fox: { wayIn: 'by a window', purpose: 'way', height: 'high' },
  mouse: { wayIn: 'in a chest', purpose: 'store room', height: 'ground' },
  bat: { wayIn: 'from above', purpose: 'way', height: 'high' },
  dachshund: { wayIn: 'underneath', purpose: 'cellar', height: 'ground' },
};

const LEVELS: readonly Height[] = ['ground', 'low', 'high', 'top'];
/** Work is done on the ground floor, and nobody sleeps or baths there. The rest can be on any. */
const ONLY_ON: Partial<Record<StopPurpose, readonly Height[]>> = {
  kitchen: ['ground'], stables: ['ground'], 'bath room': ['low', 'high'], 'best bedchamber': ['low', 'high'],
};
/** What can be picked up in a room, as places.ts finds it there. */
const THINGS: Partial<Record<StopPurpose, ThingKind>> = {
  kitchen: 'Silver ewer', 'great hall': 'Salt cellar',
  chapel: 'Reliquary', library: 'Jewelled book', 'games room': 'Golden king',
  study: 'Astrolabe', 'bath room': 'Scent bottle', 'best bedchamber': 'Jewel casket',
};
/** The share of the rooms with something to pick up where it is asked for. */
const PICKED = 0.7;

/** Things passed at most between two stops on one floor, for each floor climbed, and from the wall, as castles can give them (#106). */
const MOST_LEVEL = 8;
const MOST_PER_FLOOR = 13;
/** To the jail and from it, which is wherever the castle has it. */
const MOST_TO_JAIL = 24;

function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const own = [...items];
  for (let i = own.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [own[i], own[j]] = [own[j], own[i]];
  }
  return own;
}

/** Nobody goes home from a round with empty paws: if chance gave it nothing to take, a room that can have something does, or else `another` room in place of one that can't. */
function putSomethingIn(round: HeistStop[], another: (stop: HeistStop) => StopPurpose | undefined) {
  if (round.some(({ thing }) => thing)) return;
  const able = round.find(({ purpose }) => THINGS[purpose]);
  if (able) able.thing = THINGS[able.purpose];
  else for (const stop of round) {
    const purpose = another(stop);
    if (!purpose) continue;
    Object.assign(stop, { purpose, isOnly: true, thing: THINGS[purpose] });
    return;
  }
}

/** The features that are a room of somebody's stop. The other, a stairwell, is on a way between two stops. */
type RoomFeature = Exclude<GrandFeature, 'none' | 'stairwell'>;

/** What a stop in each grand feature is for, how high it may be and what there may be to take there, the likeliest first, and the least that the feature is. */
const GRAND: Record<RoomFeature, { purpose: StopPurpose; heights: readonly Height[]; things: readonly ThingKind[]; least?: CriticalPlace['least'] }> = {
  'great hall': { purpose: 'great hall', heights: ['low', 'ground'], things: ['Salt cellar'], least: { squares: [3, 5], high: 2 } },
  'great tower': { purpose: 'bell tower', heights: ['low', 'ground'], things: ['Astrolabe', 'Jewelled book', 'Reliquary'], least: { squares: [3, 3], high: 4 } },
  'great kitchen': { purpose: 'kitchen', heights: ['ground'], things: ['Silver ewer'], least: { squares: [2, 3] } },
  cloister: { purpose: 'cloister', heights: ['ground'], things: ['Jewelled book', 'Reliquary', 'Golden king', 'Astrolabe', 'Silver ewer'] },
};

/**
 * The castle's grand feature as a place of the heist's: the room of one of its stops. That is the stop that is for it
 * already, or else the deepest at one of its heights. It has something to take that is nowhere else in the heist.
 */
function placeFor(is: RoomFeature, stops: HeistStop[]): CriticalPlace {
  const { purpose, heights, least, things } = GRAND[is];
  const free = stops.filter((stop) => !stop.wayIn && stop.purpose !== 'dungeon' && stop.purpose !== 'crown room');
  const fits = free.filter(({ where: { height } }) => heights.includes(height));
  const stop = free.find((one) => one.purpose === purpose) ?? fits.at(-1) ?? free.at(-1)!;
  const thing = things.find((one) => stops.every((other) => other === stop || other.thing !== one)) ?? things[0];
  Object.assign(stop, { purpose, isOnly: true, thing, rank: 'must', where: { ...stop.where, height: heights.includes(stop.where.height) ? stop.where.height : heights[0] } });
  return { id: 'feature', is, by: [{ who: stop.who, at: stop.id }], where: { height: stop.where.height }, ...(least ? { least } : {}), rank: 'must' };
}

/** Stops that are on nobody's path through the castle (`src/topology/criticalStops.ts`), so that the way from them may take other stairs than the path's. */
const OFF_PATH: ReadonlySet<StopPurpose> = new Set(['dungeon', 'cellar', 'way', 'cloister']);

const level = ({ where }: HeistStop) => LEVELS.indexOf(where.height);
const [LOW, HIGH] = [LEVELS.indexOf('low'), LEVELS.indexOf('high')];
/** Whether the way between two stops goes past a floor or more: up from a low floor to a high one, or down from a high one to the ground. */
const isDeep = (from: HeistStop, to: HeistStop) => (level(from) <= LOW && level(to) >= HIGH) || (level(from) >= HIGH && level(to) === 0);

/**
 * The castle's open stairwell as a place of the heist's: on the way of one of the crew who climbs past a floor or more
 * between two of their stops, or goes down so far; the longest such way, and rather a late one. Where nobody does,
 * somebody who is low down has their next stop high up.
 */
function stairwellFor(stops: HeistStop[]): CriticalPlace {
  // Whoever begins a later round goes on from where the last one ended, and not from their own stop (`fromAnswer.ts`).
  const startsRound = ({ id, round = 1 }: HeistStop) => round > 1 && stops.find((stop) => stop.round === round)!.id === id;
  const legs = () => CREW_NAMES.flatMap((who) => {
    const own = stops.filter((stop) => stop.who === who);
    return own.slice(1).map((to, i) => ({ who, from: own[i], to, isOnPath: !OFF_PATH.has(own[i].purpose), levels: Math.abs(level(to) - level(own[i])),
      isDeep: isDeep(own[i], to) }));
  }).filter(({ to }) => !startsRound(to) && !OFF_PATH.has(to.purpose));
  const longest = () => legs().sort((a, b) => Number(b.isDeep) - Number(a.isDeep) || Number(b.isOnPath) - Number(a.isOnPath) || b.levels - a.levels || stops.indexOf(b.to) - stops.indexOf(a.to))[0];
  if (!longest().isDeep || !longest().isOnPath) {
    const able = legs().filter(({ from, to }) => level(from) <= LOW && to.purpose !== 'crown room' && (ONLY_ON[to.purpose]?.includes('high') ?? true));
    const one = able.filter(({ isOnPath }) => isOnPath).at(-1) ?? (longest().isDeep ? undefined : able.at(-1));
    if (one) one.to.where = { ...one.to.where, height: 'high' };
  }
  const { who, from, to } = longest();
  // The deeper it is, the better: from a low floor to the highest of the high ones.
  if (to.where.height === 'high' && level(from) <= LOW) to.where = { height: 'high', near: 'the top of its height' };
  if (from.where.height === 'low' && !from.wayIn && level(to) >= HIGH) from.where = { height: 'low', near: 'the foot of its height' };
  return { id: 'feature', is: 'stairwell', by: [{ who, from: from.id, to: to.id }], where: { height: LEVELS[Math.min(level(from), level(to))] }, least: { high: 3 }, rank: 'must' };
}

/**
 * What a heist asks of a castle, from its seed, for so many of the crew: their ways in, and up to three rounds of two or
 * three beats, dealt round them in turn, the fox first. Each round is deeper in than the last, and the crown is the last beat.
 * With somebody to be sprung, the first round ends at the jail, and whoever that is plays the first beat of the next.
 */
export function writeAsk(seed: number, crewSize: number = CREW_NAMES.length, roundsAsked: number = ROUNDS.length, loot: LootChoice = DEFAULT_RECIPE.loot, frees: Captive | null = null, crossings = 0, feature: GrandFeature = 'none', hasClimbingTower = false): HeistAsk {
  const own = askIn(null, seed, crewSize, roundsAsked, loot, frees, crossings, feature, hasClimbingTower);
  // With somebody to cross, another order of turns than the one rolled, if that has Dog and another of them stop in one room.
  // And with an open stairwell to come through, one that has somebody on their path go far enough up or down.
  const isWanted = (ask: HeistAsk) => (!crossings || isForWorker(ask)) && (feature !== 'stairwell' || isUpStairwell(ask));
  if (isWanted(own)) return own;
  return ordersOf(CREW_NAMES.slice(1, Math.max(1, crewSize))).map((order) => askIn(order, seed, crewSize, roundsAsked, loot, frees, crossings, feature, hasClimbingTower)).find(isWanted) ?? own;
}

/** Whether the way through its stairwell is a deep one, from a stop that is on somebody's path. */
function isUpStairwell({ stops, places }: HeistAsk): boolean {
  const use = places?.find(({ is }) => is === 'stairwell')?.by[0];
  if (!use || !('from' in use)) return false;
  const [from, to] = [use.from, use.to].map((id) => stops.find((stop) => stop.id === id)!);
  return !OFF_PATH.has(from.purpose) && isDeep(from, to);
}

/** Whether its first crossing is a room where Dog stops, and then another. */
const isForWorker = ({ places }: HeistAsk) => places?.[0]?.by[0].who === WORKERS[0] && 'at' in places[0].by[1];

const ordersOf = <T,>(items: readonly T[]): T[][] => (items.length ? items.flatMap((one, i) => ordersOf([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [one, ...rest])) : [[]]);

/** The ask with the turns after the first of them in an order, or as they are rolled. */
function askIn(order: readonly CrewName[] | null, seed: number, crewSize: number, roundsAsked: number, loot: LootChoice, frees: Captive | null, crossings: number, feature: GrandFeature, hasClimbingTower: boolean): HeistAsk {
  const rounds = ROUNDS.slice(0, Math.max(1, roundsAsked));
  const rng = createRng((seed * 104_729) ^ 0x5a17);
  const crew = CREW_NAMES.slice(0, Math.max(1, crewSize));
  const rolled = shuffled(crew.slice(1), rng);
  const turns = [crew[0], ...(order ?? rolled)];
  const stops: HeistStop[] = crew.map((who, i) => {
    const { wayIn, purpose, height } = WAY_IN[who];
    // The secret passage is found once the castle is done, and the window to climb to as it is dressed: no other try is made for them.
    return { id: `s${i + 1}`, who, wayIn, purpose, where: { height }, rank: wayIn === 'underneath' || wayIn === 'by a window' ? 'would like' : 'must' };
  });
  const left = new Set(ROUNDS.flatMap(({ rooms }) => shuffled(rooms, rng)));
  let turn = 0;
  rounds.forEach(({ beats: [least, most], height: own, rooms }, i) => {
    const count = least + Math.floor(rng() * (most - least + 1));
    for (let k = 0; k < count; k++) {
      const who = turns[turn++ % turns.length];
      const id = `s${stops.length + 1}`;
      const round = i + 1;
      if (round === rounds.length && k === count - 1) {
        stops.push({ id, who, round, purpose: 'crown room', where: { height: 'top', near: 'crown' }, isOnly: true, thing: 'Crown', rank: 'must' });
        break;
      }
      // Whoever came in high up stays there: for them deeper is only nearer the crown.
      const height = LEVELS.indexOf(WAY_IN[who].height) > LEVELS.indexOf(own) ? WAY_IN[who].height : own;
      const fits = (purpose: StopPurpose) => ONLY_ON[purpose]?.includes(height) ?? true;
      const purpose = [...left].find((one) => rooms.includes(one) && fits(one)) ?? [...left].find(fits) ?? 'way';
      left.delete(purpose);
      const thing = THINGS[purpose] && rng() < PICKED ? THINGS[purpose] : undefined;
      stops.push({ id, who, round, purpose, where: { height, near: 'the stop before' }, isOnly: purpose !== 'way', ...(thing ? { thing } : {}), rank: 'would like' });
    }
    const played = stops.filter((stop) => stop.round === i + 1);
    if (frees && i === 0) {
      const last = played.pop()!;
      left.add(last.purpose);
      delete last.thing;
      Object.assign(last, { purpose: 'dungeon', isOnly: true, rank: 'must' });
    }
    if (frees && i === 1 && played.length > 1) played[0].playedBy = frees;
    putSomethingIn(played, (stop) => {
      // Another room makes another castle, so where it is not asked for, the castles of heists with every round stay as they were.
      if (rounds.length === ROUNDS.length && loot === 'chance') return undefined;
      const other = [...left].find((one) => rooms.includes(one) && THINGS[one] && (ONLY_ON[one]?.includes(stop.where.height) ?? true));
      if (other) left.delete(other);
      return other;
    });
  });
  // From the climbing tower one comes down to the wall-walk. The first stop is on that floor, and not up another stair.
  const first = stops.find(({ who, wayIn }) => who === 'fox' && !wayIn);
  if (hasClimbingTower && first?.where.height === 'high') first.where = { ...first.where, height: 'low' };
  const features = feature === 'none' ? [] : [feature === 'stairwell' ? stairwellFor(stops) : placeFor(feature, stops)];
  const ways = crew.flatMap((who): CriticalWay[] => {
    const own = stops.filter((stop) => stop.who === who);
    return own.slice(1).map((to, i) => {
      const from = own[i];
      const floors = LEVELS.indexOf(to.where.height) - LEVELS.indexOf(from.where.height);
      const climb: Climb = from.wayIn === 'over the wall' ? 'down' : floors > 0 ? 'up' : floors < 0 ? 'down' : 'level';
      return { from: from.id, to: to.id, climb, mostRooms: [from, to].some(({ purpose }) => purpose === 'dungeon') ? MOST_TO_JAIL : climb === 'level' ? MOST_LEVEL : MOST_PER_FLOOR * Math.max(1, Math.abs(floors)), rank: to.rank };
    });
  });
  const places = [...crossingsIn(stops, ways, crossings, features.flatMap(({ by }) => by.flatMap((use) => ('at' in use ? [use.at] : [])))), ...features];
  // The room that they come through is one thing more on their way, and so may be a corridor to it.
  const isThrough = ({ from, to }: CriticalWay) => places.some(({ by }) => by.some((use) => 'from' in use && use.from === from && use.to === to));
  return { stops, ways: ways.map((way) => (isThrough(way) ? { ...way, mostRooms: way.mostRooms + 2 } : way)), dungeon: true, ...(places.length ? { places } : {}), ...(frees ? { frees } : {}) };
}

/** Whose work is for whoever comes after, and who comes: the first of these before the next. */
const WORKERS: readonly CrewName[] = ['dachshund', 'fox', 'mouse', 'bat'];
const COMERS: readonly CrewName[] = ['mouse', 'bat', 'fox', 'dachshund'];
/** Rooms that nobody goes through on the way to another, or that are found on the finished castle. */
const NO_CROSSING: ReadonlySet<StopPurpose> = new Set(['chapel', 'bath room', 'best bedchamber', 'way', 'crown room', 'dungeon']);

/**
 * Rooms where one of the crew has a beat and another comes through on a later one (#94, "A"): Dog's first, for what Dog
 * moves is in somebody's way. Not where the castle's grand feature is `taken`. Only where the other's way goes over the same heights, and no more than one for each pair of them.
 */
function crossingsIn(stops: readonly HeistStop[], ways: readonly CriticalWay[], most: number, taken: readonly string[]): CriticalPlace[] {
  const places: CriticalPlace[] = [];
  const height = (id: string) => LEVELS.indexOf(stops.find((stop) => stop.id === id)!.where.height);
  const [used, met] = [new Set<string>(taken), new Set<string>()];
  // Only who comes second takes anything there. What a round has to give is not lost for it: in one round the two change rooms, if the first's was the one with something.
  const isSpare = (stop: HeistStop) => !stop.thing || stops.some((other) => other !== stop && other.round === stop.round && other.thing);
  const swapped = (stop: HeistStop, other: HeistStop) => {
    if (!stop.thing || other.thing || stop.round !== other.round) return;
    const [first, second] = [stop, other].map(({ purpose, isOnly, thing }) => ({ purpose, isOnly, thing }));
    Object.assign(stop, second);
    Object.assign(other, first);
    delete stop.thing;
  };
  const canBeAt = (stop: HeistStop) => !stop.wayIn && !stop.playedBy && !NO_CROSSING.has(stop.purpose) && !used.has(stop.id);
  const add = (stop: HeistStop, use: PlaceUse) => {
    places.push({ id: `p${places.length + 1}`, is: 'crossing', by: [{ who: stop.who, at: stop.id }, use], where: { height: stop.where.height }, least: { squares: [3, 3] }, rank: 'would like' });
    used.add(stop.id);
    if ('at' in use) used.add(use.at);
    met.add([stop.who, use.who].sort().join());
  };
  const later = (stop: HeistStop) => stops.slice(stops.indexOf(stop) + 1);
  for (const who of WORKERS) for (const isShared of [true, false]) for (const comer of COMERS) for (const stop of stops) {
    if (places.length >= most || stop.who !== who || comer === who || met.has([who, comer].sort().join())) continue;
    if (isShared) {
      // One room for a stop of each, which makes nothing longer for the second of them: they come to where the first has been.
      // It is the second's room, so the first's can have been any but one that is found on the finished castle.
      if (stop.wayIn || stop.playedBy || used.has(stop.id) || ['way', 'crown room', 'dungeon'].includes(stop.purpose)) continue;
      const other = later(stop).find((one) => one.who === comer && canBeAt(one) && one.where.height === stop.where.height && (isSpare(stop) || (one.round === stop.round && !NO_CROSSING.has(stop.purpose))));
      if (!other) continue;
      if (!isSpare(stop)) swapped(stop, other);
      delete stop.thing;
      add(stop, { who: comer, at: other.id });
      continue;
    }
    if (!canBeAt(stop)) continue;
    // Else a room of the first's that the way of the second leads through.
    const at = LEVELS.indexOf(stop.where.height);
    const way = ways.find(({ from, to }) => later(stop).some((one) => one.id === to && one.who === comer)
      && Math.min(height(from), height(to)) <= at && Math.max(height(from), height(to)) >= at && ![from, to].some((id) => stops.find((one) => one.id === id)!.purpose === 'dungeon'));
    if (way) add(stop, { who: comer, from: way.from, to: way.to });
  }
  return places;
}

/**
 * What takes the space that a heist's rooms need, where there is little: great towers inside two rings of walls, and
 * great arches as well over a river, which leaves the castle no ground floor in its middle. The figures are in docs/HEIST.md.
 */
function madeRoomIn(recipe: RecipeRequest): RecipeRequest {
  if (recipe.siteKind === 'river') return { ...recipe, greatTowers: 0, greatArches: 0, ...(recipe.stairwells ? {} : { magic: 0 }) };
  // A castle with a grand feature is a set piece: its recipe says what it is to have, and has been tried.
  if (recipe.curtainWall === 'concentric' && (recipe.grandFeature ?? 'none') === 'none') return { ...recipe, greatTowers: 0, ...(recipe.stairwells || recipe.greatArches ? {} : { magic: 0 }) };
  return recipe;
}

/**
 * The recipe of a castle for the heist of a seed: the same castle that was asked for, but built round the heist. A castle
 * that is the same all round its middle has no path for one of the crew alone, so its symmetry holds for its outline only.
 */
export function heistRecipe(recipe: RecipeRequest, seed: number): RecipeRequest {
  const paths = recipe.pathsToTopRoom ?? DEFAULT_RECIPE.pathsToTopRoom;
  const free: RecipeRequest = (recipe.symmetry ?? DEFAULT_RECIPE.symmetry) === 'none' ? recipe : { ...recipe, symmetryDegree: 'outline' };
  // What can't be had together stays as it was asked for.
  const made = [madeRoomIn(free), free, recipe].find((one) => readRecipe(one).ok) ?? recipe;
  return { ...made, criticalRoute: writeAsk(seed, Math.min(CREW_NAMES.length, paths), recipe.rounds, recipe.loot, recipe.frees, recipe.crossings, recipe.grandFeature, (recipe.climbingTower ?? 'none') !== 'none') };
}
