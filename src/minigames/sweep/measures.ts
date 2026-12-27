// Every number of the sweep, in one place for tuning. Lengths are in grid units (`metres` makes them), times in seconds.
// Ed has ruled none of them.
import { metres } from '../../scale';
import type { Round } from '../frame';

/** A dash is no longer than this, and no shorter than that, and goes this fast. */
export const DASH = { most: metres(3.1), least: metres(0.6), pace: metres(9.5) } as const;
/** Between two dashes there is no less than this. */
export const REST = 0.12;
/** The lanterns hang in rows this far apart, the first so far from the start, and the end so far past the last. */
export const ROWS = { apart: metres(2.7), first: metres(1.5), after: metres(1.4) } as const;
/** So much of the floor to each side of the middle is played on at the most, and at the least. */
export const HALF = { most: metres(2.1), least: metres(0.95) } as const;
/** Fox is as wide as this, for the light and the walls. */
export const FOX = metres(0.22);
/** In the light for this long altogether, Fox is seen; it is forgotten again in so long. */
export const SEEN = { after: 0.085, forgets: 1.4 } as const;
/** This near to the end is there. */
export const THERE = metres(0.65);
/** Seen, Fox is back in the last dark place, and stays there this long. */
export const BACK = 1.3;
/** Past the edge of the light by less than this in a dash is by a whisker. */
export const WHISKER = { within: metres(0.2), gives: 1, pace: 0.22, lasts: 0.42 } as const;
/** After each time seen the lights are so much smaller. */
export const HELPS = { by: 0.94, least: 0.75 } as const;
export const LINGERS = 1.3;
/** The camera: behind Fox, over the floor, and looking so far down. */
export const CAMERA = { behind: metres(2.5), up: metres(2), pitch: -0.4, nearest: metres(1.6) } as const;
/** No pool is larger, however wide the floor. */
export const LARGEST = metres(1.05);
/** Less than this to each side of the middle is a narrow floor. */
export const NARROW = metres(1.45);
/** Lanterns hang this high at the lowest, and no higher than that. */
export const HANGS = { least: metres(2.3), most: metres(3.4) } as const;

export interface SweepRound {
  readonly rows: number;
  /** How wide a pool of light is, from its middle, as a share of the floor to each side of the middle; and how long it takes to go to and fro. */
  readonly pool: number;
  readonly every: readonly [number, number];
  /** Rows with a second lantern, swinging against the first. */
  readonly pairs: number;
  /** Whether one swings along the way as well, over the dark places between rows. */
  readonly along: boolean;
}
export const SWEEP: Readonly<Record<Round, SweepRound>> = {
  1: { rows: 3, pool: 0.74, every: [4.4, 5], pairs: 0, along: false },
  2: { rows: 4, pool: 0.8, every: [3.8, 4.6], pairs: 0, along: false },
  3: { rows: 4, pool: 0.84, every: [3.3, 4.1], pairs: 0, along: true },
  4: { rows: 5, pool: 0.86, every: [3, 3.8], pairs: 1, along: true },
  5: { rows: 5, pool: 0.9, every: [2.6, 3.4], pairs: 2, along: true },
};
