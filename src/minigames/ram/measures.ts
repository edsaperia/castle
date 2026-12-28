// Every number of Dog's ram (docs/RAM.md). None has been ruled on by Ed: first guesses, to be tuned by playing.
import { metres } from '../../scale';
import type { Round } from '../frame';

/** How hard she goes at it, in spots; and how hard one blow has to be. */
export type Force = 1 | 2 | 3 | 4;
export const HARDEST: Force = 4;

export interface RamRound {
  /** Blows until it gives altogether. */
  readonly blows: number;
  /** Seconds of winding up to each spot more. */
  readonly winds: number;
  /** How hard the next blow must be is not to be seen, until she has knocked. */
  readonly isHidden: boolean;
  /** Seconds it is meant to take. */
  readonly par: number;
}
export const RAM: Readonly<Record<Round, RamRound>> = {
  1: { blows: 2, winds: 0.45, isHidden: false, par: 9 },
  2: { blows: 3, winds: 0.4, isHidden: false, par: 13 },
  3: { blows: 3, winds: 0.36, isHidden: true, par: 20 },
  4: { blows: 4, winds: 0.31, isHidden: true, par: 25 },
  5: { blows: 4, winds: 0.26, isHidden: true, par: 25 },
};
/** Wound right up, her paws slip after so long; and she is off them for so long. */
export const HOLDS = 1.1;
export const DOWN = 0.7;
/** From letting go to the blow, the gentlest and the hardest; and from the blow until she is back and can go again. */
export const RUNS = { gentle: 0.42, hard: 0.24 } as const;
export const BACK = 0.55;
/** She stands proud beyond it for so long before it is over. */
export const PROUD = 2.2;

/** She winds up so far in from the doorway, and strikes with her middle so far from its. */
export const STANDS = metres(2.1);
export const STRIKES = metres(0.62);
/** The floor that takes, in from the doorway. */
export const LANE = metres(3);
/** A way is walled up, or a door hung, no narrower than this. */
export const WIDE = { least: metres(0.95), most: metres(2.2) } as const;
/** A jammed door gives so far at each blow but the last, and then swings wide, in radians. */
export const DOOR = { gives: 0.09, opens: (88 * Math.PI) / 180, swings: 0.5, thick: metres(0.12) } as const;
/** The stones of a blow are down so long after it. */
export const FALLS = 0.7;
