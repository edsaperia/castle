// What Fox says whatever the castle: the names, and each thing that can be taken, however the lines between scenes use them.
import { LOOT } from '../../src/heist/loot';

const THINGS = Object.values(LOOT).map(({ name }) => name);
const NAMES = ['Mouse', 'Bat', 'Dog'];

export const ALWAYS: readonly string[] = [
  ...THINGS.flatMap((thing) => [`The ${thing}.`, `The ${thing} is ours.`]),
  ...NAMES.flatMap((name) => [`Meanwhile, ${name}.`, `Next, ${name}.`, `${name}.`]),
  ...['mouse', 'bat', 'dachshund'].map((who) => `Meanwhile, the ${who}…`), 'Meanwhile, the fox…',
  'Next, Mouse borrows the scent bottle.', 'First, I scale the wall.', 'Over the wall. The clock starts at the top.',
  'Leave now, or go deeper?', 'Blown!', 'Then: out by the gate; or deeper.', 'Out over the wall: the way you came.', 'Out the way you came.', 'Deeper.',
  'Thirty seconds.', 'Ten seconds. Quickly, now.',
  // Of the briefing, and home: what is said depends on how hard it is, and on how it went.
  'Sixty seconds in hand to begin with, and more as each of you sets out. If the time runs out, the plan is blown.', 'Thirty seconds in hand.', 'Twenty seconds in hand.', 'The time ran out.', 'As planned.',
];
