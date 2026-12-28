// What there is to take in a heist: each castle's own few things and its great prize, how they are dealt to the rooms that
// a heist asks for, and where on a piece of furniture one stands. The worths and weights are for the offer between rounds, and to be tuned.
import type { Model } from '../castle/furnish';
import type { FloorPlan } from '../floorplan/floorPlan';
import { isGreatPrize, type GreatPrize, type ThingKind } from '../play/carry';
import type { StopPurpose } from '../recipe/criticalRoute';
import type { Hoard } from '../recipe/recipe';
import { createRng } from '../rng';
import type { HeistAsk, HeistStop } from './ask';

export interface Loot {
  /** What the words call it. */
  readonly name: string;
  /** What it is worth on the tavern's table. No two are worth the same, and each castle's great prize is worth more than the last one's. */
  readonly worth: number;
  /** In kilograms: what is heavy may have to be dropped. */
  readonly weight: number;
  /** The castle whose it is. */
  readonly of: Exclude<Hoard, 'mixed'>;
  /** The rooms that it is most at home in. */
  readonly rooms?: readonly StopPurpose[];
  /** What is said as it is taken, where that is not only that it is ours. */
  readonly says?: string;
}

/**
 * Each castle's loot is its own, and grows as the game goes on (Ed, 2026-12-28, #410: "I think all castles should have
 * different loots. So just one crown in the game."): a few things in its rooms, the least first, and its great prize.
 */
const HOARD: Readonly<Record<Exclude<Hoard, 'mixed'>, { things: readonly (readonly [ThingKind, Omit<Loot, 'of'>])[]; prize: readonly [GreatPrize, Omit<Loot, 'of'>] }>> = {
  mousehold: {
    things: [
      ['Silver thimble', { name: 'silver thimble', worth: 10, weight: 0.05, rooms: ['best bedchamber'] }],
      ['Bracelet', { name: 'jewelled bracelet', worth: 14, weight: 0.2, rooms: ['great hall'] }],
      ['Golden teapot', { name: 'tiny gold teapot', worth: 18, weight: 0.4, rooms: ['kitchen'] }],
    ],
    prize: ['Golden Cheese', { name: 'Golden Cheese', worth: 50, weight: 1 }],
  },
  'belfry-crag': {
    things: [
      ['Moonstone earrings', { name: 'moonstone earrings', worth: 20, weight: 0.05, rooms: ['great hall'] }],
      ['Silver hand bell', { name: 'silver hand bell', worth: 25, weight: 0.4, rooms: ['bell tower'] }],
      ['Reliquary', { name: 'reliquary', worth: 35, weight: 3, rooms: ['chapel'] }],
    ],
    prize: ['Bell That Never Rang', { name: 'Bell That Never Rang', worth: 90, weight: 3 }],
  },
  houndsmoor: {
    things: [
      ['Hunting horn', { name: 'silver hunting horn', worth: 32, weight: 0.8, rooms: ['kitchen'] }],
      ['Salt cellar', { name: 'golden salt cellar', worth: 45, weight: 1, rooms: ['great hall'] }],
      ['Ruby collar', { name: 'collar of rubies', worth: 60, weight: 0.5, rooms: ['chapel'] }],
    ],
    prize: ['Moor Cup', { name: 'Moor Cup', worth: 150, weight: 5 }],
  },
  goosemere: {
    things: [
      ['Silver ewer', { name: 'swan-necked jug', worth: 42, weight: 1.5, rooms: ['great hall', 'kitchen'] }],
      ['Scent bottle', { name: 'peacock-blue scent bottle', worth: 55, weight: 0.3, rooms: ['bath room', 'best bedchamber'] }],
      ['Silver frog', { name: 'silver frog', worth: 65, weight: 0.9, rooms: ['cloister', 'games room'] }],
      ['Jewelled book', { name: 'jewelled book', worth: 75, weight: 2.5, rooms: ['library', 'chapel', 'cloister'] }],
      ['Pearl fan', { name: 'fan of pearl', worth: 88, weight: 0.2, rooms: ['best bedchamber', 'bath room'] }],
    ],
    prize: ['Golden Egg', { name: 'Golden Egg', worth: 240, weight: 7 }],
  },
  bearbridge: {
    things: [
      ['Golden king', { name: 'carved chess king', worth: 58, weight: 0.8, rooms: ['games room', 'study'] }],
      ['Silver trout', { name: 'silver trout', worth: 72, weight: 1.2, rooms: ['mill', 'great hall', 'kitchen'] }],
      ['Amber necklace', { name: 'amber necklace', worth: 95, weight: 0.3, rooms: ['best bedchamber', 'bath room'] }],
      ['Golden beehive', { name: 'little golden beehive', worth: 110, weight: 2, rooms: ['library', 'chapel'] }],
      ['Golden scales', { name: 'tollkeeper’s golden scales', worth: 130, weight: 2.5, rooms: ['study', 'mill'] }],
    ],
    prize: ['Honey Pot', { name: 'Honey Pot', worth: 380, weight: 20 }],
  },
  owlscar: {
    things: [
      ['Emerald spectacles', { name: 'emerald spectacles', worth: 80, weight: 0.1, rooms: ['library', 'study'] }],
      ['Jet owl', { name: 'jet owl', worth: 105, weight: 1.1, rooms: ['great hall', 'chapel', 'games room'] }],
      ['Star globe', { name: 'silver star globe', worth: 140, weight: 3, rooms: ['study', 'library'] }],
      ['Diamond hourglass', { name: 'hourglass of diamond dust', worth: 165, weight: 0.9, rooms: ['bath room', 'best bedchamber'] }],
      ['Astrolabe', { name: 'astrolabe', worth: 190, weight: 1.5, rooms: ['study', 'library'] }],
    ],
    prize: ['Orrery', { name: 'Orrery', worth: 560, weight: 30 }],
  },
  foxhall: {
    things: [
      // Worth nothing to anybody else, and put only where the crown is taken after it.
      ['Fox cub portrait', { name: 'portrait of a fox cub', worth: 0, weight: 0.6, says: 'That one’s not for selling.' }],
      ['Gold candlestick', { name: 'solid gold candlestick', worth: 120, weight: 3, rooms: ['great hall', 'chapel'] }],
      ['Ruby goblet', { name: 'ruby goblet', worth: 155, weight: 0.8, rooms: ['kitchen', 'games room'] }],
      ['Golden hen', { name: 'golden hen', worth: 210, weight: 4, rooms: ['kitchen', 'library'] }],
      ['Jewel casket', { name: 'jewel casket', worth: 270, weight: 4, rooms: ['best bedchamber', 'bath room'] }],
    ],
    prize: ['Crown', { name: 'crown', worth: 1000, weight: 12 }],
  },
};

type Own = Exclude<Hoard, 'mixed'>;
const OWNERS = Object.keys(HOARD) as Own[];

export const LOOT: Readonly<Partial<Record<ThingKind, Loot>>> = Object.fromEntries(
  OWNERS.flatMap((of) => [...HOARD[of].things, HOARD[of].prize].map(([kind, one]) => [kind, { ...one, of }])));

/** What a castle's heist is about: its own great prize, or in a castle that is nobody's any but the crown, by its seed. */
export function greatPrizeOf(hoard: Hoard, seed: number): GreatPrize {
  if (hoard !== 'mixed') return HOARD[hoard].prize[0];
  const rng = createRng((seed * 7_919) ^ 0x10_07);
  rng();
  return HOARD[OWNERS[Math.floor(rng() * (OWNERS.length - 1))]].prize[0];
}
/** The one on the stand in a castle's top room. */
export const prizeOf = ({ recipe, seed }: Pick<FloorPlan, 'recipe' | 'seed'>): GreatPrize => greatPrizeOf(recipe.hoard, seed);

/** The great prize among these things, if it is there. */
export const prizeAmong = (kinds: readonly ThingKind[]): GreatPrize | undefined => kinds.find(isGreatPrize);

const worthOf = (kind: ThingKind): number => LOOT[kind]?.worth ?? 0;

/**
 * An ask with the castle's own things in it. What it asks for in a room is only the sort of thing that is found there:
 * here each becomes one of the castle's, dearer in each round than in the one before, and in each round where it is most
 * at home. Where the castle has fewer things than that, the rounds with most go without, and none is left with nothing.
 */
export function dealLoot<Ask extends Pick<HeistAsk, 'stops' | 'places'>>(ask: Ask, hoard: Hoard, seed: number): Ask {
  const rng = createRng((seed * 15_485_863) ^ 0x1007);
  const prize = greatPrizeOf(hoard, seed);
  const last = Math.max(...ask.stops.map(({ round = 1 }) => round));
  const having = ask.stops.filter(({ thing }) => thing && !isGreatPrize(thing));
  const all = (hoard === 'mixed' ? OWNERS.flatMap((of) => HOARD[of].things) : HOARD[hoard].things).map(([kind]) => kind).filter((kind) => worthOf(kind) < worthOf(prize));
  // What is worth nothing is taken beside the great prize, or not at all.
  const [keepsakes, dear] = [all.filter((kind) => worthOf(kind) === 0), all.filter((kind) => worthOf(kind) > 0)];

  const rounds = new Map<number, HeistStop[]>();
  for (const stop of having) rounds.set(stop.round ?? 1, [...rounds.get(stop.round ?? 1) ?? [], stop]);
  const kept = [...rounds.entries()].sort(([a], [b]) => a - b).map(([round, stops]) => ({ round, stops: [...stops] }));
  const count = () => kept.reduce((sum, { stops }) => sum + stops.length, 0);
  const keepsake = hoard !== 'mixed' && kept.at(-1)?.round === last && kept.at(-1)!.stops.length > 1 ? keepsakes[0] : undefined;
  // A place that the castle makes for the heist has its thing whatever else goes without: somebody crosses a floor for it.
  const isMeant = ({ id }: HeistStop) => ask.places?.some(({ by }) => by.some((use) => 'at' in use && use.at === id)) ?? false;
  while (count() > dear.length + (keepsake ? 1 : 0)) {
    const { stops } = kept.reduce((most, one) => (one.stops.length >= most.stops.length ? one : most));
    const spare = stops.filter((stop) => !isMeant(stop)).at(-1) ?? stops.at(-1)!;
    stops.splice(stops.indexOf(spare), 1);
  }

  // So many of them as there are places, the least of them first.
  const left = [...dear];
  while (left.length > count() - (keepsake ? 1 : 0)) left.splice(Math.floor(rng() * left.length), 1);
  left.sort((a, b) => worthOf(a) - worthOf(b));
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
