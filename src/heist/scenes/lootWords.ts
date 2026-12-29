// What Fox says as the briefing opens (#408; Ed, 2026-12-28: "a quick job, in and out. This is [castle]. First up, a
// jewelled bracelet, hidden in the master bedroom. Second, [etc]"): what there is to take, counted off, the shallowest
// first and the great prize last, and whoever is locked up in their place among it ("check in on an old friend"). What a thing is
// worth is never said in a number (Ed, the same day). The film cuts to each as he says it (src/tavern/opening.ts, lootShots.ts). What sort of job it
// is, which he says before that, is in src/tavern/briefing.ts.
import { CREW_NAMES, type CrewName } from '../ask';
import { isFoxAlone } from '../alone';
import { our } from '../crewNames';
import { LOOT } from '../loot';
import { called, floorName, type NamedRoom } from '../places';
import type { ThingKind } from '../../play/carry';
import type { Friend } from '../friend';
import type { Beat, Plan, PlanSet } from '../plan';

/**
 * How Fox names each thing: by what makes it worth stealing, which is what it is made of or whose it is, and plainly (Ed,
 * 2026-12-28: "a jug made from pure silver", "a ruby necklace belonging to the duke's daughter"). Heard once, at speed, by
 * somebody who is looking at the picture. Never a number, and a dry word for one thing in a heist at the most. Whose they
 * are is each castle's own, the same few people all through it, the ones in its house's portraits (docs/PAINTINGS.md):
 * those are in the table on #410. The room comes after the first sentence. By the thing's kind: those of each castle's
 * own hoard are here before the things themselves are, and a kind that is not here has its name.
 */
export const WANTED: Readonly<Record<string, readonly string[]>> = {
  // Mousehold: the baron, the baroness, and their daughter.
  'Silver thimble': ['a thimble, pure silver'],
  Bracelet: ['a jewelled bracelet belonging to the baron’s daughter'],
  'Golden teapot': ['a teapot made from solid gold'],
  // Belfry Crag: the bishop, his sister, and the old bell-ringer.
  'Moonstone earrings': ['a pair of moonstone earrings belonging to the bishop’s sister'],
  'Silver hand bell': ['a hand bell made from pure silver'],
  Reliquary: ['the bishop’s own reliquary, covered in gold'],
  // Houndsmoor: the old duke, the young duke, and his favourite hound.
  'Hunting horn': ['a silver hunting horn that a king gave to the old duke'],
  'Salt cellar': ['a salt cellar made from solid gold'],
  'Ruby collar': ['a collar of rubies. Somebody was a good dog'],
  // Goosemere: the countess, her mother, and her confessor.
  'Silver ewer': ['a jug made from pure silver'],
  'Scent bottle': ['a scent bottle belonging to the countess'],
  'Silver frog': ['a frog made from pure silver'],
  'Jewelled book': ['a prayer book with jewels all over its cover'],
  'Pearl fan': ['a fan made from mother-of-pearl, belonging to the countess’s mother'],
  // Bearbridge: the tollkeeper, his wife, and the judge.
  'Golden king': ['a chess king made from solid gold'],
  'Silver trout': ['a trout made from pure silver'],
  'Amber necklace': ['an amber necklace belonging to the tollkeeper’s wife'],
  'Golden beehive': ['a tiny beehive made from solid gold'],
  'Golden scales': ['the tollkeeper’s own scales, made from solid gold'],
  // Owlscar: the astronomer, his widowed sister, and the night watchman.
  'Emerald spectacles': ['the astronomer’s spectacles, set with emeralds'],
  'Jet owl': ['an owl carved from a single piece of jet'],
  'Star globe': ['a globe of the stars, made from pure silver'],
  'Diamond hourglass': ['an hourglass filled with diamond dust'],
  Astrolabe: ['the astronomer’s own astrolabe'],
  // Foxhall: Fox's grandmother, his uncle, and himself as a cub.
  'Fox cub portrait': ['a portrait of a fox cub. That one’s not for selling'],
  'Gold candlestick': ['a candlestick made from solid gold'],
  'Ruby goblet': ['a goblet set with rubies, belonging to my uncle'],
  'Golden hen': ['a hen made from solid gold'],
  'Jewel casket': ['a jewel casket belonging to the lady of the house'],
  'Jewelled bracelet': ['a jewelled bracelet belonging to the lady of the house'],
};
/** Several of what a castle's set is of. */
const SEVERAL: Readonly<Record<string, string>> = {
  'Scent bottle': 'scent bottles belonging to the countess', 'Amber necklace': 'amber necklaces belonging to the tollkeeper’s wife',
  'Star globe': 'globes of the stars, made from pure silver', 'Gold candlestick': 'candlesticks made from solid gold',
};
/** And for what a heist is about, which comes last: the crown, or a castle's own great prize. */
export const PRIZES: Readonly<Record<string, string>> = {
  Crown: 'And the crown', 'Golden cheese': 'And the big one, a cheese made from solid gold', 'Jewelled bell': 'And the big one, a golden bell set with jewels', 'Hunting cup': 'And the big one, the duke’s hunting cup, made from solid gold',
  'Golden egg': 'And the big one, an egg made from solid gold', 'Honey pot': 'And the big one, a honey pot made from solid gold', Orrery: 'And the big one, the sun and all its planets, in gold and jewels',
};
export const COUNTED = ['First up,', 'Second,', 'Third,', 'Then', 'And then'] as const;

/** The most that there is time for, the great prize among them: some 15 s in all. */
export const MOST = 5;

/** Something that the film shows: where, in which room, and whether it is somebody locked up there, or what the heist is about. */
export interface Shown { readonly at?: { readonly x: number; readonly y: number; readonly z: number }; /** Which thing it is, and how it is turned. */ readonly kind?: ThingKind; readonly turn?: number; readonly room: string; readonly friend?: Friend; readonly isPrize?: true }
/** A line, and the one thing that is shown with it, or a few of the pieces of a set, one after another. */
export interface ToSee { readonly words: string; readonly shown: readonly Shown[]; readonly kind?: string }
/** So many of a set's pieces are shown. */
const PIECES_SHOWN = 3;

const isPrize = ({ item }: Beat) => item !== undefined && item.kind in PRIZES;

/** So many words, with where it is after the first sentence of them. */
function placed(words: string, { where }: Beat, names: ReadonlyMap<string, NamedRoom>): string {
  const [thing, after] = words.split('. ');
  const room = names.get(where.room);
  // Ed's own way for a bedchamber.
  const at = !room ? '' : room.kind === 'topRoom' ? ', at the very top' : `, ${/bedchamber/.test(room.name) ? 'hidden in' : 'in'} ${called(room)}`;
  return `${thing}${at}${after ? `. ${words.slice(thing.length + 2)}` : ''}.`;
}
const wantedOf = (kind: ThingKind, seed: number): string => {
  const own = WANTED[kind] ?? [`the ${LOOT[kind]?.name ?? kind.toLowerCase()}`];
  return own[Math.abs(seed) % own.length];
};
/** "a golden salt cellar, in plain sight in the great hall.", or "a jewel casket, in the best bedchamber. It's locked, so it's good." */
function told(beat: Beat, names: ReadonlyMap<string, NamedRoom>, seed: number): string {
  return placed(wantedOf(beat.item!.kind, seed), beat, names);
}

/** Whoever is locked up here, among the things, as they come to them. Two strangers had walked for three minutes and more before they learnt from a whisper through the bars that anybody was. */
/**
 * Why we cannot do without whoever is locked up, in a few words: what they are for in the crew (#161: the first fresh players
 * took the mouse for somebody only to be freed).
 */
export const NEEDED: Readonly<Record<Exclude<CrewName, 'fox'>, string>> = {
  mouse: 'and we need her: she does the locks',
  bat: 'and we need him: he flies where nobody walks',
  dachshund: 'and we need her: she breaks through walls',
};

function friendIn(who: CrewName, i: number): string {
  if (who === 'fox') return `${i ? COUNTED[i] : 'First,'} there’s me. They have me in the dungeon.`;
  return `${i ? `${COUNTED[i]} an old friend.` : 'First, we check in on an old friend.'} They have ${our(who)} in the dungeon, ${NEEDED[who]}.`;
}

/** Fox by himself, of whoever is locked up: why he cannot do without them (Ed, 2026-12-29, #161). */
const CANNOT: Readonly<Record<Exclude<CrewName, 'fox'>, string>> = {
  mouse: 'I can’t do locks. She can.', bat: 'I can’t fly. He can.', dachshund: 'I can’t go through walls. She can.',
};
const SWIPES = 'maybe I can swipe some goodies:';
/** So he says what there is to take, one thing in each picture of the film, and all of it one sentence: "And while I’m there, maybe I can swipe some goodies: a thimble, pure silver," and then "and a teapot made from solid gold." */
function goodies(things: readonly string[], hasFriend: boolean): string[] {
  return things.map((thing, i) => {
    const isLast = i === things.length - 1;
    // A dry word after one of them would end the sentence.
    const own = isLast ? `${thing}.` : `${thing.split('. ')[0]},`;
    return i === 0 ? `${hasFriend ? `And while I’m there, ${SWIPES}` : `M${SWIPES.slice(1)}`} ${own}` : isLast ? `And ${own}` : `${own[0].toUpperCase()}${own.slice(1)}`;
  });
}

/** A set, counted and placed: "six candlesticks made from solid gold, spread throughout the sixth floor". */
function setTold({ kind, pieces }: Pick<PlanSet, 'kind' | 'pieces'>): string {
  const floors = [...new Set(pieces.map(({ floor }) => floor))].sort((a, b) => a - b).map((floor) => `the ${floorName(floor)}`);
  return `${NUMBERS[pieces.length] ?? pieces.length} ${SEVERAL[kind] ?? `${LOOT[kind]?.name ?? kind.toLowerCase()}s`}, spread throughout ${floors.join(' and ')}.`;
}
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];

const shownIn = ({ item, friend, where: { room } }: Beat): Shown => ({ ...(item && { at: item.at, kind: item.kind, turn: item.turn }), room, ...(friend && { friend }) });

/** What is shown and counted off: all of it if there is time, or else what is deepest in of each round, and whoever is locked up; the shallowest first, then a set, and the great prize last. Where a castle opens with its set, it is told of first of all: six gold candlesticks are the way to say "this is the big one" (Ed, 2026-12-28). */
export function toSee({ beats, seed, set, crew }: Pick<Plan, 'beats' | 'seed' | 'set'> & Partial<Pick<Plan, 'crew'>>, names: ReadonlyMap<string, NamedRoom>, opensWithSet = false): ToSee[] {
  const all = beats.filter((beat) => (beat.item && !isPrize(beat)) || (beat.friend && !beat.isBackup));
  const prize = beats.find(isPrize);
  const most = MOST - (prize ? 1 : 0) - (set ? 1 : 0);
  const isDeepest = (one: Beat) => !all.some((other) => other.item && other.round === one.round && all.indexOf(other) > all.indexOf(one));
  // With no time for one of each round either, it is the first that goes without.
  const deepest = all.filter((one) => one.friend || isDeepest(one));
  const spare = deepest.length - most;
  const shown = all.length <= most ? all : deepest.filter((one, i) => one.friend || i === 0 || deepest.slice(1, i + 1).filter(({ friend }) => !friend).length > spare);
  const pieces = (i: number): ToSee[] => (set ? [{ words: `${COUNTED[i]} ${setTold(set)}`, shown: set.pieces.filter((_, i, { length }) => i % Math.ceil(length / PIECES_SHOWN) === 0).map(({ at, room, turn }) => ({ at, room, turn, kind: set.kind })), kind: set.kind }] : []);
  const big = prize ? [{ words: placed(PRIZES[prize.item!.kind], prize, names), shown: [{ ...shownIn(prize), isPrize: true as const }], kind: prize.item!.kind }] : [];
  if (crew && isFoxAlone(crew)) {
    // Whom he goes for, and what he may take besides: not counted off, for there is nobody to count for, and no rooms, for he knows the place.
    const [friends, things] = [shown.filter(({ friend }) => friend), shown.filter(({ friend }) => !friend)];
    const wanted = [...things.map(({ item }) => item!.kind).map((kind) => wantedOf(kind, seed)), ...(set ? [setTold(set)] : [])];
    const seen = [...things.map((beat): Omit<ToSee, 'words'> => ({ shown: [shownIn(beat)], kind: beat.item!.kind })), ...pieces(0)];
    return [
      ...friends.map((beat): ToSee => { const who = beat.friend!.who; return { words: who === 'fox' ? friendIn(who, 0) : `They have ${our(who)} in the dungeon. ${CANNOT[who]}`, shown: [shownIn(beat)] }; }),
      ...goodies(wanted.map((words) => words.replace(/\.$/, '')), friends.length > 0).map((words, i): ToSee => ({ ...seen[i], words })),
      ...big,
    ];
  }
  const first = opensWithSet ? pieces(0) : [];
  return [
    ...first,
    ...shown.map((beat, nth): ToSee => { const i = nth + first.length; return { words: beat.friend ? friendIn(beat.friend.who, i) : `${COUNTED[i]} ${told(beat, names, seed)}`, shown: [shownIn(beat)], ...(beat.item && { kind: beat.item.kind }) }; }),
    ...(first.length ? [] : pieces(shown.length)),
    ...big,
  ];
}

/** At the offer to leave or go deeper: what is deepest in of the round that would be next, with its words. */
export function atStake({ beats, seed }: Pick<Plan, 'beats' | 'seed'>, done: number, names: ReadonlyMap<string, NamedRoom>): ToSee | undefined {
  const left = beats.slice(done).filter((beat) => beat.item && beat.kind !== 'out');
  if (!left.length) return undefined;
  const next = Math.min(...left.map(({ round = 1 }) => round));
  const beat = left.filter(({ round = 1 }) => round === next).at(-1)!;
  const words = isPrize(beat) ? placed(PRIZES[beat.item!.kind].replace(/^And (the big one, )?/, ''), beat, names) : told(beat, names, seed);
  return { words: `${words[0].toUpperCase()}${words.slice(1)}`, shown: [{ ...shownIn(beat), ...(isPrize(beat) && { isPrize: true as const }) }], kind: beat.item!.kind };
}

/** What Fox says by himself in a castle where one of the crew is locked up, and with some of these things in it, for whoever records it: any of them first, and any other last. */
export const everyLineAlone = (kinds: readonly ThingKind[], who: Exclude<CrewName, 'fox'>): string[] => [
  `They have ${our(who)} in the dungeon. ${CANNOT[who]}`, ...new Set(kinds.flatMap((one) => kinds.filter((other) => other !== one).flatMap((other) => goodies([wantedOf(one, 0), wantedOf(other, 0)], true)))),
];

/** Every line of these, for whoever records them: each thing counted, and in each place, named as `places` has them. */
export function everyLootLine(places: readonly string[]): string[] {
  const names = new Map(places.map((name, i) => [`${i}`, { name: name.replace(/^the /, ''), isOnly: true }] as [string, NamedRoom]));
  const top = new Map([['0', { name: 'crown room', kind: 'topRoom' } as NamedRoom]]);
  const beatOf = (kind: string, room: number) => ({ item: { kind }, round: 1, where: { room: `${room}` } }) as unknown as Beat;
  return [
    ...Object.entries(WANTED).flatMap(([kind, ways]) => places.flatMap((_, i) => ways.flatMap((_, seed) => [...COUNTED.map((counted) => `${counted} ${told(beatOf(kind, i), names, seed)}`), atStake({ beats: [beatOf(kind, i)], seed }, 0, names)!.words]))),
    ...Object.keys(PRIZES).flatMap((kind) => { const plan = { beats: [beatOf(kind, 0)], seed: 0 }; return [toSee(plan, top)[0].words, atStake(plan, 0, top)!.words]; }),
    ...CREW_NAMES.flatMap((who) => COUNTED.map((_, i) => friendIn(who, i))),
    ...(Object.keys(SEVERAL) as PlanSet['kind'][]).flatMap((kind) => [3, 4, 5, 6].flatMap((many) => Array.from({ length: 7 }, (_, floor) => [[floor + 1], [floor + 1, floor + 2]]).flat().flatMap((floors) => COUNTED.map((counted) => `${counted} ${setTold({ kind, pieces: Array.from({ length: many }, (_, i) => ({ floor: floors[i % floors.length] }) as PlanSet['pieces'][number]) })}`)))),
  ];
}
