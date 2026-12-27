// Every number of Dog's push (docs/PUSH.md). None has been ruled on by Ed: first guesses, to be tuned by playing.
import { metres } from '../../scale';
import type { Round } from '../frame';

/** A square of the floor: about 1 m. */
export const SQUARE = metres(1);

export interface PushRound {
  /** Squares across and along the floor that is played on: wide and shallow, as a phone is held, for a camera inside a room
   * of one storey sees no more than five rows well. */
  readonly size: readonly [number, number];
  /** Crates, and so plates. */
  readonly crates: number;
  /** How many moves of crates the best solution takes, at least and at most. */
  readonly best: readonly [number, number];
  /** Seconds it is meant to take. */
  readonly par: number;
}

export const PUSH: Readonly<Record<Round, PushRound>> = {
  1: { size: [6, 4], crates: 2, best: [5, 7], par: 25 },
  2: { size: [7, 4], crates: 2, best: [8, 11], par: 35 },
  3: { size: [7, 5], crates: 3, best: [11, 15], par: 50 },
  4: { size: [8, 5], crates: 3, best: [14, 19], par: 65 },
  5: { size: [9, 5], crates: 3, best: [18, 24], par: 85 },
};

/** Seconds for a step of the dog: walking, pushing and pulling. */
export const STEP = { walk: 0.24, push: 0.32, pull: 0.36 } as const;
/** After this share of the par, the next move is shown: the slower way round, so that nobody is stuck for good. */
export const HELP_AFTER = 2;
