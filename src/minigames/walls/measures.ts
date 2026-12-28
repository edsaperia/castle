// Every number of Mouse's way inside the walls (docs/WALLS.md). First guesses, to be tuned by playing; none ruled on by Ed.
import { metres } from '../../scale';
import type { Round } from '../frame';

export interface WallsRound {
  /** How many corners have more than one way on, where the way told has to be remembered. */
  readonly choices: number;
  /** How many walls long a wrong way is before it is blocked. */
  readonly deep: number;
  /** Whether the way stays written up all the time. */
  readonly isKept: boolean;
  /** How many go by outside, at the most. */
  readonly passers: number;
}
export const WALLS: Readonly<Record<Round, WallsRound>> = {
  1: { choices: 2, deep: 1, isKept: true, passers: 1 },
  2: { choices: 3, deep: 1, isKept: false, passers: 1 },
  3: { choices: 4, deep: 1, isKept: false, passers: 2 },
  4: { choices: 5, deep: 2, isKept: false, passers: 2 },
  5: { choices: 6, deep: 2, isKept: false, passers: 2 },
};
/** The shortest way through the walls that is worth it, and the longest for each choice. */
export const LONG = { least: metres(7), most: metres(14), each: metres(7) } as const;

/** Half as wide as the way is, how high it is, and how high her eyes are on all fours. */
export const BORE = { half: metres(0.2), high: metres(0.8), eye: metres(0.25) } as const;
/** Dog, outside by a fork, with her nose in at a crack of the right way: so far along that, stood so far out from the middle of the wall, the first that is free, with so much space; and seen no further round than this from where Mouse has to choose. */
export const NOSE = { along: [metres(0.7), metres(0.55), metres(0.45), metres(0.36), metres(0.28), metres(0.9)], /** It comes so far in from the side of the way. */ pokes: metres(0.2), outs: [metres(1.05), metres(0.9), metres(1.25)], wide: metres(0.2), seen: 0.85 } as const;
/** Beams across the way: how high their undersides are, how thick, about how far apart, clear of the corners by so much, and from how far off she ducks and how low. */
export const BEAM = { under: metres(0.33), thick: metres(0.1), each: metres(2.4), end: metres(0.9), ducks: metres(0.55), low: metres(0.07) } as const;
/** A guard outside: so far from the middle of the wall, the nearest that is free, his own half width, clear of its ends, and the shortest stretch worth it. */
export const BOOTS = { outs: [metres(0.65), metres(0.8), metres(1), metres(1.25)], wide: metres(0.22), end: metres(0.1), step: metres(0.2), least: metres(1.8), pace: metres(1.15), stride: metres(1.3), /** Along the wall, he is before a crack from this near, and it is as light as ever from twice that. */ shades: metres(0.3), /** The cracks there are so much wider. */ wider: 1.9, /** And so near each other. */ cracks: metres(0.62) } as const;
/** He hears whoever moves within this of him, faster than this, for so long; but not in the first moments after his steps are heard. He then bangs on the wall, and listens for so long. */
export const HEARS = { near: metres(1.25), /** She is told of him from here. */ warns: metres(4), pace: metres(0.25), after: 0.22, grace: 0.6, listens: 1.8, /** Level with her he stops for so long all the same; and so far on he is past. */ stops: 1.2, past: metres(0.7) } as const;
/** He bangs on the wall: she is thrown so far, so many times a second, dying away so quickly; keeps her eye inside and low for so long before she looks after him; and so many bits of the wall come down in front of her, from so near to so far. */
export const BANG = { throws: metres(0.022), shakes: 11, dies: 5, hides: 0.9, low: metres(0.07), bits: 40, near: metres(0.35), far: metres(1.3), falls: metres(9.8) } as const;
/** Grid units a second along a wall, and how quickly she gets to that pace. */
export const PACE = { goes: metres(2.1), /** The share of it so near a bend that turns more than a little. */ bends: 0.5, near: metres(0.45), quickens: 7, each: metres(0.42) } as const;
/** She stops so far before a corner where she has to choose, and before what blocks a way. */
export const STOPS = { choice: metres(0.62), blocked: metres(0.55) } as const;
/** How far the stick is pushed for it to count, how near its middle it is let go, and how long it is held on at a corner to mean straight on. */
export const STICK = { counts: 0.45, rests: 0.3, held: 1.3 } as const;
/** Seconds that she takes to turn about, to go in at the hole, and to come out of the other. */
export const TAKES = { turn: 0.45, in: 1.5, out: 1.7 } as const;
/** After so much of the par, and so many seconds stood still, the right way shines. */
export const HELP = { after: 1.2, quiet: 5 } as const;
/** The par: a pace well under hers, for the bends, and so long for each choice. */
export const PAR = { pace: metres(1.35), each: 2.5, both: 4, passer: 3, look: 3 } as const;
/** She stands so far before the hole, and gets up so far before the other. */
export const STANDS = metres(0.85);
/**
 * Something to be longed for, seen by a crack: from so far off at most, no further round from square to the wall than this, from cracks this
 * far from the ends of a wall and tried this far apart. She is told of it from so near, and sees it stood within so much of the crack, once she
 * has looked for so long. A way with one is worth so much more, a choice being 10, and one meant for last so much more than another.
 */
export const GLIMPSE = { far: metres(11), /** Nearer than this she is under its table. */ nearest: metres(2.2), round: 0.75, end: metres(0.4), each: metres(0.2), told: metres(2.4), /** She goes slower from here. */ slows: metres(1.3), near: metres(0.7), looks: 0.4, worth: 14, great: 6, nearer: 4, /** Half its crack's width. */ half: metres(0.11), /** She looks from so far behind the crack, and what she looks at comes so much nearer, to be about as large as at so far. */ back: metres(0.07), as: metres(1.5), most: 3.5 } as const;
