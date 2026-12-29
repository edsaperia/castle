// What there is to take in a heist: each castle's own few things and its great prize, how they are dealt to the rooms that
// a heist asks for, and where on a piece of furniture one stands. The weights are for what may have to be dropped, and to be tuned.
import type { Model } from '../castle/furnish';
import type { FloorPlan } from '../floorplan/floorPlan';
import { GREAT_PRIZES, isGreatPrize, type GreatPrize, type ThingKind } from '../play/carry';
import type { StopPurpose } from '../recipe/criticalRoute';
import type { Hoard } from '../recipe/recipe';
import { createRng } from '../rng';
import type { HeistAsk, HeistStop } from './ask';

export interface Loot {
  /** What the words call it. */
  readonly name: string;
  /** In kilograms: what is heavy may have to be dropped. */
  readonly weight: number;
  /** The castle whose it is. */
  readonly of: Exclude<Hoard, 'mixed'>;
  /** The rooms that it is most at home in. */
  readonly rooms?: readonly StopPurpose[];
  /** It is nothing to anybody else, and is dealt only beside something that is. */
  readonly isKeepsake?: true;
  /** What is said as it is taken, where that is not only that it is ours. */
  readonly says?: string;
}

/**
 * Each castle's loot is its own, and grows as the game goes on (Ed, 2026-12-28, #410: "I think all castles should have
 * different loots. So just one crown in the game."): a few things in its rooms, the least first, and its great prize. No
 * thing has a number (Ed, 2026-12-28: "I don't think the number value of loot should be in the game"): only which is the greater.
 */
const HOARD: Readonly<Record<Exclude<Hoard, 'mixed'>, { things: readonly (readonly [ThingKind, Omit<Loot, 'of'>])[]; prize: readonly [GreatPrize, Omit<Loot, 'of'>]; set?: readonly [ThingKind, Omit<Loot, 'of'>] }>> = {
  mousehold: {
    things: [
      // All of it food (Ed, 2026-12-29: "everything they steal at Mousehold is just food"): he breaks into the poorest house for his supper.
      ['Sausages', { name: 'string of sausages', weight: 0.9, rooms: ['kitchen'] }],
      ['Honey cake', { name: 'honey cake', weight: 1.1, rooms: ['best bedchamber', 'kitchen'] }],
      ['Game pie', { name: 'game pie', weight: 1.8, rooms: ['great hall'] }],
    ],
    prize: ['Vintage cheese', { name: 'vintage cheese', weight: 2.5 }],
  },
  'belfry-crag': {
    things: [
      ['Brass hand bell', { name: 'brass hand bell', weight: 0.6, rooms: ['bell tower'] }],
      ['Music box', { name: 'music box', weight: 1.2, rooms: ['games room', 'great hall', 'library'] }],
      // The greatest of the three, for the last round, whose bedside it is by (docs/ASLEEP.md): he does not sleep in it.
      ['Jewelled hat', { name: 'bishop’s hat', weight: 0.8, rooms: ['best bedchamber', 'chapel'] }],
    ],
    prize: ['Jewelled bell', { name: 'jewelled bell', weight: 3 }],
  },
  houndsmoor: {
    things: [
      ['Silver dog bowl', { name: 'silver dog bowl', weight: 0.9, rooms: ['best bedchamber', 'great hall'] }],
      ['Hunting horn', { name: 'hunting horn', weight: 0.8, rooms: ['library', 'study'] }],
      ['Ruby collar', { name: 'ruby collar', weight: 0.5, rooms: ['chapel', 'games room'] }],
    ],
    prize: ['Hunting cup', { name: 'duke’s hunting cup', weight: 5 }],
  },
  goosemere: {
    things: [
      ['Silver ewer', { name: 'swan-necked jug', weight: 1.5, rooms: ['great hall', 'kitchen'] }],
      ['Silver frog', { name: 'silver frog', weight: 0.9, rooms: ['games room', 'bath room'] }],
      ['Jewelled book', { name: 'jewelled book', weight: 2.5, rooms: ['library', 'chapel', 'cloister'] }],
      ['Pearl fan', { name: 'fan of pearl', weight: 0.2, rooms: ['best bedchamber', 'bath room'] }],
    ],
    prize: ['Golden egg', { name: 'golden egg', weight: 7 }],
    set: ['Scent bottle', { name: 'peacock-blue scent bottle', weight: 0.3 }],
  },
  bearbridge: {
    things: [
      ['Marble king', { name: 'big chess king', weight: 1.4, rooms: ['games room', 'study'] }],
      ['Silver fish', { name: 'silver fish', weight: 1.2, rooms: ['mill', 'kitchen'] }],
      ['Little beehive', { name: 'little beehive', weight: 0.8, rooms: ['chapel'] }],
      ['Amber bear', { name: 'amber bear', weight: 1.5, rooms: ['mill', 'study'] }],
    ],
    prize: ['Honey pot', { name: 'golden honey pot', weight: 20 }],
    set: ['Amber necklace', { name: 'amber necklace', weight: 0.3 }],
  },
  owlscar: {
    things: [
      ['Emerald spectacles', { name: 'emerald spectacles', weight: 0.1, rooms: ['library', 'study'] }],
      ['Jet owl', { name: 'jet owl', weight: 1.1, rooms: ['great hall', 'chapel', 'games room'] }],
      ['Telescope', { name: 'telescope', weight: 1.5, rooms: ['study', 'library'] }],
      // By the bed of whoever is asleep there, for the last round (docs/ASLEEP.md).
      ['Diamond hourglass', { name: 'hourglass of diamond dust', weight: 0.9, rooms: ['bath room', 'best bedchamber'] }],
    ],
    prize: ['Orrery', { name: 'sun and planets', weight: 30 }],
    set: ['Star globe', { name: 'silver star globe', weight: 3 }],
  },
  foxhall: {
    things: [
      ['Fox cub portrait', { name: 'portrait of a fox cub', isKeepsake: true, weight: 0.6, says: 'That one’s not for selling.' }],
      ['Ruby goblet', { name: 'ruby goblet', weight: 0.8, rooms: ['kitchen', 'games room'] }],
      ['Golden hen', { name: 'golden hen', weight: 4, rooms: ['kitchen', 'library'] }],
      ['Jewel box', { name: 'jewel box', weight: 4, rooms: ['best bedchamber', 'bath room'] }],
    ],
    prize: ['Crown', { name: 'crown', weight: 12 }],
    set: ['Gold candlestick', { name: 'gold candlestick', weight: 2 }],
  },
};

type Own = Exclude<Hoard, 'mixed'>;
const OWNERS = Object.keys(HOARD) as Own[];

export const LOOT: Readonly<Partial<Record<ThingKind, Loot>>> = Object.fromEntries(
  OWNERS.flatMap((of) => [...HOARD[of].things, HOARD[of].prize, ...(HOARD[of].set ? [HOARD[of].set] : [])].map(([kind, one]) => [kind, { ...one, of }])));

/** Whether its name is of more than one, as spectacles are: *are* ours, and on *their* stand. */
export const isPlural = (kind: ThingKind): boolean => /(spectacles|planets)$/.test(LOOT[kind]?.name ?? '');

/** What a castle's heist is about: its own great prize, or in a castle that is nobody's any but the crown, by its seed. */
export function greatPrizeOf(hoard: Hoard, seed: number): GreatPrize {
  if (hoard !== 'mixed') return HOARD[hoard].prize[0];
  const rng = createRng((seed * 7_919) ^ 0x10_07);
  rng();
  return HOARD[OWNERS[Math.floor(rng() * (OWNERS.length - 1))]].prize[0];
}
/** The one on the stand in a castle's top room. */
export const prizeOf = ({ recipe, seed }: Pick<FloorPlan, 'recipe' | 'seed'>): GreatPrize => greatPrizeOf(recipe.hoard, seed);

/** What the pieces of a castle's set are (sets.ts), if its loot has one; a castle that is nobody's has the candlesticks, once it is large enough for a set. */
export const setKindOf = (hoard: Hoard): ThingKind | undefined => HOARD[hoard === 'mixed' ? 'foxhall' : hoard].set?.[0];

/** Each thing that any castle's set is of. */
export const SET_KINDS: readonly ThingKind[] = [...new Set(OWNERS.flatMap((of) => HOARD[of].set?.[0] ?? []))];

/** The great prize among these things, if it is there. */
export const prizeAmong = (kinds: readonly ThingKind[]): GreatPrize | undefined => kinds.find(isGreatPrize);

/** From the least to the greatest: a piece of a set, then by how far down its castle's list, then by how late the castle is, and the great prizes after everything. */
const ORDER = new Map([
  ...OWNERS.flatMap((of) => HOARD[of].set?.[0] ?? []),
  ...OWNERS.flatMap((of, castle) => HOARD[of].things.map(([kind], i, { length }) => ({ kind, at: i / length, castle }))).sort((a, b) => a.at - b.at || a.castle - b.castle).map(({ kind }) => kind),
  ...GREAT_PRIZES,
].map((kind, i) => [kind, i] as const));
/** For sorting things, the greatest first. */
export const byGreatness = (a: ThingKind, b: ThingKind): number => (ORDER.get(b) ?? -1) - (ORDER.get(a) ?? -1);

/**
 * An ask with the castle's own things in it. What it asks for in a room is only the sort of thing that is found there:
 * here each becomes one of the castle's, greater in each round than in the one before, and in each round where it is most
 * at home. Where the castle has fewer things than that, the rounds with most go without, and none is left with nothing.
 */
export function dealLoot<Ask extends Pick<HeistAsk, 'stops' | 'places'>>(ask: Ask, hoard: Hoard, seed: number): Ask {
  const rng = createRng((seed * 15_485_863) ^ 0x1007);
  const prize = greatPrizeOf(hoard, seed);
  const last = Math.max(...ask.stops.map(({ round = 1 }) => round));
  const having = ask.stops.filter(({ thing }) => thing && !isGreatPrize(thing));
  const all = (hoard === 'mixed' ? OWNERS.flatMap((of) => HOARD[of].things) : HOARD[hoard].things).map(([kind]) => kind);
  const [keepsakes, dear] = [true, false].map((isOne) => all.filter((kind) => (LOOT[kind]!.isKeepsake ?? false) === isOne));

  const rounds = new Map<number, HeistStop[]>();
  for (const stop of having) rounds.set(stop.round ?? 1, [...rounds.get(stop.round ?? 1) ?? [], stop]);
  const kept = [...rounds.entries()].sort(([a], [b]) => a - b).map(([round, stops]) => ({ round, stops: [...stops] }));
  const count = () => kept.reduce((sum, { stops }) => sum + stops.length, 0);
  let keepsake = hoard !== 'mixed' && kept.at(-1)?.round === last && kept.at(-1)!.stops.length > 1 ? keepsakes[0] : undefined;
  // A place that the castle makes for the heist has its thing whatever else goes without: somebody crosses a floor for it.
  const isMeant = ({ id }: HeistStop) => ask.places?.some(({ by }) => by.some((use) => 'at' in use && use.at === id)) ?? false;
  const spareOne = () => {
    const { stops } = kept.reduce((most, one) => (one.stops.length >= most.stops.length ? one : most));
    const spare = stops.filter((stop) => !isMeant(stop)).at(-1) ?? stops.at(-1)!;
    stops.splice(stops.indexOf(spare), 1);
  };
  while (count() > dear.length + (keepsake ? 1 : 0)) spareOne();
  // And not if nothing but that would be left there.
  if (keepsake && kept.at(-1)!.stops.length < 2) {
    keepsake = undefined;
    while (count() > dear.length) spareOne();
  }

  // So many of them as there are places, the least of them first.
  const left = [...dear];
  // Whichever goes without a place, it is not what somebody is sent to a bedside for.
  const bedside = hoard !== 'mixed' && kept.at(-1)?.round === last && kept.at(-1)!.stops.some(({ purpose }) => purpose === 'best bedchamber') ? left.at(-1) : undefined;
  const isBy = (kind: ThingKind) => kind === bedside && LOOT[kind]?.rooms?.includes('best bedchamber') === true;
  while (left.length > count() - (keepsake ? 1 : 0)) {
    const i = Math.floor(rng() * left.length);
    left.splice(isBy(left[i]) && left.length > 1 ? (i + 1) % left.length : i, 1);
  }
  left.sort((a, b) => byGreatness(b, a));
  const dealt = new Map<string, ThingKind>();
  for (const { round, stops } of kept) {
    const own = [...left.splice(0, stops.length - (keepsake && round === last ? 1 : 0)), ...(keepsake && round === last ? [keepsake] : [])];
    const open = [...stops];
    const take = (kind: ThingKind, stop: HeistStop) => {
      dealt.set(stop.id, kind);
      own.splice(own.indexOf(kind), 1);
      open.splice(open.indexOf(stop), 1);
    };
    for (const kind of [...own]) {
      const home = open.find(({ purpose }) => LOOT[kind]?.rooms?.includes(purpose));
      if (home) take(kind, home);
    }
    for (const kind of [...own]) take(kind, open[0]);
  }
  return {
    ...ask,
    stops: ask.stops.map((stop) => {
      if (!stop.thing) return stop;
      const { thing: sort, ...rest } = stop;
      const thing = isGreatPrize(sort) ? prize : dealt.get(stop.id);
      return thing ? { ...rest, thing, sort } : rest;
    }),
  };
}

/** A bare place on top of a piece: how far to its left as it faces out, how far out from its back, or along it from its middle, and how high. */
interface Spot { left: number; out: number; height: number }

/**
 * The places, found by letting rays fall on each piece as it is made (`test/loot.test.ts` does so again): flat, empty, and
 * mostly nearer its front than its back. A washstand has none, for what is flat there is water. The same at each of a piece's widths, unless they are given.
 */
const SPOTS: Record<string, Spot | ((width: number) => Spot)> = {
  // Between what is in the middle of the table, a dish or a candle, and the next.
  'Trestle table': { left: 0, out: -0.15, height: 0.382 },
  Altar: { left: -0.22, out: 0.3, height: 0.5 },
  'Work table Bread and dough': { left: 0.08, out: 0.12, height: 0.42 },
  'Work table Vegetables': { left: 0, out: 0.1, height: 0.42 },
  'Reading table Open books': (width) => ({ left: width > 1 ? -0.02 : -0.2, out: 0.52, height: 0.382 }),
  'Reading table Maps': { left: -0.04, out: 0.52, height: 0.384 },
  'Desk Books and candles': { left: 0, out: 0.22, height: 0.389 },
  'Desk Papers': { left: 0, out: 0.22, height: 0.389 },
  'Desk A small globe': { left: 0, out: 0.22, height: 0.389 },
  'Chess table Set out': { left: 0, out: 0.22, height: 0.368 },
  'Chess table A game begun': { left: 0, out: 0.22, height: 0.368 },
  'Vanity Round mirror': { left: 0, out: 0.12, height: 0.377 },
  'Vanity Arched mirror': { left: 0, out: 0.12, height: 0.377 },
  'Chest Carved': { left: 0, out: 0.16, height: 0.31 },
  'Console table Candlesticks': { left: -0.12, out: 0.14, height: 0.41 },
  'Console table A vase': { left: 0.16, out: 0.12, height: 0.41 },
};

/** Where on a piece a thing can stand, if anywhere. */
export function spotOn({ kind, width, furniture }: Pick<Model, 'kind' | 'width' | 'furniture'>): Spot | undefined {
  const spot = SPOTS[furniture ? `${kind} ${furniture.design}` : kind];
  return typeof spot === 'function' ? spot(width) : spot;
}
export const PLACES_FOR_LOOT = Object.keys(SPOTS);
