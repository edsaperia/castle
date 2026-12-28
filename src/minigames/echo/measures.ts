// Every number of the echo, in one place for tuning. Lengths are in metres along his way and over its floor; times in
// seconds. Ed has ruled none of them.
import type { Round } from '../frame';

export interface RoundMeasures {
  /** One cry shows so many things, and there are so many at the least and at the most. */
  readonly verse: number;
  readonly things: readonly [number, number];
  /** Each rings for so long as the cry comes by it. */
  readonly rings: number;
  readonly speed: number;
}
export const MEASURES: Readonly<Record<Round, RoundMeasures>> = {
  1: { verse: 3, things: [3, 9], rings: 1.3, speed: 3 },
  2: { verse: 4, things: [4, 12], rings: 1.1, speed: 3.2 },
  3: { verse: 5, things: [5, 14], rings: 0.9, speed: 3.4 },
  4: { verse: 6, things: [6, 16], rings: 0.8, speed: 3.6 },
  5: { verse: 7, things: [6, 18], rings: 0.7, speed: 3.9 },
};

export const FLYING = {
  /** The middle of him over the floor: dipped, and up, where the ceiling lets him; and so much of him over and under that. */
  low: 1, high: 2.42, round: 0.25, under: 0.58,
  /** How quickly he goes from one to the other: languid, and no quicker. */
  answers: 8,
  /** So slowly while he listens, and with a thing just brushed. */
  listens: 0.5, brushed: 1.3, brushedFor: 0.6,
  rises: 0.8, down: 0.9, bow: 1.6,
} as const;

export const THINGS = {
  /** What hangs comes down to here, and what stands comes up to here: there is no way between. */
  hangs: 1.65, stands: 1.8,
  /** So far from one to the next, by the seed. */
  apart: [2.7, 3.3],
  /** Between what one cry shows and the next. */
  between: 4.5,
  /** At least this share of them are of the kind that there are fewer of: a stranger had eleven that stood and one that hung, and nothing to remember (#161). */
  fewer: 0.3,
  /** From where he begins to the first, and from the last to the end of the way. */
  first: 4.2, last: 1.2,
  /** Nothing hangs, or stands where he has to be up, under a ceiling lower than this; and nothing hangs from one higher. */
  lowest: 3.1, highest: 9,
} as const;

/** The cry goes along the way so fast, and it is dark again so long after the last has rung. */
export const CRY = { speed: 11, after: 0.15 } as const;
/** Changed so short a time before a thing, it is a close one. */
export const CLOSE = 0.6;
/** So long before he is at the next thing, something glints there and ticks: that it is there, but not which it is. */
export const NEARS = 1.1;
export const WORTH = { past: 10, close: 20 } as const;
export const PLANNED = { looks: 4, cry: 2.2 } as const;
export const AIR = { from: 0.55, to: 2.2, beside: 0.42 } as const;
