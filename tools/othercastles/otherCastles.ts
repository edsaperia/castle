// The tests with other castles (#386): one number changed in the dice that a floor plan is laid out by, as the tests are
// loaded, so that every seed gives another castle, as sound as before. A test that is red then, and green without, hangs on
// what some numbered castle happens to be like, and the next change to the generator will turn it red with nothing wrong.
import type { Plugin } from 'vite';

/** The line of `createFloorPlan.ts` that its dice are thrown from, and the same with other dice. */
const DICE = 'createRng(seed * 7919 + attempt * 104729 + 1)';
const others = (which: number) => `createRng(seed * 7919 + attempt * 104729 + 1 + ${which} * 7368787)`;

/** The generator's source with other dice: which of them, from 1. */
export function withOtherDice(source: string, which: number): string {
  if (source.split(DICE).length !== 2) throw new Error(`createFloorPlan.ts does not throw its dice by "${DICE}" any more: tools/othercastles has to be told how it does.`);
  return source.replace(DICE, others(which));
}

export const otherCastles = (which: number): Plugin => ({
  name: 'other castles', enforce: 'pre',
  transform: (source, id) => (id.split('?')[0].endsWith('/src/floorplan/createFloorPlan.ts') ? withOtherDice(source, which) : undefined),
});
