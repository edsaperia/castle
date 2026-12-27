// Every number of Dog's push (docs/PUSH.md). None has been ruled on by Ed: first guesses, to be tuned by playing.
import { metres } from '../../scale';
import type { Round } from '../frame';

/** A square of the floor: about 1 m. */
export const SQUARE = metres(1);

export interface PushRound {
  /** The most squares across and along the floor that is played on. */
  readonly size: readonly [number, number];
  /** Crates, and so plates. */
  readonly crates: number;
  /** How many moves of crates the best solution takes, at least and at most. */
  readonly best: readonly [number, number];
  /** Seconds it is meant to take. */
  readonly par: number;
}

export const PUSH: Readonly<Record<Round, PushRound>> = {
  1: { size: [5, 5], crates: 2, best: [5, 7], par: 25 },
  2: { size: [6, 5], crates: 2, best: [8, 11], par: 35 },
  3: { size: [6, 6], crates: 3, best: [11, 15], par: 50 },
  4: { size: [7, 6], crates: 3, best: [14, 19], par: 65 },
  5: { size: [7, 7], crates: 3, best: [18, 24], par: 85 },
};

/** Seconds for a step of the dog: walking, pushing and pulling. */
export const STEP = { walk: 0.24, push: 0.42, pull: 0.5 } as const;
/** After this share of the par, the next move is shown: the slower way round, so that nobody is stuck for good. */
export const HELP_AFTER = 2;
