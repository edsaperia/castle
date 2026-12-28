// What Fox says as the briefing opens (#408; Ed, 2026-12-28: "a quick job, in and out. This is [castle]. First up, a
// jewelled bracelet, hidden in the master bedroom. Second, [etc]"): what there is to take, counted off, the shallowest
// first and the crown last. The film cuts to each as he says it (src/tavern/opening.ts, lootShots.ts). What sort of job it
// is, which he says before that, is in src/tavern/briefing.ts.
import type { ThingKind } from '../../play/carry';
import { LOOT } from '../loot';
import { called, type NamedRoom } from '../places';
import type { Beat, Plan } from '../plan';

/** Fox's own words for each thing, one or another by the castle's seed: what it is, and why one would want it. The room comes after the first sentence. */
export const WANTED: Partial<Record<ThingKind, readonly string[]>> = {
  'Silver ewer': ['the good silver jug', 'a silver jug, heavier than it looks'],
  'Salt cellar': ['a golden salt cellar', 'a golden salt cellar, in plain sight', 'a golden salt cellar. It fits in a pocket'],
  Reliquary: ['a reliquary nobody has opened in years', 'a golden reliquary. We don’t ask what’s in it'],
  'Jewelled book': ['a jewelled book that nobody reads', 'a jewelled book. We’re not after the story'],
  'Golden king': ['a golden king, off the chess table', 'a golden chess king. His side was losing'],
  Astrolabe: ['an astrolabe worth sixty', 'an astrolabe. It finds the stars, and it finds a buyer'],
  'Scent bottle': ['a scent bottle worth more than the bath', 'a scent bottle. One drop is a week’s wages'],
  'Jewel casket': ['a jewel casket. Eighty, and it rattles', 'a jewel casket. It’s locked, so it’s good'],
};
export const COUNTED = ['First up,', 'Second,', 'Third,', 'Then', 'And then'] as const;
export const THE_CROWN = 'And the crown, at the very top.';

/** The most that there is time for, the crown among them: some 15 s in all. */
export const MOST = 5;

export interface ToSee { readonly beat: Beat; readonly words: string }

const worthOf = ({ item }: Beat) => LOOT[item!.kind]?.worth ?? 0;
/** The best of some beats' things. */
const best = (beats: readonly Beat[]) => beats.reduce((one, other) => (worthOf(other) > worthOf(one) ? other : one));
const isCrown = ({ item }: Beat) => item?.kind === 'Crown';

const place = ({ where }: Beat, names: ReadonlyMap<string, NamedRoom>) => { const own = names.get(where.room); return own ? called(own) : undefined; };
/** "a golden salt cellar, in plain sight in the great hall", or of what is worth a sentence of its own, "a jewel casket, in the best bedchamber. Eighty, and it rattles". */
function told(beat: Beat, names: ReadonlyMap<string, NamedRoom>, seed: number): string {
  const { kind } = beat.item!;
  const own = WANTED[kind] ?? [`the ${LOOT[kind]?.name ?? kind.toLowerCase()}`];
  const [thing, after] = own[Math.abs(seed) % own.length].split('. ');
  const room = place(beat, names);
  const where = room ? `${/in plain sight$/.test(thing) ? '' : ','} in ${room}` : '';
  return `${thing}${where}${after ? `. ${after}` : ''}`;
}

/** What is shown and counted off: all of it if there is time, or else the best of each round; the shallowest first, and the crown last. */
export function toSee({ beats, seed }: Pick<Plan, 'beats' | 'seed'>, names: ReadonlyMap<string, NamedRoom>): ToSee[] {
  const things = beats.filter((beat) => beat.item && !isCrown(beat));
  const rounds = [...new Set(things.map(({ round }) => round))];
  const crown = beats.find(isCrown);
  const shown = things.length + (crown ? 1 : 0) <= MOST ? things : rounds.slice(0, MOST - 1).map((round) => best(things.filter((one) => one.round === round)));
  return [...shown.map((beat, i) => ({ beat, words: `${COUNTED[i]} ${told(beat, names, seed)}.` })), ...(crown ? [{ beat: crown, words: THE_CROWN }] : [])];
}

/** At the offer to leave or go deeper: the best of the round that would be next, with its words. */
export function atStake({ beats, seed }: Pick<Plan, 'beats' | 'seed'>, done: number, names: ReadonlyMap<string, NamedRoom>): ToSee | undefined {
  const left = beats.slice(done).filter((beat) => beat.item && beat.kind !== 'out');
  if (!left.length) return undefined;
  const next = Math.min(...left.map(({ round = 1 }) => round));
  const beat = best(left.filter(({ round = 1 }) => round === next));
  const words = isCrown(beat) ? 'The crown, at the very top' : told(beat, names, seed);
  return { beat, words: `${words[0].toUpperCase()}${words.slice(1)}.` };
}

/** Every line of these, for whoever records them: each thing counted, and in each place, named as `places` has them. */
export function everyLootLine(places: readonly string[]): string[] {
  const things = (Object.keys(WANTED) as ThingKind[]).flatMap((kind) => places.map((_, i): Beat => ({ item: { kind }, round: 1, where: { room: `${i}` } }) as unknown as Beat));
  const names = new Map(places.map((name, i) => [`${i}`, { name: name.replace(/^the /, ''), isOnly: true }] as [string, NamedRoom]));
  const ways = things.flatMap((beat) => WANTED[beat.item!.kind]!.map((_, seed) => ({ beat, seed })));
  return [...ways.flatMap(({ beat, seed }) => [...COUNTED.map((counted) => `${counted} ${told(beat, names, seed)}.`), atStake({ beats: [beat], seed }, 0, names)!.words]), THE_CROWN, 'The crown, at the very top.'];
}
