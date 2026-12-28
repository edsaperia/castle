// Every number of Dog's tray (docs/TRAY.md). None has been ruled on by Ed: first guesses, to be tuned by playing.
import { metres } from '../../scale';
import type { Round } from '../frame';

export interface TrayRound {
  /** Jars to smash, and stacks of barrels to keep clear of, for every hundred metres. */
  readonly jars: number;
  readonly barrels: number;
  /** How much faster than in the first she goes. */
  readonly pace: number;
}
export const TRAY: Readonly<Record<Round, TrayRound>> = {
  1: { jars: 9, barrels: 0, pace: 1 },
  2: { jars: 9, barrels: 2, pace: 1.08 },
  3: { jars: 10, barrels: 4, pace: 1.16 },
  4: { jars: 11, barrels: 6, pace: 1.24 },
  5: { jars: 12, barrels: 8, pace: 1.32 },
};

/** Pieces of loot on the shield with her. */
export const LOOT = 5;
/** Metres a second: how fast she sets off for each force; what she never falls below, and never goes beyond. */
export const PACE = { sets: [metres(3.4), metres(4.4), metres(5.4), metres(6.6)], least: metres(3), cruise: metres(4.6), most: metres(9) } as const;
/** Metres a second each second: down a slope of one in one; and how soon she comes back to a cruise on the level, by the second. */
export const PULLS = metres(6.5);
export const EASES = 0.55;
/** Sideways: what the stick gives, with her paws dug in, how soon it dies away, and what share of a bend throws her out. */
export const STEERS = { stick: metres(11), dug: metres(19), dies: 4.2, thrown: 0.2 } as const;
/** Tighter than this is a spiral stair: its wall carries her round, and knocks nothing off. */
export const SPIRAL = 1;
/** Paws dug in cost so much pace each second; round a bend they wind her up, all the way in so long, and let go that gives so much. */
export const DIGS = { costs: metres(3.2), winds: 0.9, gives: metres(4.2), bend: 0.22 } as const;
/** Half of what she and the shield are across. */
export const HALF = metres(0.3);
/** Coming at a wall sideways faster than this, as only a bend or her paws dug in can throw her, knocks a piece off, and costs this share of her pace. */
export const KNOCK = { from: metres(3.2), costs: 0.22, spares: 0.9 } as const;
/** Barrels stop her nearly dead, and she is not hit again for so long. */
export const BARRELS = { keeps: 0.4, half: metres(0.38) } as const;
export const JAR = { half: metres(0.26), keeps: 0.985 } as const;
/** Held for so long before she sets off, she is wound up to each force: as in the barge (`src/minigames/windUp.ts`). */
export { WINDS } from '../windUp';
/** Held longer than this, she is off all the same. */
export const LONGEST_WIND = 2.6;
/** She skids to a stop, and is proud, for so long. */
export const PROUD = 2.2;
/** A ride is no shorter and no longer than this, and drops at least so much: a floor is 4 m. */
export const RIDE = { least: metres(45), most: metres(230), drops: metres(3.6) } as const;
