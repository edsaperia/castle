// Every number of the puzzle box: the plan's time, how fingers are read, how large it is and how it is seen.
import { metres } from '../../scale';
import type { Round } from '../frame';

/** Seconds that the plan gives each round. */
export const PAR: Readonly<Record<Round, number>> = { 1: 25, 2: 40, 3: 55, 4: 75, 5: 90 };
/** After so much of the par, and so many quiet seconds, the next bolt to slide shines, with where to. */
export const HELP = { after: 1.25, quiet: 6 } as const;
/** A finger so near a bolt has it, in squares; and one let go has it glide to the nearest square, at so many squares a second. Pushed so far past where it is stopped, it knocks. */
export const FINGER = { near: 0.42, glides: 14, pushes: 0.15 } as const;
/** With keys, a bolt that is held goes a square at a time, one in so many seconds. */
export const KEYS = { each: 0.15 } as const;
/** From when the gold bolt is free, in seconds: it slides out, the rest draw back one after another, the lid swings up, and it is over. */
export const OPENS = { out: 0.32, bolts: 0.45, each: 0.07, lid: 1.35, swings: 0.8, over: 4.4 } as const;

/** A square of the lid; the rim round it; how thick the box is, and what it stands on. */
export const SQUARE = metres(0.09);
export const RIM = metres(0.055);
export const BOX = { high: metres(0.26), block: metres(0.44), deep: metres(0.03) } as const;
export const TOP = BOX.block + BOX.high;
/** Mouse stands so far back from the box's middle. */
export const STANDS = metres(0.66);
/** The eye over it: so far off what it looks at, tipped so far from straight down, and looking so far beyond the middle, for the words above. */
export const EYE = { far: metres(0.73), tip: 0.36, beyond: metres(0.03) } as const;
