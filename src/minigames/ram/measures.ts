// Every number of Dog's ram (docs/RAM.md). None has been ruled on by Ed: first guesses, to be tuned by playing.
import { metres } from '../../scale';
import type { Round } from '../frame';
import { WINDS, type Force } from '../windUp';

/** How hard she goes at it, and how hard one blow has to be: the wind-up of all her games (`src/minigames/windUp.ts`). */
export type { Force } from '../windUp';
export const HARDEST: Force = 4;

export interface RamRound {
  /** Blows until it gives altogether. */
  readonly blows: number;
  /** How hard the next blow must be is not to be seen, until she has knocked. */
  readonly isHidden: boolean;
  /** Seconds it is meant to take. */
  readonly par: number;
}
export const RAM: Readonly<Record<Round, RamRound>> = {
  1: { blows: 2, isHidden: false, par: 9 },
  2: { blows: 3, isHidden: false, par: 13 },
  3: { blows: 3, isHidden: true, par: 20 },
  4: { blows: 4, isHidden: true, par: 25 },
  5: { blows: 5, isHidden: true, par: 31 },
};
/** Held for so long, in seconds, her paws slip: about a second after she is wound right up. And she is off them for so long. */
export const HOLDS = WINDS[HARDEST - 1] + 1.1;
export const DOWN = 0.7;
/** Harder than it needed, she sees stars: off her paws for so long, which is longer than a knock takes. */
export const STARS = 2.6;
/** From letting go to the blow, the gentlest and the hardest; and from the blow until she is back and can go again. */
export const RUNS = { gentle: 0.42, hard: 0.24 } as const;
export const BACK = 0.55;
/** A knock takes so long, there and back. */
export const KNOCK = { runs: 0.3, back: 0.25 } as const;
/** She stands proud beyond it for so long before it is over. */
export const PROUD = 2.2;

/** She winds up so far in from the doorway, and strikes with her middle so far from its. */
export const STANDS = metres(2.1);
export const STRIKES = metres(0.62);
/** The floor that takes, in from the doorway. */
export const LANE = metres(3);
/** A way is walled up, or a door hung, no narrower than this. */
export const WIDE = { least: metres(0.95), most: metres(2.2) } as const;
/** A jammed door gives so far in all before the last blow, and then swings wide, in radians. */
export const DOOR = { gives: 0.6, opens: (88 * Math.PI) / 180, swings: 0.5, thick: metres(0.12) } as const;
/** The stones of a blow are down so long after it. */
export const FALLS = 0.7;
