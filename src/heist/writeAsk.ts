// The heist written first, from a seed: who goes where in which round, before there is a castle. The castle is then built
// round it (docs/CRITICAL_ROUTE.md), and `fromAnswer.ts` tells the plan from what the castle gave.
import type { ThingKind } from '../play/carry';
import { DEFAULT_RECIPE, hasClock, isVaultInHeists, readRecipe, type Captive, type GrandFeature, type LootChoice, type RecipeRequest, type VaultInHeists } from '../recipe/recipe';
import type { Climb, CriticalPlace, CriticalWay, PlaceUse, Height, PassageKind, StopPurpose, WayIn } from '../recipe/criticalRoute';
import { createRng } from '../rng';
import { CREW_NAMES, type CrewName, type HeistAsk, type HeistStop } from './ask';
import { dealLoot } from './loot';
import { ROUNDS } from './measures';
import { withOwnWays } from './ways';

/** How each of the crew gets in (#94): the fox climbs, the mouse hides in a chest, the bat flies and the dachshund digs. */
const WAY_IN: Record<CrewName, { wayIn: WayIn; purpose: StopPurpose; height: Height }> = {
  fox: { wayIn: 'by a window', purpose: 'way', height: 'high' },
  mouse: { wayIn: 'in a chest', purpose: 'store room', height: 'ground' },
  bat: { wayIn: 'from above', purpose: 'way', height: 'high' },
  dachshund: { wayIn: 'underneath', purpose: 'cellar', height: 'ground' },
};

/** The kinds of ways that each has of their own where the castle can have one (docs/WAYS.md): a wish, and no castle is passed over for it. */
const OWN_WAYS: Partial<Record<CrewName, readonly PassageKind[]>> = { fox: ['balanced'] };

const LEVELS: readonly Height[] = ['ground', 'low', 'high', 'top'];
/** Work is done on the ground floor, and nobody sleeps or baths there. The rest can be on any. */
const ONLY_ON: Partial<Record<StopPurpose, readonly Height[]>> = {
  kitchen: ['ground'], stables: ['ground'], mill: ['ground'], 'bath room': ['low', 'high'], 'best bedchamber': ['low', 'high'],
};
/** The sort of thing that can be picked up in a room, as places.ts finds it there. What it is, is the castle's own (`dealLoot` in loot.ts), and so is the great prize that the crown stands for here. */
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

/** Who walks in the gate's great wheel. */
const WHEELER: CrewName = 'dachshund';
/** Where the first stop of each round is in a short heist with a great kitchen. */
const KITCHEN_STORY: readonly StopPurpose[] = ['great hall', 'kitchen'];
/** Stops whose room is not to be another. */
const SET: ReadonlySet<StopPurpose> = new Set(['dungeon', 'crown room', 'gate hall', 'strongroom']);

/** The features that are a room of somebody's stop. The other, a stairwell, is on a way between two stops. */
type RoomFeature = Exclude<GrandFeature, 'none' | 'stairwell'>;

/** Who mends a clock that has stopped. */
const MENDER: CrewName = 'mouse';
/**
 * The vaults that a castle is asked to have its last stop in. The family's is not: Foxhall is asked for its crown room as
 * ever, so that it is the same castle, and its heist is turned to the vault as it is told (`toFamilysVault`, vaultStop.ts).
 */
type VaultAsked = Exclude<VaultInHeists, 'family'>;
/** Who sets going what opens a vault: the clock is hers, and the mill is Dog's to stop. */
const OPENERS: Readonly<Record<VaultAsked, CrewName>> = { clock: MENDER, mill: 'dachshund' };

/** What a stop in each grand feature is for, how high it may be and what there may be to take there, the likeliest first, and the least that the feature is. */
const GRAND: Record<RoomFeature, { purpose: StopPurpose; heights: readonly Height[]; things: readonly ThingKind[]; least?: CriticalPlace['least'] }> = {
  'great hall': { purpose: 'great hall', heights: ['low', 'ground'], things: ['Salt cellar'], least: { high: 2 } },
  // On the lowest floor that there is over a river.
  'hall over water': { purpose: 'great hall', heights: ['low'], things: ['Salt cellar'], least: { high: 2 } },
  'great tower': { purpose: 'bell tower', heights: ['low', 'ground'], things: ['Astrolabe', 'Jewelled book', 'Reliquary'], least: { high: 4 } },
  'great kitchen': { purpose: 'kitchen', heights: ['ground'], things: ['Silver ewer'] },
  cloister: { purpose: 'cloister', heights: ['ground'], things: ['Jewelled book', 'Reliquary', 'Golden king', 'Astrolabe', 'Silver ewer'] },
};

/**
 * The castle's grand feature as a place of the heist's: the room of one of its stops. That is the stop that is for it
 * already, or else the deepest at one of its heights, or a less deep one where so many are passed over for a crossing's sake. It has something to take that is nowhere else in the heist.
 * With a clock in it, that is Mouse's in the first round, a floor up from where she came in: she mends it, and it strikes for whoever goes past the guards later.
 */
function placeFor(is: RoomFeature, stops: HeistStop[], passedOver = 0, isToMend = false, hasMill = false): CriticalPlace {
  const { purpose, heights, least, things } = GRAND[is];
  // Dog has the mill, if there is one.
  const free = stops.filter((stop) => !stop.wayIn && !SET.has(stop.purpose) && !(hasMill && stop.who === 'dachshund'));
  const fits = free.filter(({ where: { height } }) => heights.includes(height));
  const mender = isToMend ? free.find(({ who, round }) => who === MENDER && round === 1) : undefined;
  const stop = free.find((one) => one.purpose === purpose) ?? mender ?? [...free.filter((one) => !fits.includes(one)), ...fits].at(-1 - passedOver) ?? free.at(-1)!;
  // Dog's own stop may have been for it: hers has what this one was for, for there is one such room.
  const hers = stops.find((one) => one !== stop && one.purpose === purpose);
  if (hers) {
    const canBe = ONLY_ON[stop.purpose]?.includes(hers.where.height) ?? true;
    Object.assign(hers, { purpose: canBe ? stop.purpose : 'way', isOnly: canBe && stop.isOnly });
    if (!canBe || !stop.thing) delete hers.thing;
    else hers.thing = stop.thing;
  }
  const thing = things.find((one) => stops.every((other) => other === stop || other.thing !== one)) ?? things[0];
  Object.assign(stop, { purpose, isOnly: true, thing, rank: 'must', where: { ...stop.where, height: stop !== mender && heights.includes(stop.where.height) ? stop.where.height : heights[0] } });
  return { id: 'feature', is, by: [{ who: stop.who, at: stop.id }], where: { height: stop.where.height }, ...(least ? { least } : {}), rank: 'must' };
}

/** What may lie on a mill's chest, the likeliest first. */
const AT_MILL: readonly ThingKind[] = ['Silver ewer', 'Salt cellar', 'Golden king', 'Astrolabe', 'Scent bottle'];

/**
 * The mill of a castle by a river: a stop of Dog's, who stops it, on the ground floor, which is no other place's. If hers
 * had something to take, or its round has no more than one thing besides, there is something on the chest there.
 */
function millFor(stops: HeistStop[], taken: readonly CriticalPlace[], choice = 0): CriticalPlace | undefined {
  const isTaken = (id: string) => taken.some(({ by }) => by.some((use) => ('at' in use ? use.at === id : use.from === id || use.to === id)));
  const able = stops.filter(({ id, who, wayIn, playedBy, purpose }) => who === 'dachshund' && !wayIn && !playedBy && !['dungeon', 'crown room', 'strongroom'].includes(purpose) && !isTaken(id));
  // Those on the ground floor first; `choice` passes over so many.
  const stop = [...able.filter(({ where }) => where.height === 'ground'), ...able.filter(({ where }) => where.height !== 'ground')][choice];
  if (!stop) return undefined;
  const others = stops.filter((other) => other !== stop);
  const hasThing = stop.thing !== undefined || others.filter(({ round, thing }) => round === stop.round && thing).length < 2;
  delete stop.thing;
  const thing = AT_MILL.find((one) => others.every((other) => other.thing !== one));
  Object.assign(stop, { purpose: 'mill', isOnly: true, where: { ...stop.where, height: 'ground' }, ...(hasThing && thing ? { thing } : {}) });
  return { id: 'mill', is: 'mill', by: [{ who: stop.who, at: stop.id }], where: { height: 'ground' }, rank: 'must' };
}

/** Stops that are on nobody's path through the castle (`src/topology/criticalStops.ts`), so that the way from them may take other stairs than the path's. */
const OFF_PATH: ReadonlySet<StopPurpose> = new Set(['dungeon', 'cellar', 'way', 'cloister', 'strongroom']);

const level = ({ where }: HeistStop) => LEVELS.indexOf(where.height);
const [LOW, HIGH] = [LEVELS.indexOf('low'), LEVELS.indexOf('high')];
/** Whether the way between two stops goes past a floor or more: up from a low floor to a high one, or down from a high one to the ground. */
const isDeep = (from: HeistStop, to: HeistStop) => (level(from) <= LOW && level(to) >= HIGH) || (level(from) >= HIGH && level(to) === 0);

/** Who rides a lift that Mouse sets going, the best last. */
const RIDERS: readonly CrewName[] = ['bat', 'fox', 'dachshund'];

/**
 * The castle's open stairwell as a place of the heist's: on the way of one of the crew who climbs past a floor or more
 * between two of their stops, or goes down so far; the longest such way, and rather a late one. Where nobody does,
 * somebody who is low down has their next stop high up. With a lift in it, that is Mouse's to set going, and so for another to ride:
 * Dog if it can be, for whom the stairs are longest.
 */
function stairwellFor(stops: HeistStop[], hasLift = false): CriticalPlace {
  // Whoever begins a later round goes on from where the last one ended, and not from their own stop (`fromAnswer.ts`). Nor is
  // a lift ridden in the first scene of all, for Mouse is to set it going before.
  const startsRound = ({ id, round = 1 }: HeistStop) => (round > 1 || hasLift) && stops.find((stop) => stop.round === round)!.id === id;
  const legs = () => CREW_NAMES.flatMap((who) => {
    const own = stops.filter((stop) => stop.who === who);
    return own.slice(1).map((to, i) => ({ who, from: own[i], to, isOnPath: !OFF_PATH.has(own[i].purpose), levels: Math.abs(level(to) - level(own[i])),
      isDeep: isDeep(own[i], to) }));
  }).filter(({ to }) => !startsRound(to) && !OFF_PATH.has(to.purpose));
  const worthOf = (who: CrewName) => (hasLift ? RIDERS.indexOf(who) : 0);
  const longest = () => legs().sort((a, b) => Number(b.isDeep && worthOf(b.who) >= 0) - Number(a.isDeep && worthOf(a.who) >= 0) || worthOf(b.who) - worthOf(a.who) || Number(b.isDeep) - Number(a.isDeep) || Number(b.isOnPath) - Number(a.isOnPath) || b.levels - a.levels || stops.indexOf(b.to) - stops.indexOf(a.to))[0];
  if (!longest().isDeep || !longest().isOnPath || worthOf(longest().who) < 0) {
    const able = legs().filter(({ who, from, to }) => worthOf(who) >= 0 && level(from) <= LOW && to.purpose !== 'crown room' && (ONLY_ON[to.purpose]?.includes('high') ?? true));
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
 * The same place for two of the crew, one after the other: a stop of each, of which one is for it already if any is. They are at
 * one height, or one of them comes up from the ground for it, or stays there. The first is Dog if it can be, and the second has what there is to
 * take, so that no round is left with nothing. The second can be played by whoever has been sprung. Where there is a mill, Dog is one of
 * them only if she has another stop for that.
 */
function sharedPlaceFor(is: RoomFeature, stops: HeistStop[], by?: CrewName, hasMill = false): CriticalPlace | undefined {
  const { purpose, heights, least, things } = GRAND[is];
  const isMiller = hasMill && stops.filter(({ who, wayIn, playedBy, purpose }) => who === 'dachshund' && !wayIn && !playedBy && !SET.has(purpose)).length < 2;
  const free = stops.filter((stop) => !(isMiller && stop.who === 'dachshund') && !stop.wayIn && !SET.has(stop.purpose) && (by !== undefined || ['ground', 'low'].includes(stop.where.height)));
  // Where they are at two, the higher that the feature may be at: nobody who came in high up goes down to the ground for it.
  const heightOf = (first: HeistStop, second: HeistStop) => (first.where.height === second.where.height ? first.where.height : heights[0]);
  const canBeAt = ({ who, where }: HeistStop, height: Height) => by !== undefined || where.height === height || height !== 'ground' || WAY_IN[who].height === 'ground';
  // Whoever begins a round begins it where the last one ended, and would be in the room already.
  const comesIn = (first: HeistStop, second: HeistStop) => second.round === first.round || stops.indexOf(second) > stops.indexOf(first) + 1;
  const already = stops.find((one) => one.purpose === purpose);
  const pairs = free.flatMap((first, i) => free.slice(i + 1).filter((second) => second.who !== first.who && !first.playedBy && (!by || first.who === by && second.round! > 1 && comesIn(first, second)) && heights.includes(by ? heights[0] : heightOf(first, second)) && [first, second].every((stop) => canBeAt(stop, heightOf(first, second)))
    && (!already || first === already || second === already)
    && (!first.thing || second.round === first.round || stops.some((other) => other !== first && other.round === first.round && other.thing))).map((second) => ({ first, second })));
  const [best] = pairs.sort((x, y) => Number(x.first.where.height !== x.second.where.height) - Number(y.first.where.height !== y.second.where.height) || WORKERS.indexOf(x.first.who) - WORKERS.indexOf(y.first.who) || COMERS.indexOf(x.second.who) - COMERS.indexOf(y.second.who));
  if (!best) return undefined;
  const { first, second } = best;
  const height = by ? heights[0] : heightOf(first, second);
  const thing = things.find((one) => stops.every((other) => other === first || other === second || other.thing !== one)) ?? things[0];
  delete first.thing;
  Object.assign(first, { purpose, isOnly: true, rank: 'must', where: { ...first.where, height } });
  Object.assign(second, { purpose, isOnly: true, thing, rank: 'must', where: { ...second.where, height } });
  return { id: 'feature', is, by: [first, second].map(({ who, id }) => ({ who, at: id })), where: { height }, ...(least ? { least } : {}), rank: 'must' };
}

/** What a heist is asked to be besides its seed, each by name (#386): one left out is as a castle has it when nothing asks. */
export interface HeistAsked {
  /** So many of the crew, the fox first. */
  readonly crew?: number;
  /** So many rounds, at most `ROUNDS.length`. */
  readonly rounds?: number;
  readonly loot?: LootChoice;
  /** Whom the heist springs from the dungeon. */
  readonly frees?: Captive | null;
  /** So many places where one of the crew stops and another comes later. */
  readonly crossings?: number;
  readonly feature?: GrandFeature;
  /** A climbing tower for the window, as the campaign's small castles have: the fox's way in is low. */
  readonly hasClimbingTower?: boolean;
  /** The great wheel by the gate, for Dog once she is sprung. */
  readonly hasWheel?: boolean;
  /** A clock in the bell tower to be mended: the first round is as long as it can be. */
  readonly isToMend?: boolean;
  /** Short walks: each round as short as it can be. */
  readonly isShort?: boolean;
  /** A lift in the stairwell. */
  readonly hasLift?: boolean;
  /** A mill by the river. */
  readonly hasMill?: boolean;
  /** What opens its strongroom, where the great prize is: the last stop is there, and not in the top room. */
  readonly vault?: VaultAsked | 'none';
  /** The house sleeps by day (docs/ASLEEP.md): the last round has the best bedchamber, for what lies by whoever is asleep there. */
  readonly isAsleep?: boolean;
}
type Asked = Required<HeistAsked>;
const ASKED_NOTHING: Asked = {
  crew: CREW_NAMES.length, rounds: ROUNDS.length, loot: DEFAULT_RECIPE.loot, frees: null, crossings: 0, feature: 'none',
  hasClimbingTower: false, hasWheel: false, isToMend: false, isShort: false, hasLift: false, hasMill: false, vault: 'none', isAsleep: false,
};

/**
 * What a heist asks of a castle, from its seed, for so many of the crew: their ways in, and up to three rounds of two or
 * three beats, dealt round them in turn, the fox first. Each round is deeper in than the last, and the great prize is the last beat.
 * With somebody to be sprung, the first round ends at the jail, and whoever that is plays the first beat of the next.
 */
export function writeAsk(seed: number, asked: HeistAsked = {}): HeistAsk {
  const own: Asked = { ...ASKED_NOTHING, ...Object.fromEntries(Object.entries(asked).filter(([, value]) => value !== undefined)) };
  const { crew: crewSize, crossings, feature, hasLift } = own;
  const ask = (order: readonly CrewName[] | null, passedOver: number | null) => askIn(order, seed, passedOver, own);
  // With an open stairwell to come through, somebody on their path is to go far enough up or down; that comes first.
  /** Where Mouse has the water to turn, somebody is to come to the cloister after her. */
  const isWatered = feature === 'cloister' && own.isToMend;
  const scoreOf = (one: HeistAsk) => (isWatered && one.places?.some(({ is, by }) => is === 'cloister' && by.length > 1) ? 100 : isWatered ? -100 : 0) + (crossings ? goodOf(one) : BEST) + (feature !== 'stairwell' || isUpStairwell(one) ? BEST + 1 : 0) + 4 * Number(hasLift && isForLift(one));
  const rolled = ask(null, crossings > 0 ? null : 0);
  const best = BEST * 2 + 1 + 4 * Number(hasLift) + (isWatered ? 100 : 0);
  let [found, score] = [rolled, scoreOf(rolled)];
  // With somebody to cross, another order of turns than the one rolled, if that has Dog and another of them stop in one room, or two of them in the grand feature.
  for (const order of [null, ...ordersOf(CREW_NAMES.slice(1, Math.max(1, crewSize)))]) {
    for (const passedOver of feature === 'none' || feature === 'stairwell' ? [0] : [null, 0, 1, 2, 3, 4]) {
      if (score === best) return found;
      const other = ask(order, passedOver);
      const its = scoreOf(other);
      if (its > score) [found, score] = [other, its];
    }
  }
  return found;
}

/** Whether the way through its stairwell is a deep one, from a stop that is on somebody's path. */
function isUpStairwell({ stops, places }: HeistAsk): boolean {
  const use = places?.find(({ is }) => is === 'stairwell')?.by[0];
  if (!use || !('from' in use)) return false;
  const [from, to] = [use.from, use.to].map((id) => stops.find((stop) => stop.id === id)!);
  return !OFF_PATH.has(from.purpose) && isDeep(from, to);
}

/** Whether a lift there is for another than Mouse, and does not begin a round: she has a scene just before it. */
function isForLift({ stops, places }: HeistAsk): boolean {
  const use = places?.find(({ is }) => is === 'stairwell')?.by[0];
  if (!use || !('to' in use) || use.who === 'mouse' || use.who === 'bat') return false;
  const at = stops.findIndex(({ id }) => id === use.to);
  return stops[at - 1]?.round === stops[at].round;
}

/** Whether two of them stop in a grand feature, and whether it has a floor of whole squares besides: a tower has turrets, and a cloister's walk is narrow. */
const isSharedFeature = ({ is, by }: CriticalPlace) => is !== 'crossing' && by.length > 1;
const isCrossing = (place: CriticalPlace) => place.is === 'crossing' || ((place.is === 'great hall' || place.is === 'hall over water') && isSharedFeature(place));
/** How good its crossings are: 2 for squares where Dog stops, and then another; 1 for a grand feature that two of them stop in. */
const goodOf = ({ places = [] }: HeistAsk) => 2 * Number(places.some((place) => isCrossing(place) && place.by[0].who === WORKERS[0] && 'at' in place.by[1])) + Number(places.some(isSharedFeature));
const BEST = 3;

const ordersOf = <T,>(items: readonly T[]): T[][] => (items.length ? items.flatMap((one, i) => ordersOf([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [one, ...rest])) : [[]]);

/** The ask with the turns after the first of them in an order, or as they are rolled; and the grand feature for two of them if it can be, or for the one whose stop is left when so many are passed over. */
function askIn(order: readonly CrewName[] | null, seed: number, passedOver: number | null, { crew: crewSize, rounds: roundsAsked, loot, frees, crossings, feature, hasClimbingTower, hasWheel, isToMend, isShort, hasLift, hasMill, vault, isAsleep }: Asked): HeistAsk {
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
    const rolled = least + Math.floor(rng() * (most - least + 1));
    // Where Mouse has a clock to mend, there is a beat for it before the one at the jail.
    // With its walks to be short and a great kitchen, whose story is told in the fewest, nobody is sent to a room more than the round has to have. Elsewhere the crew would never cross.
    const count = isToMend && frees && i === 0 ? most : isShort && feature === 'great kitchen' ? least : rolled;
    // Whoever is locked up is let out by one who has a way of their own with a cell, where there is one: Fox has only the keys.
    if (frees && i === 0 && turns.length > 1 && (count - 1) % turns.length === 0) turn = 1;
    // Bat before the others, for his way is seen nowhere else: he changes turns with whoever would be the one.
    const [jailer, bat] = [(turn + count - 1) % turns.length, turns.indexOf('bat')];
    if (frees && i === 0 && bat > 0) [turns[jailer], turns[bat]] = [turns[bat], turns[jailer]];
    for (let k = 0; k < count; k++) {
      const who = turns[turn++ % turns.length];
      const id = `s${stops.length + 1}`;
      const round = i + 1;
      if (round === rounds.length && k === count - 1 && vault !== 'none') {
        // Whoever opens it is at that, or has been: whoever is next in turn goes in.
        const goes = who === OPENERS[vault] ? turns[turn % turns.length] : who;
        stops.push({ id, who: goes, round, purpose: 'strongroom', where: { height: 'ground' }, isOnly: true, thing: 'Crown', rank: 'must' });
        break;
      }
      if (round === rounds.length && k === count - 1) {
        stops.push({ id, who, round, purpose: 'crown room', where: { height: 'top', near: 'crown' }, isOnly: true, thing: 'Crown', rank: 'must' });
        break;
      }
      // Whoever came in high up stays there: for them deeper is only nearer the crown.
      // But whoever goes to the bedside in a castle asleep by day goes on from the jail, and has the round's own floors.
      const isBedside = isAsleep && i === rounds.length - 1 && k === 0 && (ONLY_ON['best bedchamber']?.includes(own) ?? true);
      const height = !isBedside && LEVELS.indexOf(WAY_IN[who].height) > LEVELS.indexOf(own) ? WAY_IN[who].height : own;
      const fits = (purpose: StopPurpose) => ONLY_ON[purpose]?.includes(height) ?? true;
      // A great kitchen's hall is right over it: first what the one has, and in the next round the kitchen, and through the hall again to somebody who waits there for his dinner (dinner.ts).
      const told = isShort && feature === 'great kitchen' && k === 0 ? KITCHEN_STORY[i] : isBedside ? 'best bedchamber' : undefined;
      const purpose = told ?? [...left].find((one) => rooms.includes(one) && fits(one)) ?? [...left].find(fits) ?? 'way';
      left.delete(purpose);
      const thing = THINGS[purpose] && (rng() < PICKED || told) ? THINGS[purpose] : undefined;
      stops.push({ id, who, round, purpose, where: { height, near: 'the stop before' }, isOnly: purpose !== 'way', ...(thing ? { thing } : {}), rank: 'would like' });
    }
    const played = stops.filter((stop) => stop.round === i + 1);
    if (frees && i === 0) {
      const last = played.pop()!;
      left.add(last.purpose);
      delete last.thing;
      Object.assign(last, { purpose: 'dungeon', isOnly: true, rank: 'must' });
    }
    if (frees && i === 1 && played.length > 1) {
      played[0].playedBy = frees;
      // With a great wheel to the gate, Dog's first work once she is out is to walk the bridge down, for everybody's way out.
      if (hasWheel && frees === WHEELER) {
        left.add(played[0].purpose);
        delete played[0].thing;
        Object.assign(played[0], { purpose: 'gate hall', isOnly: true, where: { height: 'ground' }, rank: 'must' });
      }
    }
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
  const grand = feature === 'none' ? [] : feature === 'stairwell' ? [stairwellFor(stops, hasLift)] : [(passedOver === null || feature === 'cloister' && isToMend ? sharedPlaceFor(feature, stops, isToMend ? MENDER : undefined, hasMill) : undefined) ?? placeFor(feature, stops, passedOver ?? 0, isToMend, hasMill)];
  const waysOf = (all: readonly HeistStop[]) => crew.flatMap((who): CriticalWay[] => {
    const own = all.filter((stop) => stop.who === who);
    return own.slice(1).map((to, i) => {
      const from = own[i];
      const floors = LEVELS.indexOf(to.where.height) - LEVELS.indexOf(from.where.height);
      const climb: Climb = from.wayIn === 'over the wall' ? 'down' : floors > 0 ? 'up' : floors < 0 ? 'down' : 'level';
      return { from: from.id, to: to.id, climb, mostRooms: [from, to].some(({ purpose }) => purpose === 'dungeon') ? MOST_TO_JAIL : climb === 'level' ? MOST_LEVEL : MOST_PER_FLOOR * Math.max(1, Math.abs(floors)), ...(OWN_WAYS[who] && { kinds: OWN_WAYS[who] }), rank: to.rank };
    });
  });
  const waysNow = () => waysOf(stops);
  // The castle's own machine has its stop before a crossing has any: of Dog's stops, the one that leaves her another for a crossing, where one does.
  const tried = (choice: number) => {
    const own = stops.map((stop): HeistStop => ({ ...stop, where: { ...stop.where } }));
    const mill = hasMill ? millFor(own, grand, choice) : undefined;
    return { own, mill, places: choice > 0 && !mill ? [] : crossingsIn(own, waysOf(own), crossings, [...grand, ...(mill ? [mill] : [])]) };
  };
  const isDogs = ({ places }: ReturnType<typeof tried>) => places.some(({ is, by }) => is === 'crossing' && by[0].who === 'dachshund');
  let best = tried(0);
  for (let choice = 1; hasMill && crossings > 0 && best.mill && !isDogs(best) && choice <= 3; choice++) {
    const other = tried(choice);
    // There are no more of her stops to try.
    if (!other.mill) break;
    if (isDogs(other)) best = other;
  }
  const { own: chosen, mill, places } = best;
  // Into the same stops, which are held by what is above.
  stops.forEach((stop, i) => {
    for (const key of Object.keys(stop)) delete (stop as unknown as Record<string, unknown>)[key];
    Object.assign(stop, chosen[i]);
  });
  if (mill) {
    // One that is in the grand feature, or where two of them cross, stays there.
    const isAtPlace = (id: string) => places.some(({ by }) => by.some((use) => 'at' in use && use.at === id));
    // With a mill the ground floor is full: another stop there may be given up, and a small mill has no space for its chest. No round has all that it has to take down there.
    for (const round of new Set(stops.flatMap((stop) => stop.round ?? []))) {
      const own = stops.filter((stop) => stop.round === round);
      if (own.some(({ thing, where }) => thing && where.height !== 'ground')) continue;
      const other = own.find(({ id, thing, where, purpose }) => !thing && where.height !== 'ground' && !['dungeon', 'crown room', 'strongroom'].includes(purpose) && !isAtPlace(id));
      const canBe = (purpose: StopPurpose, height: Height) => THINGS[purpose] && (ONLY_ON[purpose]?.includes(height) ?? true) && stops.every((stop) => stop.purpose !== purpose && stop.thing !== THINGS[purpose]);
      const purpose = other && (THINGS[other.purpose] && stops.every(({ thing }) => thing !== THINGS[other.purpose]) ? other.purpose : ROUNDS.flatMap(({ rooms }) => rooms).find((one) => canBe(one, other.where.height)));
      if (other && purpose) Object.assign(other, { purpose, isOnly: true, thing: THINGS[purpose] });
    }
  }
  const ways = waysNow();
  // The room that they come through is one thing more on their way, and so may be a corridor to it.
  const isThrough = ({ from, to }: CriticalWay) => places.some(({ by }) => by.some((use) => 'from' in use && use.from === from && use.to === to));
  // In the best bedchamber it is the casket in one heist and the bracelet in the next.
  if (seed % 2) for (const stop of stops) if (stop.thing === THINGS['best bedchamber']) stop.thing = 'Bracelet';
  return { stops, ways: ways.map((way) => (isThrough(way) ? { ...way, mostRooms: way.mostRooms + 2 } : way)), dungeon: true, ...(places.length ? { places } : {}), ...(frees ? { frees } : {}) };
}

/** Whose work is for whoever comes after, and who comes: the first of these before the next. */
const WORKERS: readonly CrewName[] = ['dachshund', 'fox', 'mouse', 'bat'];
const COMERS: readonly CrewName[] = ['mouse', 'bat', 'fox', 'dachshund'];
/** What a room is for whose middle is to be clear: it is furnished along its walls, with what there is to take on its desk. */
const LINED: StopPurpose = 'study';
/** Rooms that nobody goes through on the way to another, or that are found on the finished castle. */
const NO_CROSSING: ReadonlySet<StopPurpose> = new Set(['chapel', 'bath room', 'best bedchamber', 'way', 'crown room', 'dungeon', 'gate hall', 'mill', 'strongroom']);

/**
 * Rooms where one of the crew has a beat and another comes through on a later one (#94, "A"): Dog's first, for what Dog
 * moves is in somebody's way. Only where the other's way goes over the same heights, and no more than one for each pair of them.
 */
function crossingsIn(stops: readonly HeistStop[], ways: readonly CriticalWay[], wanted: number, grand: readonly CriticalPlace[]): CriticalPlace[] {
  const places: CriticalPlace[] = [...grand];
  // A grand feature that two of them stop in, and that has the squares, is a crossing itself.
  const most = wanted + grand.filter((one) => !isCrossing(one)).length;
  const height = (id: string) => LEVELS.indexOf(stops.find((stop) => stop.id === id)!.where.height);
  const used = new Set(grand.flatMap(({ by }) => by.flatMap((use) => ('at' in use ? [use.at] : []))));
  const met = new Set(grand.filter(isCrossing).map(({ by }) => by.map(({ who }) => who).sort().join()));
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
  /** Makes a stop's room the one that is furnished along its walls, with something to take there; whoever had that has this one's instead, if it can be at their height. */
  const lineWalls = (stop: HeistStop) => {
    const { purpose, thing } = stop;
    const other = stops.find((one) => one !== stop && one.purpose === LINED);
    if (other) {
      // This one's, or if that can't be at its height, another that nobody has.
      const canBe = (one: StopPurpose) => ONLY_ON[one]?.includes(other.where.height) ?? true;
      const instead = canBe(purpose) ? purpose : ROUNDS.flatMap(({ rooms }) => rooms).find((one) => canBe(one) && one !== LINED && THINGS[one] && stops.every((stop) => stop.purpose !== one));
      if (!instead) return;
      const had = other.thing;
      Object.assign(other, { purpose: instead });
      delete other.thing;
      // What it had to take is in the crossing now: it has what its new room has, if either had something.
      if ((had || thing) && THINGS[instead]) other.thing = THINGS[instead];
    }
    Object.assign(stop, { purpose: LINED, thing: THINGS[LINED] });
  };
  const add = (stop: HeistStop, use: PlaceUse) => {
    // Only where the second of them stops there too: a way through is walked across already.
    if (stop.who === 'dachshund' && 'at' in use) lineWalls(stops.find(({ id }) => id === use.at)!);
    places.push({ id: `p${places.length - grand.length + 1}`, is: 'crossing', by: [{ who: stop.who, at: stop.id }, use], where: { height: stop.where.height }, least: { squares: [3, 3] }, ...(stop.who === 'dachshund' ? { wants: { aside: 6, isClear: true } } : {}), rank: 'would like' });
    used.add(stop.id);
    if ('at' in use) used.add(use.at);
    met.add([stop.who, use.who].sort().join());
  };
  const later = (stop: HeistStop) => stops.slice(stops.indexOf(stop) + 1);
  // A way that the plan walks as it is given: not from where they come in, which the castle may change, nor to the first stop of a round, which begins where the last one ended (fromAnswer.ts).
  const isWalked = (from: string, to: string) => {
    const [start, end] = [from, to].map((id) => stops.find((one) => one.id === id)!);
    return !start.wayIn && stops.find((one) => one.round === end.round && !one.wayIn) !== end;
  };
  for (const who of WORKERS) for (const isShared of [true, false]) for (const comer of COMERS) for (const stop of stops) {
    if (places.length >= most || stop.who !== who || comer === who || met.has([who, comer].sort().join())) continue;
    if (isShared) {
      // One room for a stop of each, which makes nothing longer for the second of them: they come to where the first has been.
      // It is the second's room, so the first's can have been any but one that is found on the finished castle.
      if (stop.wayIn || stop.playedBy || used.has(stop.id) || ['way', 'crown room', 'dungeon', 'gate hall', 'strongroom'].includes(stop.purpose)) continue;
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
    const way = ways.find(({ from, to }) => isWalked(from, to) && later(stop).some((one) => one.id === to && one.who === comer && !one.playedBy)
      && Math.min(height(from), height(to)) <= at && Math.max(height(from), height(to)) >= at && ![from, to].some((id) => stops.find((one) => one.id === id)!.purpose === 'dungeon'));
    if (way) add(stop, { who: comer, from: way.from, to: way.to });
  }
  // A crossing's study may have brought in what the grand feature has to take: the feature's is then another, which is nowhere else.
  for (const { by } of grand) for (const use of by) {
    const stop = 'at' in use && stops.find(({ id }) => id === use.at);
    const own = stop && Object.values(GRAND).find(({ purpose }) => purpose === stop.purpose);
    if (!stop || !own || !stop.thing || stops.every((other) => other === stop || other.thing !== stop.thing)) continue;
    stop.thing = own.things.find((one) => stops.every((other) => other === stop || other.thing !== one)) ?? stop.thing;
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

/** The same ask, with Fox to look down into a room where Dog has a stop and another of them comes after. */
function withLookout(ask: HeistAsk): HeistAsk {
  const seen = ask.places?.find(({ is, by }) => is === 'crossing' && by[0].who === 'dachshund' && by.every(({ who }) => who !== 'fox'));
  return seen ? { ...ask, places: ask.places!.map((one) => (one === seen ? { ...one, overlookedBy: 'fox' } : one)) } : ask;
}

/** The same ask, with Fox's ways after Bat's first scene to lead over a high bridge, which Bat is to pull a rope over (`withRopeWalk`, games/balance.ts). */
export function withHighBridge(ask: HeistAsk): HeistAsk {
  const first = ask.stops.findIndex(({ who, wayIn }) => who === 'bat' && !wayIn);
  const later = new Set(first < 0 ? [] : ask.stops.slice(first + 1).flatMap(({ id, who, playedBy }) => (who === 'fox' && !playedBy ? [id] : [])));
  return later.size ? { ...ask, ways: ask.ways.map((way) => (later.has(way.to) ? { ...way, hasBridge: true as const } : way)) } : ask;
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
  // Mouse has the water to turn, but not where a crossing is asked for: few heists have beats enough for both.
  const hasWater = recipe.grandFeature === 'cloister' && recipe.machine === 'waterworks' && !recipe.crossings;
  const ask = writeAsk(seed, {
    crew: Math.min(CREW_NAMES.length, paths), rounds: recipe.rounds, loot: recipe.loot, frees: recipe.frees, crossings: recipe.crossings, feature: recipe.grandFeature,
    hasClimbingTower: (recipe.climbingTower ?? 'none') !== 'none',
    hasWheel: recipe.machine === 'treadwheel',
    isToMend: (recipe.grandFeature === 'great tower' && hasClock(recipe)) || hasWater,
    isShort: (recipe.shortWalks ?? 0) > 0,
    hasLift: recipe.grandFeature === 'stairwell' && recipe.machine === 'lift',
    hasMill: recipe.siteKind === 'river' && (recipe.machine === 'mill' || recipe.machine === 'all'),
    vault: isVaultInHeists(recipe.strongroom) && recipe.strongroom !== 'family' ? recipe.strongroom : 'none',
    isAsleep: recipe.household === 'asleep by day',
  });
  const dealt = dealLoot(ask, recipe.hoard ?? DEFAULT_RECIPE.hoard, seed);
  const seen = recipe.overlooks ? withLookout(dealt) : dealt;
  const own = recipe.ownWays ? withOwnWays(seen, hasWater ? 'cloister' : undefined) : seen;
  return { ...made, criticalRoute: recipe.highBridges ? withHighBridge(own) : own };
}
