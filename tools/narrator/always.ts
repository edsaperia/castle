// What Fox says whatever the castle: the names, and each thing that can be taken, however the lines between scenes use them.
import { LOOT } from '../../src/heist/loot';

const THINGS = Object.values(LOOT).map(({ name }) => name);
const NAMES = ['Mouse', 'Bat', 'Dog'];

/** What each does over the plan between scenes (#150, `goals.ts`): Fox of himself, and the others by name. */
const DOES: Readonly<Record<string, readonly string[]>> = {
  I: ['swipe', 'make free with', 'lift', 'relieve them of', 'slip into', 'saunter into', 'steal into', 'take'],
  Mouse: ['pockets', 'makes off with', 'borrows', 'pinches', 'scurries to', 'tiptoes to', 'creeps into', 'takes', 'swipes', 'lifts'],
  Bat: ['snatches', 'swoops on', 'plucks', 'makes off with', 'flits to', 'steals into', 'slips into', 'takes', 'swipes', 'lifts'],
  Dog: ['swipes', 'sniffs out', 'walks off with', 'fetches', 'pads to', 'noses into', 'plods to', 'takes', 'lifts'],
};

export const ALWAYS: readonly string[] = [
  ...Object.entries(DOES).flatMap(([who, all]) => [...all.map((does) => `${who} ${does},`), ...(who === 'I' ? ['I have a shot to make.', 'I need a steady paw.', 'I take aim.', 'I get out.'] : [`${who} has a shot to make.`, `${who} needs a steady paw.`, `${who} takes aim.`, `${who} gets out.`])]),
  'First, then, here, last of all, next, meanwhile, Bat glides onto the roof.',
  'I go out the way in.', 'I don’t wait to be shown out.', 'Mouse leaves by the road, as luggage.', 'Mouse leaves by the road. Quickly.',
  'Bat has never used a door.', 'Bat is over the roofs already.', 'And Dog, from below.', 'Where Dog is, nobody looks: down.',
  'That is all of it, to the crown. Home.', 'Enough for one night. Home.', 'Not a night for it. Home.', 'Not all of it. But not nothing. Home.', 'Home. Quietly.',
  ...['down in its valley', 'up on its crag', 'on the edge of the sea', 'with a river running through it', 'astride its gorge'].map((stands) => `Tonight, this castle, ${stands}: six floors.`),
  ...['a square wall round it', 'an eight-sided wall round it', 'a crooked wall round it', 'one wall inside another'].map((wall) => `Six floors, and ${wall}.`),
  ...THINGS.flatMap((thing) => [`The ${thing}.`, `The ${thing} is ours.`]),
  ...NAMES.flatMap((name) => [`Meanwhile, ${name}.`, `Next, ${name}.`, `${name}.`]),
  ...['mouse', 'bat', 'dachshund'].map((who) => `Meanwhile, the ${who}…`), 'Meanwhile, the fox…',
  'Next, Mouse borrows the scent bottle.', 'First, I scale the wall.', 'Over the wall. The clock starts at the top.',
  'Leave now, or go deeper?', 'Blown!', 'Then: out by the gate; or deeper.', 'Out over the wall: the way you came.', 'Out the way you came.', 'Deeper.',
  'Thirty seconds.', 'Ten seconds. Quickly, now.',
  // Of the briefing, and home: what is said depends on how hard it is, and on how it went.
  'Sixty seconds in hand to begin with, and more as each of you sets out. If the time runs out, the plan is blown.', 'Thirty seconds in hand.', 'Twenty seconds in hand.', 'The time ran out.', 'As planned.',
];
