// Every number of the recipe: how hard each round is, where everything lies on the bench, and how fingers are read.
// Lengths on the bench are in its own units, its near left corner at 0, 0.
import { metres } from '../../scale';
import type { Round } from '../frame';

export interface RecipeRound {
  /** How many bottles there are, and how many go in. */
  readonly bottles: number;
  readonly takes: number;
  /** Whether each bottle's own smoke is seen over it; without that, all of it comes up from the pot together, and nobody can tell whose is whose. */
  readonly isEachSeen: boolean;
  /** Seconds that the plan gives it. */
  readonly par: number;
}
export const RECIPE: Readonly<Record<Round, RecipeRound>> = {
  1: { bottles: 4, takes: 3, isEachSeen: true, par: 25 },
  2: { bottles: 6, takes: 3, isEachSeen: true, par: 40 },
  3: { bottles: 5, takes: 3, isEachSeen: false, par: 60 },
  4: { bottles: 6, takes: 3, isEachSeen: false, par: 75 },
  5: { bottles: 6, takes: 4, isEachSeen: false, par: 90 },
};

export const TOP = { wide: 14.45, high: 5.5 } as const;
/** Where the bottles stand ready, side by side; the rack they are put in, in their order from the left; the pot; and the slate with every try. */
export const ROW = { x: 0.95, y: 1.15, each: 1.4 } as const;
export const RACK = { x: 0.95, y: 3.55, each: 1.4 } as const;
export const POT = { x: 7.95, y: 3.5, size: 1.3 } as const;
export const SLATE = { from: 9.8, to: 14.3, high: 5.35, low: 0.15, rows: 6 } as const;
/** Half as wide and half as long as a bottle is, with a little room. */
export const BOTTLE = { wide: 0.62, long: 1.0 } as const;

/** A finger that goes no further than this has tapped; and a bottle let go so near a place in the rack goes there. */
export const FINGER = { still: 0.35, near: 1.1, over: 0.35 } as const;
export const KEYS = { each: 0.18 } as const;
/** How quickly a bottle goes where it belongs, in units a second. */
export const HOME = 26;
/** From when they are poured, in seconds: they tip over the pot, the smoke comes up, and one can go on. */
export const POURS = { tips: 0.55, smokes: 0.75, over: 1.35 } as const;
/** After so much of the par, and so many quiet seconds, one bottle goes to its own place and stays, and another after each such quiet. */
export const HELP = { after: 1.25, quiet: 8 } as const;
/** Once it is right: it turns to gold, and it is over. */
export const DONE = { gold: 0.5, over: 3 } as const;

export const UNIT = metres(0.07);
export const HIGH = metres(0.7);
export const MIDDLE = { x: TOP.wide / 2, y: TOP.high / 2 } as const;
export const BENCH = { clear: metres(0.56), top: HIGH, stands: metres(0.7), eye: { far: metres(0.465), tip: 0.14, beyond: metres(0.034) } } as const;
