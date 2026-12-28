// What Fox says whatever the castle: the names, and each thing that can be taken, however the lines between scenes use them.
import { EVERY_WORD } from '../../src/heist/places';
import { everyGoal } from '../../src/heist/scenes/goals';
import { everyLastLine } from '../../src/heist/scenes/words';
import { CASTLES } from '../../src/campaign/castles';
import { beginning } from '../../src/heist/spoken';
import { everyTask } from '../../src/minigames/bonk/words';
import { IN_THE_DARK } from '../../src/minigames/evade/words';
import { everyOutAct } from '../../src/heist/rounds';
import { everyIntro } from './intros';
import { LOOT } from '../../src/heist/loot';
import { CLOCK_LINE } from '../../src/tavern/briefing';

const THINGS = Object.values(LOOT).map(({ name }) => name);
const NAMES = ['Fox', 'Mouse', 'Bat', 'Dog'];

/** Each verb of the lines over the plan (`goals.ts`), by itself, for the thing or the place to follow. */
const VERBS = [...new Set(everyGoal(['*'], ['*']).filter((line) => line.includes('*')).map((line) => line.replace(/^(?:\S+,|Then|Here|Last of all,) /, '').replace(/ ?(?:the )?\*.*$/, ',')))];

/** Every line of the plan between scenes: made of a joining word, who does what, and the thing or the place. */
export const SELDOM: readonly string[] = everyGoal(THINGS, EVERY_WORD.rooms.flatMap(({ name }) => [`the ${name}`, `a ${name}`]).filter((name) => !/^a (stables|open|crown)/.test(name)));

export const ALWAYS: readonly string[] = [
  ...VERBS, 'Then, here, last of all.',
  // The links between their scenes (#194).
...['Mouse', 'Bat', 'Dog'].map((name) => `${name} unbars a door, so that ${name} can come through.`), 'I unbar a door, so that I can come through. Unbar the door.',
  'I climb, to an open window high up.', ...everyLastLine(),
  ...['down in its valley', 'up on its crag', 'on the edge of the sea', 'with a river running through it', 'astride its gorge'].map((stands) => `Tonight, this castle, ${stands}: six floors.`),
  ...['a square wall round it', 'an eight-sided wall round it', 'a crooked wall round it', 'one wall inside another'].map((wall) => `Six floors, and ${wall}.`),
  ...THINGS.flatMap((thing) => [`The ${thing}.`, `The ${thing} is ours.`]),
  ...NAMES.flatMap((name) => [`Meanwhile, ${name}.`, `Next, ${name}.`, `${name}.`]),
  'Next, Mouse borrows the scent bottle.', 'I go over the wall. I walk in at the gate, and wait. There may yet be need of me.', 'Mouse walks in at the gate, and waits. There may yet be need of Mouse.',
  'Over the wall. The clock starts at the top.',
  ...THINGS.map((thing) => `And the ${thing}.`), 'Leave now, or go deeper.', 'Leave now, or go deeper, and so on.', 'Blown!',
  ...EVERY_WORD.rooms.map(({ name }) => `Or deeper, to the ${name},`), 'Deeper, to the chapel.',
  // Home, and the campaign's castles.
  ...[2, 3].flatMap((rounds) => Array.from({ length: rounds - 1 }, (_, i) => `Out after round ${i + 1} of ${rounds}.`)), ...[1, 2, 3].map((round) => `Blown in round ${round}, but not empty-handed.`), 'And away with nothing. With nothing.',
  ...CASTLES.map(({ name }) => `${name} is won.`), 'Is not won.',
 ...everyOutAct().map((act) => `The gate hall: ${act}.`), 'Then: out by the gate; or deeper.', 'Out over the wall: the way you came.', 'Out the way you came.', 'Deeper.',
  // Springing a friend (`beats/`), and home with them.
  ...NAMES.flatMap((name) => [`Find the keys, and let ${name} out.`, `You have the keys. Now ${name}’s door.`, `Out after round 1 of 3, with ${name}.`, `Blown in round 1, but ${name} is out.`]), 'Look for the barred cells.',
  // As a minigame begins.
  beginning(undefined), IN_THE_DARK, ...everyTask(), ...everyIntro(),
  // Of a castle's machines, at the table.
  CLOCK_LINE,
  'Thirty seconds.', 'Ten seconds. Quickly, now.',
  // Of the briefing, and home: what is said depends on how hard it is, and on how it went.
  '60 seconds in hand to begin with, and more as each of us sets out. If the time runs out, the plan is blown.', '30 seconds in hand to begin with, 20 seconds in hand to begin with, and so on.', 'The time ran out.', 'As planned.',
];
