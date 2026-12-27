// The taverns, from the poorest to the grandest. In each the table, the plan, the seats, the window and the camera are where
// places.json has them, so whatever works in one works in all. The room, what is on the table and the light are its own.
import type { Strengths } from './lights';
import type { Place } from './places';

export type TavernName = 'barn' | 'corner' | 'shepherds' | 'harbour' | 'inn' | 'lodge' | 'hotel';

export interface TavernLook {
  /** What is to be seen, for whoever cannot see it. */
  readonly words: string;
  /** How strong each light burns when it is still, beside how it was rendered. `fire` is whatever else lights the room, from the right. */
  readonly burns: Strengths;
  /** The fire's colour, as it falls on the crew and in the smoke. */
  readonly fire: Place;
  /** How much of the fire's strength comes and goes, where 1 is a hearth and 0 a lamp. */
  readonly flickers: number;
}

export const TAVERNS: Readonly<Record<TavernName, TavernLook>> = {
  barn: { words: 'A leaking barn at night, with hay bales and a cow', burns: { candle: 2.1, fire: 0.35, moon: 3 }, fire: [1, 0.5, 0.18], flickers: 0.4 },
  corner: { words: 'A smoky corner of a tavern at night', burns: { candle: 2.1, fire: 0.5, moon: 1.6 }, fire: [1, 0.36, 0.1], flickers: 1 },
  shepherds: { words: 'A whitewashed inn on a moor at night, with a good fire, and a sheep by it with a wolf’s teeth', burns: { candle: 2, fire: 0.9, moon: 1.5 }, fire: [1, 0.44, 0.15], flickers: 1 },
  harbour: { words: 'A fishermen’s inn over the water at night, with a curtain that an ear trumpet comes through, and a seal in a hatch in the floor', burns: { candle: 2.1, fire: 0.9, moon: 2 }, fire: [1, 0.55, 0.22], flickers: 0.3 },
  inn: { words: 'A coaching inn at night, with a fire, socks drying over it, and a tortoise in a coachman’s hat asleep on a trunk', burns: { candle: 2, fire: 1, moon: 1.4 }, fire: [1, 0.4, 0.13], flickers: 1 },
  lodge: { words: 'A mountain lodge of logs and furs on a snowy night, where a moose has put its head in through the wall and a bear is asleep on the floor', burns: { candle: 2, fire: 0.95, moon: 1.8 }, fire: [1, 0.52, 0.2], flickers: 0.5 },
  hotel: { words: 'The velvet snug of a grand hotel at night, with a chandelier, a duke’s portrait, and a white glove holding out the bill', burns: { candle: 1.9, fire: 1.3, moon: 1.4 }, fire: [1, 0.66, 0.38], flickers: 0.12 },
};
export const TAVERN_NAMES = Object.keys(TAVERNS) as TavernName[];
