// Every number of Dog's barge (docs/BARGE.md). None has been ruled on by Ed: first guesses, to be tuned by playing.
import type { Round } from '../frame';

/** How hard she can be wound up: she breaks so many things before she stops. */
export type Force = 1 | 2 | 3 | 4;
export const FORCES: readonly Force[] = [1, 2, 3, 4];

export interface BargeRound {
  /** Squares across and along the polished floor. */
  readonly size: readonly [number, number];
  /** Jars, which break; crates, which fly; and stacks of barrels, which stop her. */
  readonly jars: number;
  readonly crates: number;
  readonly barrels: number;
  /** Bars across the way out: it takes a force of so many to burst it. */
  readonly bars: Force;
  /** How many charges the best solution takes, at least and at most. */
  readonly best: readonly [number, number];
  /** Seconds it is meant to take. */
  readonly par: number;
}

export const BARGE: Readonly<Record<Round, BargeRound>> = {
  1: { size: [7, 4], jars: 6, crates: 0, barrels: 1, bars: 2, best: [2, 3], par: 20 },
  2: { size: [8, 4], jars: 8, crates: 0, barrels: 2, bars: 2, best: [3, 4], par: 28 },
  3: { size: [8, 5], jars: 11, crates: 1, barrels: 2, bars: 3, best: [4, 5], par: 40 },
  4: { size: [9, 5], jars: 13, crates: 2, barrels: 3, bars: 3, best: [5, 7], par: 55 },
  5: { size: [10, 5], jars: 16, crates: 3, barrels: 4, bars: 3, best: [6, 8], par: 75 },
};

/** Held for so long, in seconds, she is wound up to a force of 1, 2, 3 and 4. */
export const WINDS = [0, 0.28, 0.58, 0.92] as const;
/** Squares a second: she sets off at `from`, gathers speed by `gathers` each second, and is no faster than `most` for her force. */
export const SPEED = { from: 5, gathers: 34, most: { 1: 8, 2: 10.5, 3: 13, 4: 16 } } as const;
/** Everything stands still for so long, in seconds, as something breaks, and as the way out bursts. */
export const STOPS = { jar: 0.05, door: 0.16 } as const;
/** She is on her feet again so long after she has stopped, in seconds: after a thud, and where she just ran out. */
export const RECOVERS = { thud: 0.3, spent: 0.14 } as const;
/** Something is hit so far before the middle of its square, in squares. */
export const REACH = 0.55;
/** After so many times the par, the next charge is shown, so that nobody is stuck for good. */
export const HELP_AFTER = 2;
/** She stands proud for so long before it is over. */
export const PROUD = 2.6;
