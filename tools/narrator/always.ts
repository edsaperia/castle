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
  'Thirty seconds.', 'Ten seconds.', 'Quickly, now.', 'As planned.',
];
