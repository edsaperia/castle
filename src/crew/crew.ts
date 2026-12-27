// The crew, in the order they are listed and shown. A new animal is a file of its own beside this one, and a line here.
import type { Animal } from './animal';
import { BAT } from './bat';
import { DACHSHUND } from './dachshund';
import { FOX } from './fox';
import { MOUSE } from './mouse';

export const CREW: readonly Animal[] = [
  FOX,
  MOUSE,
  BAT,
  DACHSHUND,
];

/** The animal of that name, or the fox. */
export const animalNamed = (name: string): Animal => CREW.find((animal) => animal.name === name) ?? FOX;
