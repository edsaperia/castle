// The things that can fall in the castle being walked in, for their drawing to find: the page sets them (play.ts) and the
// `clatter` feature's view draws them, each knowing nothing else of the other.
import type { Placed } from './clatter';
import type { Lying } from './pieces';

export interface ClatterInPlay {
  readonly dressed: object;
  readonly things: readonly Placed[];
  /** Every piece of each of them where it is now. */
  readonly pieces: readonly (readonly Lying[])[];
  /** It changes whenever anything has moved. */
  readonly version: number;
}
let current: ClatterInPlay | undefined;
export const setClatterInPlay = (play: ClatterInPlay | undefined): void => { current = play; };
export const clatterInPlay = (dressed: object): ClatterInPlay | undefined => (current?.dressed === dressed ? current : undefined);
