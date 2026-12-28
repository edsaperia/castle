// Every number of the clockwork: how hard each round is, how large its works are, and how fingers are read. Lengths in
// the works are in their own units, the board's near left corner at 0, 0; the loose cogs lie to the right of it.
import { metres } from '../../scale';
import type { Round } from '../frame';

export interface CogsRound {
  /** How many cogs it takes from the wheel that drives to the one that is to turn. */
  readonly chain: number;
  /** Cogs from one of those to a second wheel that is to turn, if there is one. */
  readonly branch: number;
  /** Whether there is another way over other pegs, which has the first wheel turn the wrong way. */
  readonly hasWrongWay: boolean;
  /** Cogs that are not needed. There is room for six in all beside the board. */
  readonly spare: number;
  /** Pegs that are of no use. */
  readonly idle: number;
  /** Seconds that the plan gives it. */
  readonly par: number;
}
export const COGS: Readonly<Record<Round, CogsRound>> = {
  1: { chain: 2, branch: 0, hasWrongWay: false, spare: 0, idle: 1, par: 25 },
  2: { chain: 3, branch: 0, hasWrongWay: false, spare: 0, idle: 2, par: 40 },
  3: { chain: 4, branch: 0, hasWrongWay: true, spare: 1, idle: 1, par: 55 },
  4: { chain: 4, branch: 1, hasWrongWay: true, spare: 1, idle: 2, par: 75 },
  5: { chain: 5, branch: 1, hasWrongWay: true, spare: 0, idle: 2, par: 90 },
};

/** How far a cog reaches to where its teeth meet another's. Whole twentieths, so that all teeth are of one size: one for each. */
export const SIZES = [0.6, 0.75, 0.9, 1.05, 1.2] as const;
export const TEETH = 20;
export const BOARD = { wide: 9.4, high: 5.5, edge: 0.12 } as const;
/** The leather that loose cogs lie on in two columns, beside the board: from and to how far to the right. */
export const TRAY = { from: 9.65, to: 14.45, gap: 0.12 } as const;
/** Two cogs mesh when they are this near to touching; nearer than that by so much, there is no room for one of them. */
export const TOUCH = 0.05;
export const CLASH = 0.04;

/** A finger so near a cog has it, a cog let go so near a peg goes on it, and one that is held is seen so far beyond the finger. */
export const FINGER = { near: 0.35, peg: 0.62, over: 0.4 } as const;
export const KEYS = { each: 0.18 } as const;
/** After so much of the par, and so many quiet seconds, a cog finds its own peg, and another after each such quiet. */
export const HELP = { after: 1.25, quiet: 7 } as const;
/** Radians a second at the driving wheel; and how quickly a cog goes home, in units a second. */
export const PACE = { drives: 1.1, home: 30 } as const;
/** From when every wheel turns as it should, in seconds: it runs faster, strikes so many times, and is over. */
export const RUNS = { faster: 0.5, strikes: 1.3, each: 0.55, times: 3, over: 3.8 } as const;
/** The same where it lifts a grille: the picture goes to it, it goes up for so long, and it is over. And before it all, how long the grille is looked at. */
export const LIFTS = { goes: 1, comes: 0.9, from: 2, takes: 1.7, over: 4.6, first: 1.1 } as const;
/** And where it is the castle's clock: it goes, the picture goes up along its shaft, it strikes so long after its hands move, and it is over. */
export const GOES = { from: 0.5, looks: 1, comes: 1.1, strikes: 0.4, over: 6 } as const;

/** How thick a cog is, and how high things are over the bench: the plate, a cog on its peg, and one in the fingers. */
export const THICK = 0.16;
export const LIES = { plate: 0.1, cog: 0.2, held: 0.62 } as const;
export const UNIT = metres(0.07);
/** The bench it lies on: how high, and the middle of the board and the leather beside it, in its own units. */
export const HIGH = metres(0.7);
export const MIDDLE = { x: TRAY.to / 2, y: BOARD.high / 2 } as const;
/** What has to be clear round the middle; how far back Mouse stands; and the eye over it. */
export const BENCH = { clear: metres(0.56), top: HIGH, stands: metres(0.7), eye: { far: metres(0.465), tip: 0.14, beyond: metres(0.034) } } as const;
