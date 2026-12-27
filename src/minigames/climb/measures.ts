// Every number of the climb, in one place for tuning. Lengths are in grid units (`metres` makes them), times in seconds.
// Ed has ruled none of them.
import { metres } from '../../scale';
import type { Round } from '../frame';

export const GRAVITY = metres(9.81);
/** The paws hold this far over the feet. */
export const PAWS_UP = metres(1.7);

/** How far a leap goes, level. Up costs more of it and down less. */
export const LEAP = metres(1.65);
export const UPHILL = 1.15;
export const DOWNHILL = 0.8;
/** How far a paw reaches from hold to hold with the stick alone, and how long that takes. */
export const REACH = metres(0.9);
export const REACH_TIME = 0.62;
/** The paws settle this long before they reach on by themselves: a leap in time comes first. */
export const SETTLE = 0.42;
/** A leap's pace, and the shortest time it takes. */
export const LEAP_PACE = metres(2.3);
export const LEAST_FLIGHT = 0.3;
/** A clean spring, leapt just as the paws land, goes this much further and faster, and faster still in a row, up to so many. */
export const SPRING = { further: 1.32, faster: 1.2, more: 0.05, most: 4 } as const;
/** A leap pressed far too soon, in the air, is a fumble: the paws need this long before they can leap again. */
export const FUMBLE = 0.45;
/** And a fumble costs so much of the grip, so that pressing without looking wears the paws out. */
export const FUMBLE_TIRES = 0.09;
/** Each in a row costs that much more than the last, up to so many times it. */
export const FUMBLES_COUNTED = 4;
/** A hold within so many leaps, the way the stick points, is told of as too far. */
export const IN_SIGHT = 2;
/** With no hold where the stick points, the paws feel about for this long. */
export const FEEL_ABOUT = 0.35;
/** The ring round the paws begins to close this long before they land. */
export const RING_CLOSES = 0.42;
/** Lying on the ledge after a fall. */
export const WINDED = 0.7;
/** What a leap takes of the grip. A clean spring takes none. */
export const LEAP_TIRES = 0.05;
/** A ledge gives the whole grip back in this long. */
export const REST = 1.1;
/** Ivy slides down at this pace. */
export const IVY_SLIDES = metres(0.3);
/** Getting over the battlements, once the paws are on them. */
export const OVER = 0.9;
/** Hauling oneself up on to a window's sill, and down into the room behind it. */
export const IN_AT_WINDOW = 1.7;

/** The hook: how far off a beam can be, how fast the hook flies, and how fast the grip goes on the rope, as a share. */
export const HOOK = { range: metres(3), pace: metres(12), tires: 0.6 } as const;
/** The stick pumps a swing that has grown small: radians it is kept at least. */
export const LEAST_SWING = 0.75;
/** Let go of the rope, one flies on for this long at most. */
export const LONGEST_FLIGHT = 1.3;

/** The guard with a lantern who goes by below. */
export const GUARD = {
  pace: metres(1.9),
  /** How near under the climber he hears a move. */
  hears: metres(2),
  /** He comes into sight, and goes out of it, this far beyond the wall. */
  beyond: metres(7),
  /** He stops and looks up for this long when he has heard something. */
  looks: 2.4,
} as const;

/** Help comes, a rope let down from above, after so many falls or so many times the par. */
export const HELP = { falls: 5, pars: 2.6, pace: metres(0.8) } as const;

export interface ClimbRound {
  /** The way up, from hold to hold, is about this long. */
  length: number;
  /** Each leap of it, as a share of the furthest that a leap goes. */
  gaps: readonly [number, number];
  /** How many of its steps in ten need no leap. */
  near: number;
  /** A ledge after this many holds. */
  ledgeEvery: number;
  /** How many of its holds are loose stones, and ivy, as shares. */
  loose: number;
  ivy: number;
  /** How many swings on the hook. */
  swings: number;
  /** Other holds, off the way: good for a short cut, or for nothing. */
  others: number;
  /** Seconds between one guard and the next; none if it is 0. */
  guardEvery: number;
  /** Seconds the paws can hang on before a rest. */
  grip: number;
  /** A loose stone falls this long after it is touched, and ivy tears. */
  looseHolds: number;
  ivyHolds: number;
  /** A clean spring is pressed from this long before the paws land to this long after. */
  early: number;
  late: number;
  /** How far off the stick may point from a hold, in radians. */
  aim: number;
  /** The same where nothing is in reach that way: then a leap goes to what is, further round. Only for the first round. */
  finds?: number;
  /** How near a hold a flight off the rope has to pass. */
  catches: number;
}

const degrees = (angle: number) => (angle * Math.PI) / 180;

export const CLIMB: Readonly<Record<Round, ClimbRound>> = {
  1: { length: metres(17), gaps: [0.55, 0.75], near: 0.5, ledgeEvery: 4, loose: 0, ivy: 0.12, swings: 0, others: 3, guardEvery: 0, grip: 16, looseHolds: 2, ivyHolds: 4.5, early: 0.14, late: 0.28, aim: degrees(55), finds: degrees(100), catches: metres(0.6) },
  2: { length: metres(29), gaps: [0.6, 0.82], near: 0.3, ledgeEvery: 4, loose: 0.15, ivy: 0.15, swings: 1, others: 4, guardEvery: 0, grip: 13, looseHolds: 1.7, ivyHolds: 2.6, early: 0.12, late: 0.24, aim: degrees(50), catches: metres(0.55) },
  3: { length: metres(23), gaps: [0.65, 0.88], near: 0.15, ledgeEvery: 5, loose: 0.22, ivy: 0.18, swings: 1, others: 4, guardEvery: 13, grip: 11, looseHolds: 1.4, ivyHolds: 2.2, early: 0.11, late: 0.21, aim: degrees(45), catches: metres(0.5) },
  4: { length: metres(26), gaps: [0.72, 0.93], near: 0, ledgeEvery: 6, loose: 0.3, ivy: 0.2, swings: 1, others: 5, guardEvery: 11, grip: 9, looseHolds: 1.15, ivyHolds: 1.8, early: 0.1, late: 0.18, aim: degrees(40), catches: metres(0.45) },
  5: { length: metres(29), gaps: [0.78, 0.97], near: 0, ledgeEvery: 7, loose: 0.36, ivy: 0.22, swings: 2, others: 5, guardEvery: 9.5, grip: 7.5, looseHolds: 0.95, ivyHolds: 1.5, early: 0.09, late: 0.15, aim: degrees(36), catches: metres(0.4) },
};
