// What Fox says whatever the castle: the names, and each thing that can be taken, however the lines between scenes use them.
import { EVERY_WORD } from '../../src/heist/places';
import { everyGoal } from '../../src/heist/scenes/goals';
import { everyLastLine } from '../../src/heist/scenes/words';
import { LOOT } from '../../src/heist/loot';

const THINGS = Object.values(LOOT).map(({ name }) => name);
const NAMES = ['Fox', 'Mouse', 'Bat', 'Dog'];

/** Each verb of the lines over the plan (`goals.ts`), by itself, for the thing or the place to follow. */
const VERBS = [...new Set(everyGoal(['*'], ['*']).filter((line) => line.includes('*')).map((line) => line.replace(/^(?:\S+,|Then|Here|Last of all,) /, '').replace(/ ?(?:the )?\*.*$/, ',')))];

/** Every line of the plan between scenes: made of a joining word, who does what, and the thing or the place. */
export const SELDOM: readonly string[] = everyGoal(THINGS, EVERY_WORD.rooms.flatMap(({ name }) => [`the ${name}`, `a ${name}`]).filter((name) => !/^a (stables|open|crown)/.test(name)));

export const ALWAYS: readonly string[] = [
  ...VERBS, 'Then, here, last of all.', ...everyLastLine(),
  ...['down in its valley', 'up on its crag', 'on the edge of the sea', 'with a river running through it', 'astride its gorge'].map((stands) => `Tonight, this castle, ${stands}: six floors.`),
  ...['a square wall round it', 'an eight-sided wall round it', 'a crooked wall round it', 'one wall inside another'].map((wall) => `Six floors, and ${wall}.`),
  ...THINGS.flatMap((thing) => [`The ${thing}.`, `The ${thing} is ours.`]),
  ...NAMES.flatMap((name) => [`Meanwhile, ${name}.`, `Next, ${name}.`, `${name}.`]),
  'Next, Mouse borrows the scent bottle.', 'I go over the wall. I walk in at the gate, and wait. There may yet be need of me.', 'You walk in at the gate, and wait. There may yet be need of you.',
  'Over the wall. The clock starts at the top.',
  'Leave now, or go deeper?', 'Blown!', 'Then: out by the gate; or deeper.', 'Out over the wall: the way you came.', 'Out the way you came.', 'Deeper.',
  'Thirty seconds.', 'Ten seconds. Quickly, now.',
  // Of the briefing, and home: what is said depends on how hard it is, and on how it went.
  '60 seconds in hand to begin with, and more as each of us sets out. If the time runs out, the plan is blown.', '30 seconds in hand to begin with, 20 seconds in hand to begin with, and so on.', 'The time ran out.', 'As planned.',
];
