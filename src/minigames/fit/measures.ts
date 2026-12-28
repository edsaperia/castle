// Every number of Mouse's fitting (docs/MINIGAMES.md, *The lock*): how hard each round is, how the thumbs are read, and
// how the picture is laid out. Lengths in the picture are in **hands**: half the picture's height on a phone is one.
import type { Round } from '../frame';
import { metres } from '../../scale';

export interface FitRound {
  readonly pieces: number;
  /** Whether pieces lie turned, and a tap turns them. */
  readonly turns: boolean;
  /** How many squares of the hollow are cut across from corner to corner, at most. */
  readonly slants: number;
  /** How many pairs of pieces are easily taken for each other: as large, and as long and wide. At least, and at most. */
  readonly alike: readonly [least: number, most: number];
  /** Seconds that the plan gives it. */
  readonly par: number;
  /** So near its place, in squares, a piece goes home by itself. */
  readonly near: number;
  /** Whether the hollow glows where the piece in the paws would go. */
  readonly glows: boolean;
}

export const FIT: Readonly<Record<Round, FitRound>> = {
  1: { pieces: 4, turns: false, slants: 2, alike: [0, 1], par: 22, near: 0.8, glows: true },
  2: { pieces: 5, turns: true, slants: 3, alike: [0, 2], par: 36, near: 0.8, glows: false },
  3: { pieces: 6, turns: true, slants: 4, alike: [1, 4], par: 50, near: 0.8, glows: false },
  4: { pieces: 7, turns: true, slants: 5, alike: [2, 6], par: 66, near: 0.8, glows: false },
  5: { pieces: 8, turns: true, slants: 6, alike: [3, 9], par: 84, near: 0.8, glows: false },
};

/** What a piece may be: so large, in squares, no longer or wider than this, and no longer times wider; and all of them together, longer times wider: there has to be room for them beside the lock. */
export const PIECE = { least: 1.5, most: 5, longest: 3, box: 6, boxes: 46 } as const;
/** So many seconds after the last thing done, with a piece where it leaves no way to fill the rest, that is said. */
export const TELLS_WRONG = 5;

/** No more ways than this to fill the hollow, or it would be no puzzle. */
export const MOST_WAYS = 2;

/** After so much of the par one piece finds its own place, and another after each further share, until it is done. */
export const HELP = { first: 1.25, each: 0.25 } as const;

/** The picture, in hands, from its middle: what has to be seen of it, on however narrow a screen. */
export const PICTURE = { wide: 2.06, high: 1 } as const;
/** The hollow: the most it takes up, and how large a square of it may be. Its middle is a little over the picture's. */
export const HOLLOW = { wide: 1.34, high: 1.12, square: 0.262, up: 0.12 } as const;
/** Where the loose pieces lie, to either side: from the hollow's edge out, and between two heights, clear of the words above. */
export const TRAY = { from: 0.15, to: 2.02, low: -0.93, high: 0.6, between: 0.03 } as const;

/**
 * A piece held no further than this from a place it fits, in squares, has that place lit in the hollow, and drops into it
 * if it is let go: it floats over the thumb, and two new players of two let it go too low (#541). From `near` on it is drawn in as well.
 */
export const LANDS = 1.3;
/** A piece let go no further than this from a place it fits, in squares, was nearly there: that is said. */
export const NEARLY = 1.7;

/** The thumbs. One that goes no further than `still` was a tap; a piece under a finger is held so far above it; one that lands so near a piece has it; and for so many seconds after a tap, another there is for the same piece, though it may have turned from under the finger, unless it is on a different one. */
export const THUMB = { still: 0.075, above: 0.17, slack: 0.13, again: 1.5 } as const;
/** With keys: how fast the paws go, in hands a second, and how near a piece has to be to be taken. */
export const PAWS = { pace: 1.7, reach: 0.34 } as const;

/** How quickly a piece goes where it is wanted: under a finger, home, back to where it lay, and by itself. Shares a second. */
export const PACE = { held: 38, home: 30, back: 11, helped: 5, turns: 20 } as const;

/** Once it is full, in seconds from then: the works turn, the bolt goes back while the leather is rolled up, the door swings, and it is over. */
export const OPENS = { rolls: 0.85, rolled: 1.3, bolt: 0.75, slides: 0.42, door: 1.6, swings: 1.5, over: 3.6 } as const;

/** At work Mouse stands so far from the lock's front, as its paws reach: only then, for a door may swing out over where that is. */
export const AT_WORK = metres(0.39);

/** One hand on the door, in grid units: the picture is 40 cm high at the lock. */
export const HAND = metres(0.2);
/** The middle of the picture on the door, over the floor: as high as Mouse's own eyes. */
export const LOCK_HEIGHT = metres(1.02);
/** So far off a grand door's planks, clear of its straps and studs. */
export const OFF_STRAPS = metres(0.032);
/** And so far off the middle of the bars of a cell's door, before the great box of its own lock. */
export const OFF_LOCK_BOX = metres(0.08);
/** How far the plate's front, and the pieces in it, are off the leaf, in hands: the picture is measured there. */
export const FACE = 0.11;
/** The eye: how far off it is for a height of one hand either way, by the page's angle of view, in hands. */
export const EYE = 1 / Math.tan(Math.PI / 6);
/** The eye comes in to the lock from behind Mouse before the clock starts, and goes back as the door swings: in seconds. */
export const LOOKS = { waits: 0.35, comesIn: 1.1, goesBack: 1.6 } as const;
