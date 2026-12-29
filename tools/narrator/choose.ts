// Which phrases Fox is to record, from the lines of many castles: every phrase there is, but for the rare ones that others make
// up well ("the door by the green shield" + "on the left"). Plain data.
import { keysFor } from '../../src/narrator/pack';
import { thingName } from '../../src/heist/beats/pickUp';
import { EVERY_WORD, floorName } from '../../src/heist/places';
import { keyOf, phrasesOf, type Phrase } from '../../src/narrator/phrases';

/** In fewer than this share of the castles, a phrase that others make up has no recording of its own. */
const RARE = 0.75;

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

/** Which of the ways out, as the guide counts them (`tell` in src/heist/guide.ts), and what it calls them. A new castle is rolled at every try, so any of them can come with any side. */
const WHICH = ['', 'only ', 'other ', 'only other ', 'farther ', 'farthest ', 'left-hand ', 'middle ', 'right-hand ', 'last ', 'first ', 'second ', 'third ', 'fourth ', 'fifth ', 'sixth ', 'seventh ', 'eighth ', 'ninth ', 'tenth '];
const PLURAL = ['door', 'arch', 'iron gate', 'way out'];
const COLOURS = ['red', 'blue', 'green', 'gold', 'white', 'black'];
/** The pieces of any direction: which way out, by which shield, and on which side. */
const DIRECTIONS = [
  ...PLURAL.flatMap((what) => WHICH.map((which) => `the ${which}${what},`)), ...['stair', 'spiral stair', 'open stairwell'].flatMap((what) => WHICH.slice(0, 15).map((which) => `the ${which}${what},`)),
  // "Straight on and round the corner, the left-hand way out.": where that is all, the voice falls on it.
  'straight on and round the corner,', 'straight on and round the corner.', ...[...PLURAL, 'stair', 'spiral stair', 'open stairwell'].flatMap((what) => ['', 'other ', 'only other ', 'left-hand ', 'right-hand '].map((which) => `the ${which}${what}.`)),
  ...COLOURS.flatMap((colour) => [`by the ${colour} shield,`, `by the ${colour} shield.`]), 'straight on,', 'straight on.',
  ...['up', 'down'].flatMap((way) => ['stair', 'spiral stair', 'open stairwell'].map((what) => `${way} the ${what},`)),
  ...['the', 'back through the same'].flatMap((which) => [`${which} doorway of loose stones,`, `${which} doorway of loose stones.`]),
  'out by the open window,', 'we crawl in at the mousehole,', 'then along the wall.', 'and along our rope,', 'and along our rope.', 'and along the ledge,', 'and along the ledge.',
  // Bat's way over an edge (src/heist/glides.ts).
  'over the rail,', 'over the battlements,', 'over the edge,', 'out on the balcony,', 'out on the gallery,', 'and our bat glides down,', 'and our bat glides down.',
  // A court, by a way out called that, or back the way they came.
  ...['the court', 'a court', 'another court'].flatMap((court) => [`into ${court},`, `into ${court}.`]), 'back,', 'back.',
  // What there is to take hangs there, where it is on no table and no stand (`TAKEN` below has it never whole).
  'from its hook.',
  // After one of them in the same line, she is "she", and he "he" (`again` in src/tavern/briefing.ts).
  'she,', 'he,',
];

/** What a line may come to need that a few castles do not show: the sides, the colours, the floors and the numbers. */
const ATOMS = [
  ...['on the left', 'on the right', 'ahead on the left', 'ahead on the right', 'straight ahead', 'behind us', 'behind me', 'at the far end'].flatMap((side) => [`${side},`, `${side}.`]),
  ...['door', 'arch', 'stair', 'spiral stair', 'way through'].flatMap((what) => ['', 'nearer ', 'farther ', 'nearest ', 'far ', 'left-hand ', 'right-hand ', 'second ', 'third '].map((which) => `the ${which}${what},`)),
  ...['red', 'blue', 'green', 'gold', 'white', 'black'].flatMap((colour) => ['door', 'arch', 'stair', 'spiral stair', 'way through'].map((what) => `the ${what} by the ${colour} shield,`)),
  ...NUMBERS.slice(1, 9).flatMap((n, i) => (i ? [`up ${n} floors,`, `down ${n} floors,`, `${n} floors,`, `${n} more floors,`] : [`up ${n} floor,`, `down ${n} floor,`, `${n} floor,`, `${n} more floor,`])),
  ...['nine', 'ten', 'eleven', 'twelve'].map((n) => `${n} floors,`),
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
/** Made of a thing and what it stands on, whole there would be one for each of both: "we take", "the silver frog" and "from the long table". */
const TAKEN = /^we take the .+ from .+$/;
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
  for (const [key, { phrase }] of [...seen]) if (TAKEN.test(phrase.words)) seen.delete(key);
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
  // And the pieces of the directions, for those that no castle here has shown: last, so that what is said whole stays whole.
  for (const piece of DIRECTIONS) kept.add(piece);
  // Atoms that nothing here needs are left out only if others make them too.
  return [...kept].sort();
}

/** Said in at least this share of the castles, on their ways or at the table, a phrase is in the first file. */
const OFTEN = 0.3;

/**
 * Which file each phrase is in, of four that are fetched one after another (`src/castlePage.ts`): the first is what most
 * castles say, and `soon`, the lines that any heist may have at once. The rest are shared evenly between the other three, the
 * likeliest first: what the most of the castles gathered say, then `always`, the lines that no castle has to be looked at
 * for, and then things and rooms few castles have together, and the last words of scenes. As long to say, a phrase is as large.
 */
export function filesOf(phrases: readonly string[], castles: readonly (readonly string[])[], soon: readonly string[], always: readonly string[]): { later: string[]; seldom: string[]; rare: string[] } {
  const all = new Set(phrases);
  const used = (lines: readonly string[]) => new Set(lines.flatMap(phrasesOf).flatMap((phrase) => keysFor(phrase, all) ?? []));
  const often = new Map<string, number>();
  for (const lines of castles) for (const key of used(lines)) often.set(key, (often.get(key) ?? 0) + 1);
  const [first, second] = [used(soon), used(always)];
  const isFirst = (key: string) => first.has(key) || (often.get(key) ?? 0) >= OFTEN * castles.length;
  const likely = (key: string) => (often.get(key) ?? 0) + (second.has(key) ? 0.5 : 0);
  const rest = phrases.filter((key) => !isFirst(key)).sort((a, b) => likely(b) - likely(a) || (a < b ? -1 : 1));
  const third = rest.join('').length / 3;
  let letters = 0;
  const thirds = rest.map((key) => Math.ceil((letters += key.length) / third));
  const later = new Set(rest.filter((_, i) => thirds[i] <= 1));
  return { later: phrases.filter((key) => later.has(key)), seldom: rest.filter((_, i) => thirds[i] === 2).sort(), rare: rest.filter((_, i) => thirds[i] >= 3).sort() };
}
