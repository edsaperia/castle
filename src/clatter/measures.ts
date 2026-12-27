// Every number of the things that can fall on the ways of a heist, in one place for tuning. Lengths are in grid units
// (`metres` makes them), times in seconds, angles in radians. Ed has ruled none of them.
import { metres } from '../scale';

/** How a touch is taken. Paces are in units a second: a walk is 0.7, a run 1.75. */
export const TOUCH = {
  /** Faster than this is a run. */
  runs: metres(2.2),
  /** At a run, a touch going into it at this much or more has it over at once; less only rocks it. */
  hits: metres(0.7),
  /** A walk into it sets it rocking so fast, for each unit a second straight into it; a graze at a run the same. */
  rocks: 1.5,
  /** Somebody who goes on leaning on it, so long in all, has it over. Let go, it forgives that at the same pace. */
  leans: 0.9,
  /** Slower than this into it is no touch at all. */
  least: metres(0.12),
  /** Running into it leaves so much of one's pace, and throws one back by so much of what went into it. */
  staggers: 0.2, throwsBack: 0.6,
  /** Run into straight on, it goes over so far to one side, in radians, if there is so much room there: out from behind whoever did it. */
  goesAside: 0.75, needs: metres(1.6),
} as const;

/** How it rocks: how often a second, how quickly it dies down, and how far it can go before it is over. */
export const ROCK = { often: 1.15, dies: 1.5, over: 0.2, leansTo: 0.13 } as const;

/** The pieces in the air and on the floor. */
export const FALL = {
  gravity: metres(9.81),
  /** What a bounce leaves, and a slide on the floor each second. */
  bounces: 0.34, slides: 2.6,
  /** Slower than this, a piece lies still. */
  rests: metres(0.12),
  /** Nothing goes on for longer than this. */
  longest: 6,
} as const;

export interface PlacingMeasures {
  /** Free room between the thing and the middle of any way past it, besides half a body. */
  readonly room: number;
  /** One for so much of the way. */
  readonly every: number;
  /** The share that stand in twos, one on either side of the way, with a gap to go through. */
  readonly pairs: number;
}
/** By the round of the heist: closer to the way and more of them. */
export const PLACING: readonly PlacingMeasures[] = [
  { room: metres(0.25), every: metres(18), pairs: 0.35 },
  { room: metres(0.18), every: metres(14), pairs: 0.5 },
  { room: metres(0.13), every: metres(11), pairs: 0.7 },
];
/** They keep so far from each other, but for pairs, from a doorway and from one that somebody comes in by, from what is to be taken, and from where a beat begins. */
export const APART = { others: metres(3), doorway: metres(1), wayIn: metres(1.5), things: metres(1.5), starts: metres(2.6) } as const;
/** Each is in plain sight from every one of these distances before it on the way, and no further to a side of where one is going than this, in radians. */
export const SEEN = { from: [metres(2.6), metres(2), metres(1.4)], within: 0.85 } as const;
export const MOST = 40;
