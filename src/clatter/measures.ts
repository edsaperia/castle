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
  /** For so long after one has gone over, whoever did it flinches, and goes no faster than this. */
  flinches: 0.5, flinching: metres(0.5),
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
  /** They keep so far from a doorway that somebody comes in by, and from what is to be taken: nearer as it goes on, when the eye is on something else. */
  readonly wayIn: number;
  readonly things: number;
}
/** By the round of the heist: closer to the way and more of them. */
export const PLACING: readonly PlacingMeasures[] = [
  { room: metres(0.25), every: metres(13), pairs: 0.35, wayIn: metres(1.5), things: metres(1.5) },
  { room: metres(0.18), every: metres(12), pairs: 0.5, wayIn: metres(1.2), things: metres(1.1) },
  { room: metres(0.13), every: metres(10), pairs: 0.7, wayIn: metres(1.1), things: metres(1) },
];
/** They keep so far from each other, but for pairs, from any doorway, and from where a beat begins. */
/** And from a sign on the wall only so far that it hides none of it: there are shields by most ways out. */
export const APART = { others: metres(3), doorway: metres(1), starts: metres(2.6), signs: metres(0.6) } as const;
/** Each is in plain sight from every one of these distances before it on the way, and no further to a side of where one is going than this, in radians. */
export const SEEN = { from: [metres(2.6), metres(2), metres(1.4)], within: 0.85 } as const;
export const MOST = 40;
/** Or more, on a way that has had none for so long: within a minute's walk, 72 m, there is another. The last walks of a long heist had none, for the first had taken them all. */
export const NONE_FOR = metres(40);
/** And under the sky besides. */
export const MOST_OPEN = 14;
/** A crash under the sky is heard so much further than the same indoors. */
export const OUTSIDE = 1.5;
/** One that stands near a drop leaves nobody room to be on that side of it: so far round it there is floor, or a wall. */
export const BY_A_DROP = metres(0.7);
