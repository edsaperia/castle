// The heist written first, from a seed: who goes where in which round, before there is a castle. The castle is then built
// round it (docs/CRITICAL_ROUTE.md), and `fromAnswer.ts` tells the plan from what the castle gave.
import type { ThingKind } from '../play/carry';
import { DEFAULT_RECIPE, readRecipe, type Captive, type GrandFeature, type LootChoice, type RecipeRequest } from '../recipe/recipe';
import type { Climb, CriticalPlace, CriticalWay, Height, StopPurpose, WayIn } from '../recipe/criticalRoute';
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

/** What a stop in each grand feature is for, how high it may be and what there may be to take there, the likeliest first, and the least that the feature is. */
const GRAND: Record<Exclude<GrandFeature, 'none'>, { purpose: StopPurpose; heights: readonly Height[]; things: readonly ThingKind[]; least?: CriticalPlace['least'] }> = {
  'great hall': { purpose: 'great hall', heights: ['low', 'ground'], things: ['Salt cellar'], least: { squares: [3, 5], high: 2 } },
  'great tower': { purpose: 'bell tower', heights: ['low', 'ground'], things: ['Astrolabe', 'Jewelled book', 'Reliquary'], least: { squares: [3, 3], high: 4 } },
  cloister: { purpose: 'cloister', heights: ['ground'], things: ['Jewelled book', 'Reliquary', 'Golden king', 'Astrolabe', 'Silver ewer'] },
};

/**
 * The castle's grand feature as a place of the heist's: the room of one of its stops. That is the stop that is for it
 * already, or else the deepest at one of its heights. It has something to take that is nowhere else in the heist.
 */
function placeFor(is: Exclude<GrandFeature, 'none'>, stops: HeistStop[]): CriticalPlace {
  const { purpose, heights, least, things } = GRAND[is];
  const free = stops.filter((stop) => !stop.wayIn && stop.purpose !== 'dungeon' && stop.purpose !== 'crown room');
  const fits = free.filter(({ where: { height } }) => heights.includes(height));
  const stop = free.find((one) => one.purpose === purpose) ?? fits.at(-1) ?? free.at(-1)!;
  const thing = things.find((one) => stops.every((other) => other === stop || other.thing !== one)) ?? things[0];
  Object.assign(stop, { purpose, isOnly: true, thing, rank: 'must', where: { ...stop.where, height: heights.includes(stop.where.height) ? stop.where.height : heights[0] } });
  return { id: 'feature', is, by: [{ who: stop.who, at: stop.id }], where: { height: stop.where.height }, ...(least ? { least } : {}), rank: 'must' };
}

/**
 * What a heist asks of a castle, from its seed, for so many of the crew: their ways in, and up to three rounds of two or
 * three beats, dealt round them in turn, the fox first. Each round is deeper in than the last, and the crown is the last beat.
 * With somebody to be sprung, the first round ends at the jail, and whoever that is plays the first beat of the next.
 */
export function writeAsk(seed: number, crewSize: number = CREW_NAMES.length, roundsAsked: number = ROUNDS.length, loot: LootChoice = DEFAULT_RECIPE.loot, frees: Captive | null = null, feature: GrandFeature = 'none', hasClimbingTower = false): HeistAsk {
  const rounds = ROUNDS.slice(0, Math.max(1, roundsAsked));
  const rng = createRng((seed * 104_729) ^ 0x5a17);
  const crew = CREW_NAMES.slice(0, Math.max(1, crewSize));
  const turns = [crew[0], ...shuffled(crew.slice(1), rng)];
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
  const places = feature === 'none' ? [] : [placeFor(feature, stops)];
  const ways = crew.flatMap((who): CriticalWay[] => {
    const own = stops.filter((stop) => stop.who === who);
    return own.slice(1).map((to, i) => {
      const from = own[i];
      const floors = LEVELS.indexOf(to.where.height) - LEVELS.indexOf(from.where.height);
      const climb: Climb = from.wayIn === 'over the wall' ? 'down' : floors > 0 ? 'up' : floors < 0 ? 'down' : 'level';
      return { from: from.id, to: to.id, climb, mostRooms: [from, to].some(({ purpose }) => purpose === 'dungeon') ? MOST_TO_JAIL : climb === 'level' ? MOST_LEVEL : MOST_PER_FLOOR * Math.max(1, Math.abs(floors)), rank: to.rank };
    });
  });
  return { stops, ways, dungeon: true, ...(places.length ? { places } : {}), ...(frees ? { frees } : {}) };
}

/**
 * What takes the space that a heist's rooms need, where there is little: great towers inside two rings of walls, and
 * great arches as well over a river, which leaves the castle no ground floor in its middle. The figures are in docs/HEIST.md.
 */
function madeRoomIn(recipe: RecipeRequest): RecipeRequest {
  if (recipe.siteKind === 'river') return { ...recipe, greatTowers: 0, greatArches: 0, ...(recipe.stairwells ? {} : { magic: 0 }) };
  if (recipe.curtainWall === 'concentric') return { ...recipe, greatTowers: 0, ...(recipe.stairwells || recipe.greatArches ? {} : { magic: 0 }) };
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
  return { ...made, criticalRoute: writeAsk(seed, Math.min(CREW_NAMES.length, paths), recipe.rounds, recipe.loot, recipe.frees, recipe.grandFeature, (recipe.climbingTower ?? 'none') !== 'none') };
}
