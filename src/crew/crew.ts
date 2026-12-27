// The crew, in the order they are listed and shown. A new animal is a file of its own beside this one, and a line here.
import type { Animal } from './animal';
import { BAT } from './bat';
import { DACHSHUND } from './dachshund';
import { MOUSE } from './mouse';
// Today's fox, from a model file (art/storybook/). The fox before it is `FOX` in './fox': put in this line, it is back.
import { STORYBOOK_FOX as FOX } from './storybook/fox';

export const CREW: readonly Animal[] = [
  FOX,
  MOUSE,
  BAT,
  DACHSHUND,
];

/** The animal of that name, or the fox. */
export const animalNamed = (name: string): Animal => CREW.find((animal) => animal.name === name) ?? FOX;
