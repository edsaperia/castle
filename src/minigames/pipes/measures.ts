// Every number of the pipes: the panel they are on, how hard each round is, and how the water goes. None has been ruled on by Ed.
import { metres } from '../../scale';
import type { Round } from '../frame';

/** The squares of the panel, how wide each is, and the columns the water comes in at and goes to the fountain by. */
export const PANEL = { across: 5, up: 4, square: metres(0.54), source: 1, fountain: 1 } as const;

export interface CourseRound {
  /** The columns the goose may be under. */
  readonly goose: readonly number[];
  /** How many squares each way is, at the least and the most. */
  readonly toFountain: readonly [number, number];
  readonly toGoose: readonly [number, number];
  /** The fewest taps that will do. */
  readonly taps: readonly [number, number];
  /** Pieces that are on neither way. */
  readonly spare: number;
  /** Seconds that the plan gives it. */
  readonly par: number;
}
export const COURSES: Readonly<Record<Round, CourseRound>> = {
  1: { goose: [3, 4], toFountain: [4, 6], toGoose: [6, 7], taps: [5, 8], spare: 0, par: 20 },
  2: { goose: [3, 4], toFountain: [4, 8], toGoose: [7, 8], taps: [8, 11], spare: 1, par: 30 },
  3: { goose: [3, 4], toFountain: [6, 10], toGoose: [8, 11], taps: [11, 15], spare: 3, par: 40 },
  4: { goose: [3, 4], toFountain: [6, 12], toGoose: [10, 13], taps: [14, 19], spare: 5, par: 55 },
  5: { goose: [3, 4], toFountain: [8, 14], toGoose: [12, 16], taps: [17, 26], spare: 9, par: 70 },
};

/** Squares a second that water runs, and how quickly a piece turns, in quarters a second. */
export const RUNS = { water: 9, turns: 9 } as const;
/** After so much of the par, and so many quiet seconds, a piece turns itself right, and another after each such quiet. */
export const HELP = { after: 1.25, quiet: 7 } as const;
/** From when water is out at the goose, in seconds: the bowl is looked at, the picture goes to the fountain, and it is over. */
export const ENDS = { looks: 1.2, comes: 0.9, over: 5 } as const;
/** A finger nearer to a pipe's middle than this, in squares, is taken to be over it; a drag begins so far round, in quarters; and so far round a pipe goes on to the next quarter, and does not come back. */
export const DRAG = { near: 0.3, begins: 0.2, goesOn: 0.38 } as const;
export const KEYS = { each: 0.18 } as const;
