// The crew, in the order they are listed and shown. A new animal is a file of its own beside this one, and a line here.
import type { Animal } from './animal';
import { BAT } from './bat';
import { DACHSHUND } from './dachshund';
import { FOX } from './fox';
import { MOUSE } from './mouse';
import { STORYBOOK_FOX, STORYBOOK_MOUSE } from './storybook/storybook';

/** The plain animals, made of parts in code: what is drawn until a model file comes, and wherever one can't be waited for. */
export const PLAIN_CREW: readonly Animal[] = [FOX, MOUSE, BAT, DACHSHUND];

// From model files (art/storybook/), as far as they are made. A plain one put back in its line is back in the game.
export const CREW: readonly Animal[] = [
  STORYBOOK_FOX,
  STORYBOOK_MOUSE,
  BAT,
  DACHSHUND,
];

/** The animal of that name, or the fox. */
export const animalNamed = (name: string): Animal => CREW.find((animal) => animal.name === name) ?? CREW[0];
export const plainAnimalNamed = (name: string): Animal => PLAIN_CREW.find((animal) => animal.name === name) ?? FOX;
