// Every number of the swing, in one place for tuning. Here lengths are in metres, for it is worked out along his way as
// if that were straight; times in seconds, angles in radians. Ed has ruled none of them.
import type { Round } from '../frame';

export interface RoundMeasures {
  /** So many things to swing on at the least and at the most, with the bell rope at the end. */
  readonly things: readonly [number, number];
  /** On each there is a moment at least so long to let go in, on the first swing, that brings him to the next. */
  readonly moment: number;
  /** Near the next by so much more than he hangs under it, he can take it. */
  readonly reach: number;
  /** Things sway by themselves, so far each way. */
  readonly sways: number;
}
export const MEASURES: Readonly<Record<Round, RoundMeasures>> = {
  1: { things: [4, 8], moment: 0.4, reach: 0.4, sways: 0 },
  2: { things: [4, 9], moment: 0.34, reach: 0.36, sways: 0 },
  3: { things: [5, 10], moment: 0.28, reach: 0.32, sways: 0.12 },
  4: { things: [5, 12], moment: 0.23, reach: 0.28, sways: 0.18 },
  5: { things: [6, 13], moment: 0.18, reach: 0.24, sways: 0.24 },
};

export const BODY = {
  /** His paws are so far over his middle as he hangs, and his feet so far under it; and so much of him is round it as he spins. */
  hangs: 1.08, feet: 0.7, round: 0.55,
} as const;

export const SWINGING = {
  /** He is languid: things fall more slowly than they do, and he more slowly still with his wings a little open. */
  falls: 6.2, floats: 3.7,
  /** He works each swing up to this far, and is so quick about it. */
  up: 1.13, works: 3,
  /** Letting go, he springs: so much faster than he swung. */
  springs: 1.12,
  /** Taken hold of, a thing comes to his paws in so long. */
  takes: 0.14,
  /** A whole turn in the air. */
  turn: 0.5,
  /** Missed, his wings bring him to a thing in so long. */
  flaps: 0.95,
  leaps: 0.75, slides: 0.9, bow: 1.6,
} as const;

/** What it is worth, times how long the row is: a thing joined to the last without a swing back, and a turn in between. */
export const WORTH = { joined: 5, turn: 20 } as const;

export const WAY = {
  /** A thing's own length, from what it hangs from to where his paws hold it, in a low room and in a high one. */
  long: [0.45, 1.5],
  /** His feet clear the floor by this at the lowest. What a thing hangs from is under the ceiling by so much. */
  clear: 0.85, under: 0.15,
  /** Under the sky, and under a ceiling higher than this, nothing hangs. */
  highest: 9,
  /** Free air on either side of him. */
  beside: 0.42,
  /** From where he stands to the first, and past the last to the end of the way. */
  first: 2.1, last: 0.9,
  /** The things are no nearer to each other than this. */
  apart: 2.1,
} as const;

export const PLANNED = { looks: 4, each: 2 } as const;
/** Hanging and doing nothing for so long, he goes on by himself. */
export const GIVES = { after: 14, next: 3, asleep: 20 } as const;
