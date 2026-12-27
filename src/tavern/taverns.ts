// The taverns, from the poorest to the grandest. In each the table, the plan, the seats, the window and the camera are where
// places.json has them, so whatever works in one works in all. The room, what is on the table and the light are its own.
import type { Strengths } from './lights';
import type { Place } from './places';

export type TavernName = 'barn' | 'corner' | 'inn' | 'harbour' | 'hotel';

export interface TavernLight {
  /** How strong each light burns when it is still, beside how it was rendered. `fire` is whatever else lights the room, from the right. */
  readonly burns: Strengths;
  /** The fire's colour, as it falls on the crew and in the smoke. */
  readonly fire: Place;
  /** How much of the fire's strength comes and goes, where 1 is a hearth and 0 a lamp. */
  readonly flickers: number;
}

export const TAVERNS: Readonly<Record<TavernName, TavernLight>> = {
  barn: { burns: { candle: 2.1, fire: 0.35, moon: 3 }, fire: [1, 0.5, 0.18], flickers: 0.4 },
  corner: { burns: { candle: 2.1, fire: 0.5, moon: 1.6 }, fire: [1, 0.36, 0.1], flickers: 1 },
  inn: { burns: { candle: 2, fire: 1, moon: 1.4 }, fire: [1, 0.4, 0.13], flickers: 1 },
  harbour: { burns: { candle: 2.1, fire: 0.9, moon: 2 }, fire: [1, 0.55, 0.22], flickers: 0.3 },
  hotel: { burns: { candle: 1.9, fire: 1.3, moon: 1.4 }, fire: [1, 0.66, 0.38], flickers: 0.12 },
};
export const TAVERN_NAMES = Object.keys(TAVERNS) as TavernName[];
