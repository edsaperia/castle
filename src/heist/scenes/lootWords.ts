// What Fox says as the briefing opens (#408; Ed, 2026-12-28: "a quick job, in and out. This is [castle]. First up, a
// jewelled bracelet, hidden in the master bedroom. Second, [etc]"): what there is to take, counted off, the shallowest
// first and the great prize last, and whoever is locked up in their place among it ("check in on an old friend"). What a thing is
// worth is never said in a number (Ed, the same day). The film cuts to each as he says it (src/tavern/opening.ts, lootShots.ts). What sort of job it
// is, which he says before that, is in src/tavern/briefing.ts.
import { CREW_NAMES, type CrewName } from '../ask';
import { NAMES } from '../crewNames';
import { LOOT } from '../loot';
import { called, type NamedRoom } from '../places';
import type { Beat, Plan } from '../plan';

/**
 * Fox's own words for each thing, one or another by the castle's seed: what it is, and why one would want it, never in a
 * number. The room comes after the first sentence. By the thing's kind: those of each castle's own hoard (#410) are here
 * before the things themselves are; a kind that is not here has its name.
 */
export const WANTED: Readonly<Record<string, readonly string[]>> = {
  'Silver ewer': ['the good silver jug', 'a silver jug. It never poured anything cheap'],
  'Salt cellar': ['a golden salt cellar', 'a golden salt cellar, in plain sight', 'a golden salt cellar. It fits in a pocket'],
  Reliquary: ['a reliquary nobody has opened in years', 'a golden reliquary. We don’t ask what’s in it'],
  'Jewelled book': ['a jewelled book that nobody reads', 'a jewelled book. We’re not after the story'],
  'Golden king': ['a golden king, off the chess table', 'a golden chess king. His side was losing'],
  Astrolabe: ['an astrolabe older than the castle', 'an astrolabe. It finds the stars, and it finds a buyer'],
  'Scent bottle': ['a scent bottle worth more than the bath', 'a scent bottle. One drop is a week’s wages'],
  'Jewel casket': ['a jewel casket, heavier than it looks', 'a jewel casket. It’s locked, so it’s good'],
  // Mousehold's.
  'Silver thimble': ['a silver thimble, with a pearl in it', 'a silver thimble. Small things add up'],
  Bracelet: ['a jewelled bracelet', 'a jewelled bracelet. Nobody’s wearing it'],
  'Golden teapot': ['a tiny gold teapot', 'a tiny gold teapot. It pours one cup'],
  // Belfry Crag's.
  'Moonstone earrings': ['a pair of moonstone earrings', 'moonstone earrings. Small enough to lose, so we don’t'],
  'Silver hand bell': ['a silver hand bell', 'a silver hand bell. We hold it by the clapper'],
  // Houndsmoor's.
  'Hunting horn': ['a silver hunting horn', 'a silver hunting horn. Nobody blows it'],
  'Ruby collar': ['a collar of rubies', 'a collar of rubies. Somebody was a good dog'],
  // Goosemere's.
  'Silver frog': ['a silver frog', 'a silver frog. It won’t make a sound'],
  'Pearl fan': ['a fan of pearl', 'a fan of pearl. It weighs nothing'],
  // Bearbridge's.
  'Silver trout': ['a silver trout', 'a silver trout. The one that doesn’t get away'],
  'Amber necklace': ['an amber necklace', 'an amber necklace. There’s a bee in it'],
  'Golden beehive': ['a little golden beehive', 'a little golden beehive. Nobody’s home'],
  'Golden scales': ['the tollkeeper’s golden scales', 'the tollkeeper’s golden scales. They were never fair'],
  // Owlscar's.
  'Emerald spectacles': ['a pair of emerald spectacles', 'emerald spectacles. They’ll want those back'],
  'Jet owl': ['a jet owl', 'a jet owl. That one doesn’t turn its head'],
  'Star globe': ['a silver star globe', 'a silver star globe. All the sky, and it rolls'],
  'Diamond hourglass': ['an hourglass of diamond dust', 'an hourglass of diamond dust. That’s time well spent'],
  // Foxhall's.
  'Fox cub portrait': ['a portrait of a fox cub. That one’s not for selling'],
  'Gold candlestick': ['a solid gold candlestick', 'a solid gold candlestick. Mind the wax'],
  'Ruby goblet': ['a ruby goblet', 'a ruby goblet. My uncle’s'],
  'Golden hen': ['a golden hen', 'a golden hen. She’s sitting on nothing. I checked'],
};
/** And for what a heist is about, which comes last: the crown, or a castle's own great prize. */
export const PRIZES: Readonly<Record<string, string>> = {
  Crown: 'And the crown', 'Golden cheese': 'And the big one, a golden cheese', 'Jewelled bell': 'And the big one, a jewelled bell that never rang', 'Hunting cup': 'And the big one, the golden hunting cup',
  'Golden egg': 'And the big one, a golden egg. Still warm', 'Honey pot': 'And the big one, a golden honey pot the size of a barrel', Orrery: 'And the big one, an orrery, still turning',
};
export const COUNTED = ['First up,', 'Second,', 'Third,', 'Then', 'And then'] as const;

/** The most that there is time for, the great prize among them: some 15 s in all. */
export const MOST = 5;

export interface ToSee { readonly beat: Beat; readonly words: string }

const isPrize = ({ item }: Beat) => item !== undefined && item.kind in PRIZES;

/** So many words, with where it is after the first sentence of them. */
function placed(words: string, { where }: Beat, names: ReadonlyMap<string, NamedRoom>): string {
  const [thing, after] = words.split('. ');
  const room = names.get(where.room);
  const at = !room ? '' : room.kind === 'topRoom' ? ', at the very top' : `${/in plain sight$/.test(thing) ? '' : ','} in ${called(room)}`;
  return `${thing}${at}${after ? `. ${words.slice(thing.length + 2)}` : ''}.`;
}
/** "a golden salt cellar, in plain sight in the great hall.", or "a jewel casket, in the best bedchamber. It's locked, so it's good." */
function told(beat: Beat, names: ReadonlyMap<string, NamedRoom>, seed: number): string {
  const { kind } = beat.item!;
  const own = WANTED[kind] ?? [`the ${LOOT[kind]?.name ?? kind.toLowerCase()}`];
  return placed(own[Math.abs(seed) % own.length], beat, names);
}

/** Whoever is locked up here, among the things, as they come to them. Two strangers had walked for three minutes and more before they learnt from a whisper through the bars that anybody was. */
function friendIn(who: CrewName, i: number): string {
  if (who === 'fox') return `${i ? COUNTED[i] : 'First,'} there’s me. They have me in the dungeon.`;
  return `${i ? `${COUNTED[i]} an old friend.` : 'First, we check in on an old friend.'} They have ${NAMES[who]} in the dungeon.`;
}

/** What is shown and counted off: all of it if there is time, or else what is deepest in of each round, and whoever is locked up; the shallowest first, and the great prize last. */
export function toSee({ beats, seed }: Pick<Plan, 'beats' | 'seed'>, names: ReadonlyMap<string, NamedRoom>): ToSee[] {
  const all = beats.filter((beat) => (beat.item && !isPrize(beat)) || (beat.friend && !beat.isBackup));
  const prize = beats.find(isPrize);
  const isShort = all.length + (prize ? 1 : 0) > MOST;
  const shown = isShort ? all.filter((one) => one.friend || !all.some((other) => other.item && other.round === one.round && all.indexOf(other) > all.indexOf(one))).slice(0, MOST - 1) : all;
  return [...shown.map((beat, i) => ({ beat, words: beat.friend ? friendIn(beat.friend.who, i) : `${COUNTED[i]} ${told(beat, names, seed)}` })), ...(prize ? [{ beat: prize, words: placed(PRIZES[prize.item!.kind], prize, names) }] : [])];
}

/** At the offer to leave or go deeper: what is deepest in of the round that would be next, with its words. */
export function atStake({ beats, seed }: Pick<Plan, 'beats' | 'seed'>, done: number, names: ReadonlyMap<string, NamedRoom>): ToSee | undefined {
  const left = beats.slice(done).filter((beat) => beat.item && beat.kind !== 'out');
  if (!left.length) return undefined;
  const next = Math.min(...left.map(({ round = 1 }) => round));
  const beat = left.filter(({ round = 1 }) => round === next).at(-1)!;
  const words = isPrize(beat) ? placed(PRIZES[beat.item!.kind].replace(/^And (the big one, )?/, ''), beat, names) : told(beat, names, seed);
  return { beat, words: `${words[0].toUpperCase()}${words.slice(1)}` };
}

/** Every line of these, for whoever records them: each thing counted, and in each place, named as `places` has them. */
export function everyLootLine(places: readonly string[]): string[] {
  const names = new Map(places.map((name, i) => [`${i}`, { name: name.replace(/^the /, ''), isOnly: true }] as [string, NamedRoom]));
  const top = new Map([['0', { name: 'crown room', kind: 'topRoom' } as NamedRoom]]);
  const beatOf = (kind: string, room: number) => ({ item: { kind }, round: 1, where: { room: `${room}` } }) as unknown as Beat;
  return [
    ...Object.entries(WANTED).flatMap(([kind, ways]) => places.flatMap((_, i) => ways.flatMap((_, seed) => [...COUNTED.map((counted) => `${counted} ${told(beatOf(kind, i), names, seed)}`), atStake({ beats: [beatOf(kind, i)], seed }, 0, names)!.words]))),
    ...Object.keys(PRIZES).flatMap((kind) => { const plan = { beats: [beatOf(kind, 0)], seed: 0 }; return [toSee(plan, top)[0].words, atStake(plan, 0, top)!.words]; }),
    ...CREW_NAMES.flatMap((who) => COUNTED.map((_, i) => friendIn(who, i))),
  ];
}
