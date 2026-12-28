// What Fox says whatever the castle: the names, and each thing that can be taken, however the lines between scenes use them.
import { EVERY_WORD } from '../../src/heist/places';
import { everyGoal } from '../../src/heist/scenes/goals';
import { everyLastLine } from '../../src/heist/scenes/words';
import { CASTLES } from '../../src/campaign/castles';
import { beginning, WARNINGS } from '../../src/heist/spoken';
import { CLOCK_LINE, everyWayIn, HER_OWN_DOOR } from '../../src/tavern/briefing';
import { everyTask } from '../../src/minigames/bonk/words';
import { DINNER, IN_THE_DARK } from '../../src/minigames/evade/words';
import { LEVER_LINE } from '../../src/heist/dinnerWords';
import { FOR_US } from '../../src/minigames/wheel/words';
import { everyLiftLine } from '../../src/heist/liftWords';
import { everyVaultLine } from '../../src/heist/vaultWords';
import { everyLinkLine } from '../../src/heist/links';
import { everyOutAct } from '../../src/heist/rounds';
import { everyIntro } from './intros';
import { LOOT } from '../../src/heist/loot';

const THINGS = Object.values(LOOT).map(({ name }) => name);
const NAMES = ['Fox', 'Mouse', 'Bat', 'Dog'];

/** Each verb of the lines over the plan (`goals.ts`), by itself, for the thing or the place to follow. */
const VERBS = [...new Set(everyGoal(['*'], ['*']).filter((line) => line.includes('*')).map((line) => line.replace(/^(?:\S+,|Then|Here|Last of all,) /, '').replace(/ ?(?:the )?\*.*$/, ',')))];

/** Every line of the plan between scenes: made of a joining word, who does what, and the thing or the place. */
export const SELDOM: readonly string[] = everyGoal(THINGS, EVERY_WORD.rooms.flatMap(({ name }) => [`the ${name}`, `a ${name}`]).filter((name) => !/^a (stables|open|crown)/.test(name)));

export const ALWAYS: readonly string[] = [
  ...VERBS, 'Then, here, last of all.',
  // The links between their scenes (#194).
  ...everyLinkLine(), ...everyLiftLine(), ...everyVaultLine(), FOR_US, HER_OWN_DOOR,
  ...everyWayIn(), ...everyLastLine(),
  ...['down in its valley', 'up on its crag', 'on the edge of the sea', 'with a river running through it', 'astride its gorge'].map((stands) => `Tonight, this castle, ${stands}: six floors.`),
  ...['a square wall round it', 'an eight-sided wall round it', 'a crooked wall round it', 'one wall inside another'].map((wall) => `Six floors, and ${wall}.`),
  ...THINGS.flatMap((thing) => [`The ${thing}.`, `The ${thing} is ours.`]),
  ...NAMES.flatMap((name) => [`Meanwhile, ${name}.`, `Next, ${name}.`, `${name}.`]),
  'Next, Mouse borrows the scent bottle.', 'And, then, the door.',
  'Over the wall. The clock starts at the top.',
  ...THINGS.map((thing) => `And the ${thing}.`), 'We leave now, or we go deeper.', 'We leave now, or we go deeper, and so on.', 'Blown!',
  ...EVERY_WORD.rooms.map(({ name }) => `Or deeper, to the ${name},`), 'Deeper, to the chapel.',
  // Home, and the campaign's castles.
  ...[2, 3].flatMap((rounds) => Array.from({ length: rounds - 1 }, (_, i) => `Out after round ${i + 1} of ${rounds}.`)), ...[1, 2, 3].map((round) => `Blown in round ${round}, but not empty-handed.`), 'And away with nothing. With nothing.',
  ...CASTLES.map(({ name }) => `${name} is won.`), 'Is not won.',
 ...everyOutAct().map((act) => `The gate hall: ${act}.`), 'Then: out by the gate; or deeper.', 'Out over the wall: the way we came.', 'Out the way we came.', 'Deeper.',
  // Springing a friend (`beats/`), and home with them.
  ...NAMES.flatMap((name) => [`The keys first, and then ${name}’s door.`, `We have the keys. Now ${name}’s door.`, `Mouse picks the lock on ${name}’s door, on the left.`, `Bat flies for the keys, and then ${name}’s door.`, `These are in ${name}’s way. And then Dog is in theirs.`, `Out after round 1 of 3, with ${name}.`, `Blown in round 1, but ${name} is out.`]), 'The one with the barred cells.',
  // As a minigame begins.
  beginning(undefined), IN_THE_DARK, ...everyTask(), ...everyIntro(),
  ...Object.values(WARNINGS),
  // Of a castle's machines, at the table.
  CLOCK_LINE,
  // Of a dinner sent up to a guard, and of whoever is in the kitchen for it.
  LEVER_LINE, ...Object.values(DINNER),
  // Of the briefing, and home: what is said depends on how hard it is, and on how it went.
  '60 seconds in hand to begin with, and more as each of us sets out. If the time runs out, the plan is blown.', '30 seconds in hand to begin with, 20 seconds in hand to begin with, and so on.', 'The time ran out.', 'As planned.',
];

/** What any heist may say in its first minutes, whichever castle it is: at the table, on the way in, on every way, and at its first change. */
export const SOON: readonly string[] = [
  ...NAMES.flatMap((name) => [`Meanwhile, ${name}.`, `Next, ${name}.`]), ...everyWayIn(), 'First, I scale the wall.', 'Over the wall. The clock starts at the top.',
  'And, the door on the left.', 'Then, the arch on the right.', beginning(undefined), ...Object.values(WARNINGS), 'We leave now, or we go deeper.', 'We leave now, or we go deeper, and so on.',
  'That’s not the plan.', 'Too far, for the plan.', 'The plan goes up this stair, not down.', 'The plan goes down this stair, not up.', 'Blown! Run!',
];
