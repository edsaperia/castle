// Every number of Dog's topple (docs/TOPPLE.md). None has been ruled on by Ed: first guesses, to be tuned by playing.
import type { Round } from '../frame';
import type { Force } from '../barge/measures';

/** What can come down: how many squares before it it reaches as it falls. */
export const PIECES = {
  armour: { reach: 1 },
  bookcase: { reach: 2 },
  column: { reach: 3 },
} as const satisfies Record<string, { reach: number }>;
/** She must be wound up so hard to bring anything down: both players of the first rough one wound right up each time, and never chose. */
export const TAKES: Force = 2;
/** Held for less than this, the button is tapped: it turns a thing. Between that and `TAKES` she only bumps into it. */
export const TAP = 0.22;
export type PieceKind = keyof typeof PIECES;

export interface ToppleRound {
  /** Squares across and along the floor. */
  readonly size: readonly [number, number];
  /** So many must come down in one run, the last of them on the barricade. */
  readonly weight: number;
  /** Others that are in no such run, and stacks of barrels. */
  readonly others: number;
  readonly barrels: number;
  /** So many of the run stand the wrong way to begin with. */
  readonly wrong: number;
  /** Seconds it is meant to take. */
  readonly par: number;
}

export const TOPPLE: Readonly<Record<Round, ToppleRound>> = {
  1: { size: [7, 4], weight: 3, others: 1, barrels: 0, wrong: 1, par: 25 },
  2: { size: [8, 4], weight: 4, others: 2, barrels: 1, wrong: 2, par: 35 },
  3: { size: [8, 5], weight: 5, others: 2, barrels: 1, wrong: 3, par: 50 },
  4: { size: [9, 5], weight: 6, others: 3, barrels: 2, wrong: 4, par: 65 },
  5: { size: [10, 5], weight: 8, others: 3, barrels: 2, wrong: 5, par: 85 },
};

/** Seconds a square, walking; and to turn a piece a quarter. */
export const STEP = 0.2;
export const TURN = 0.22;
/** The stick still held the same way goes on after this pause. */
export const REPEAT = 0.05;
/** A fall takes the first of these to strike the next, and each after it a little less, but never less than the last. */
export const FALLS = { first: 0.46, share: 0.9, least: 0.2 } as const;
/** She gets up from a ram so long after, in seconds. */
export const RECOVERS = 0.35;
/** After so many times the par, what to do next is shown. */
export const HELP_AFTER = 2;
/** She is let through for so long before it is over. */
export const PROUD = 3;
