// Every number of the swoop, in one place for tuning. Lengths are in grid units (`metres` makes them), times in seconds,
// angles in radians. Ed has ruled none of them.
import { metres } from '../../scale';
import type { Round } from '../frame';

export interface RoundMeasures {
  /** How long a line may be, in shares of the best one through all of them that there is. */
  readonly breath: number;
}
export const MEASURES: Readonly<Record<Round, RoundMeasures>> = {
  1: { breath: 1.7 },
  2: { breath: 1.42 },
  3: { breath: 1.26 },
  4: { breath: 1.18 },
  5: { breath: 1.12 },
};

export const HALL = {
  /** So many of the hall's own candles, lamps and torches there have to be, and may be. */
  fewest: 4,
  most: 10,
  /** The highest of them that he reaches, over the floor; and he comes so far under a chandelier's ring. */
  highest: metres(3.6),
  under: metres(0.45),
  /** He flies so high over the floor, just over a candelabrum's flames, and needs so much round him, and over him to rise into between two. */
  high: metres(1.95),
  body: metres(0.4),
  rise: metres(0.3),
  /** The floor of a hall that will do: so much free air, in square units, and no more than this across, for it all to be seen. */
  least: 5,
  widest: metres(26),
  /** He begins so far from any of them. */
  apart: metres(1.6),
} as const;

export const FLYING = {
  /** How fast he goes on a straight, and what share of it in the tightest bend. */
  speed: metres(5.2),
  inBends: 0.55,
  /** The tightest bend he makes: he is languid, and swings wide of a corner. */
  bend: metres(0.8),
  /** He makes for the line so far ahead of him. */
  ahead: metres(0.8),
  /** Wings open, he puts out a candle that he passes as near as this. */
  reach: metres(0.85),
  /** Rolling, he goes so much faster, and each roll takes so long. */
  rolling: 1.2,
  roll: 0.6,
  /** Let go in the middle of one, he hurries round so many times as fast. */
  hurries: 2.4,
  /** From the floor to the line, and from the last of it to the floor again. */
  up: 0.9,
  down: 0.9,
  /** How long he takes his bow. */
  bow: 1.7,
} as const;

/** Begun nearer to a candle than this, in seconds, a roll is not over in time, however short the touch: the line is red there. */
export const TOO_LATE = 0.3;
/** Out of a roll so short a time before a candle is a close shave. */
export const SHAVES = 0.28;
/** What a trick is worth, times how many have gone right in a row. */
export const WORTH = { roll: 10, loop: 25, shave: 30 } as const;

/** After so many lines that left one burning, a line drawn is flown whatever is left, and there is more breath; after so many more they are left alone. */
export const HELP = { after: 3, breath: 1.4, gives: 6 } as const;
/** What the plan gives for looking, for each candle, and for a trick, in seconds. */
export const PLANNED = { looks: 5, each: 1.8, trick: 0.8 } as const;
