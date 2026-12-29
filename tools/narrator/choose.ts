// Which phrases Fox is to record, from the lines of many castles: every phrase there is, but for the rare ones that others make
// up well ("the door by the green shield" + "on the left"). Plain data.
import { keysFor } from '../../src/narrator/pack';
import { thingName } from '../../src/heist/beats/pickUp';
import { EVERY_WORD, floorName } from '../../src/heist/places';
import { keyOf, phrasesOf, type Phrase } from '../../src/narrator/phrases';

/** In fewer than this share of the castles, a phrase that others make up has no recording of its own. */
const RARE = 0.75;

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

/** What a line may come to need that a few castles do not show: the sides, the colours, the floors and the numbers. */
const ATOMS = [
  ...['on the left', 'on the right', 'ahead on the left', 'ahead on the right', 'straight ahead', 'behind us', 'at the far end'].flatMap((side) => [`${side},`, `${side}.`]),
  ...['door', 'arch', 'stair', 'spiral stair', 'way through'].flatMap((what) => ['', 'nearer ', 'farther ', 'nearest ', 'far ', 'left-hand ', 'right-hand ', 'second ', 'third '].map((which) => `the ${which}${what},`)),
  ...['red', 'blue', 'green', 'gold', 'white', 'black'].flatMap((colour) => ['door', 'arch', 'stair', 'spiral stair', 'way through'].map((what) => `the ${what} by the ${colour} shield,`)),
  ...NUMBERS.slice(1, 9).flatMap((n, i) => (i ? [`up ${n} floors,`, `down ${n} floors,`, `${n} floors,`, `${n} more floors,`] : [`up ${n} floor,`, `down ${n} floor,`, `${n} floor,`, `${n} more floor,`])),
  ...['nine', 'ten', 'eleven', 'twelve'].map((n) => `${n} floors,`),
  ...NUMBERS.slice(1).map((n, i) => `about ${n} minute${i ? 's' : ''} for all of it.`),
  ...Array.from({ length: 18 }, (_, i) => `about ${i + 13} minutes for all of it.`),
  ...Array.from({ length: 9 }, (_, i) => floorName(i)).flatMap((floor) => [`the ${floor}.`, `to the ${floor}.`, `on the ${floor}.`, `on the ${floor},`]),
  ...['the gate', 'the way we came', 'our way over the wall', 'the passage under the wall'].flatMap((way) => ['behind us', 'on the left', 'on the right', 'straight ahead'].map((side) => `${way} is ${side},`)),
  ...['along this wall', 'round the corner'].flatMap((where) => [`${where},`, `${where}.`]),
  ...Array.from({ length: 9 }, (_, i) => `on the way to the ${i > 1 ? floorName(i).replace(/ floor$/, '') : floorName(i)}.`),
  'into a room with,', 'into a corridor with,', 'into another room with,', 'into another corridor with,', 'into another room.', 'into another corridor.', 'into another dark room.', 'into another dark corridor.', 'into a dark room.', 'into a dark corridor.',
  ...EVERY_WORD.takes.flatMap(({ kind, on }) => [`the ${thingName(kind)},`, `from ${on}.`]),
  ...EVERY_WORD.sights.map((sight) => `${sight}.`),
  ...EVERY_WORD.marks.map((mark) => `by ${mark},`),
  ...EVERY_WORD.rooms.flatMap(({ name, landmark }) => {
    const way = ['court'].includes(name) ? 'out into' : ['bridge', 'wall-walk'].includes(name) ? 'onto' : 'into';
    const one = /^[aeiou]/.test(name) ? 'an' : 'a';
    // There is never a second crown room, and "a stables" is not said.
    return [`${way} another ${name}.`, ...['the', ...(['crown room', 'stables'].includes(name) ? [] : [one])].flatMap((which) => [`${way} ${which} ${name}.`, `${which} ${name},`]), ...(landmark ? [`the one with ${landmark}.`] : [])];
  }),
];

/** Whoever does something, before what they do: "then our mouse" and "will pick the lock". */
const LED = /^((?:(?:then|here|and|so) )?(?:the|our) (?:mouse|bat|dog)(?: friend)?) (?!’|')(.+)$/;

/**
 * What is said of the crew in each of the ways they are spoken of (src/heist/crewNames.ts) is recorded in two, who and what,
 * for whole it would be three recordings for each thing that any of them does. What is said in one way only stays whole.
 */
function inTwo(seen: Map<string, { phrase: Phrase; castles: number }>): void {
  const led = [...seen].flatMap(([key, { phrase }]) => { const [, who, what] = phrase.words.match(LED) ?? []; return what ? [{ key, who, what, phrase }] : []; });
  const ways = new Map<string, Set<string>>();
  for (const { who, what } of led) ways.set(what, (ways.get(what) ?? new Set()).add(who.replace(/^(?:then|here|and|so) /, '')));
  for (const { key, who, what, phrase } of led) {
    if (ways.get(what)!.size < 3) continue;
    const { castles } = seen.get(key)!;
    seen.delete(key);
    const [does, leads] = [{ ...phrase, words: what }, { words: who, fall: 'goes on', breath: 0 } as const];
    seen.set(keyOf(does), { phrase: does, castles: Math.max(castles, seen.get(keyOf(does))?.castles ?? 0) });
    seen.set(keyOf(leads), { phrase: leads, castles: ALL });
  }
}
/** From where a side is told: "the second door on the right" and "as we step off". Whole, there would be one for each way out, side and beginning. */
const FROM_WHERE = /^(.+) (as we come in|from where we start|as we step off)$/;
/** And of a thing and what it stands on: "we take", "the silver frog" and "from the long table". */
const TAKEN = /^we take the .+ from .+$/;
function fromWhere(seen: Map<string, { phrase: Phrase; castles: number }>): void {
  for (const [key, { phrase }] of [...seen]) if (TAKEN.test(phrase.words)) seen.delete(key);
  for (const [key, { phrase, castles }] of [...seen]) {
    const [, side] = phrase.words.match(FROM_WHERE) ?? [];
    if (!side) continue;
    seen.delete(key);
    const own: Phrase = { words: side, fall: 'goes on', breath: 0 };
    seen.set(keyOf(own), { phrase: own, castles: Math.max(castles, seen.get(keyOf(own))?.castles ?? 0) });
  }
}
/** Kept, however few castles it was heard in. */
const ALL = Infinity;

/** `castles` has each castle's own lines; `always`, lines that are said whatever the castle; `seldom`, lines that have only to be possible. */
export function choosePhrases(castles: readonly (readonly string[])[], always: readonly string[] = [], seldom: readonly string[] = []): string[] {
  const seen = new Map<string, { phrase: Phrase; castles: number }>();
  const add = (lines: readonly string[], weight: number) => {
    const own = new Map(lines.flatMap(phrasesOf).map((phrase) => [keyOf(phrase), phrase]));
    for (const [key, phrase] of own) seen.set(key, { phrase, castles: (seen.get(key)?.castles ?? 0) + weight });
  };
  for (const lines of castles) add(lines, 1);
  add(always, castles.length);
  add(ATOMS, 0);
  add(seldom, 0);
  inTwo(seen);
  fromWhere(seen);
  const kept = new Set(seen.keys());
  const atoms = new Set(ATOMS);
  // The longest first: what is left to make it of is shorter.
  const rare = [...seen].filter(([key, { castles: count }]) => count < RARE * castles.length && !atoms.has(key)).sort(([a], [b]) => b.length - a.length);
  for (const [key, { phrase }] of rare) {
    kept.delete(key);
    // Made of two, and not only of itself with the voice falling the other way.
    const made = keysFor(phrase, { has: (one) => kept.has(one) && one.slice(0, -1) !== phrase.words }, 2);
    if (!made) kept.add(key);
  }
  // What was made of a phrase that has since gone is given back its own.
  for (const [key, { phrase }] of rare) if (!keysFor(phrase, kept)) kept.add(key);
  // Atoms that nothing here needs are left out only if others make them too.
  return [...kept].sort();
}

/** Said in at least this share of the castles, on their ways or at the table, a phrase is in the first file. */
const OFTEN = 0.3;

/**
 * Which file each phrase is in, of three that are fetched one after another (`src/castlePage.ts`): the first is what most
 * castles say, and `soon`, the lines that any heist may have at once; the second what any of the castles gathered says, and
 * `always`, the lines that no castle has to be looked at for; and the third the rest: things and rooms few castles have together.
 */
export function filesOf(phrases: readonly string[], castles: readonly (readonly string[])[], soon: readonly string[], always: readonly string[]): { later: string[]; seldom: string[] } {
  const all = new Set(phrases);
  const used = (lines: readonly string[]) => new Set(lines.flatMap(phrasesOf).flatMap((phrase) => keysFor(phrase, all) ?? []));
  const often = new Map<string, number>();
  for (const lines of castles) for (const key of used(lines)) often.set(key, (often.get(key) ?? 0) + 1);
  const first = used(soon);
  const isFirst = (key: string) => first.has(key) || (often.get(key) ?? 0) >= OFTEN * castles.length;
  const second = used(always);
  const isSecond = (key: string) => often.has(key) || second.has(key);
  return { later: phrases.filter((key) => !isFirst(key) && isSecond(key)), seldom: phrases.filter((key) => !isFirst(key) && !isSecond(key)) };
}
