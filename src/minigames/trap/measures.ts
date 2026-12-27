// Every number of Mouse's trap floor (docs/MINIGAMES.md, *The trap floor*). None has been ruled on by Ed: first guesses, to be
// tuned by playing.
import type { Round } from '../frame';
import { metres } from '../../scale';

/** A stone of the floor: two thirds of a metre, three to every two squares of the floor that Dog's push finds. */
export const STONE = metres(2 / 3);
export const TO_EACH = 1.5;

export interface TrapRound {
  /** The share of the stones that is false. */
  readonly share: number;
  /** How hard the hardest thing is that has to be worked out: 1 from one number alone, 2 from two numbers together. */
  readonly thought: 1 | 2;
  /** How many times something has to be worked out before one is across, at least and at most. */
  readonly steps: readonly [least: number, most: number];
  /** Seconds that the plan gives it. */
  readonly par: number;
}

export const TRAP: Readonly<Record<Round, TrapRound>> = {
  1: { share: 0.14, thought: 1, steps: [5, 10], par: 30 },
  2: { share: 0.17, thought: 1, steps: [6, 14], par: 45 },
  3: { share: 0.19, thought: 2, steps: [8, 20], par: 60 },
  4: { share: 0.205, thought: 2, steps: [10, 28], par: 75 },
  5: { share: 0.22, thought: 2, steps: [12, 40], par: 90 },
};

/** The fingers: one that stays on a stone so long puts a peg in it, and one that goes further than this, in halves of the picture's height, drags. */
export const FINGER = { holds: 0.36, still: 0.09 } as const;
/** How fast Mouse goes over stones that are known, in stones a second; how long it listens at one; and how soon after each other the quiet ones round a silent stone are chalked. */
export const PACE = { stones: 11, listens: 0.12, ripples: 0.045 } as const;
/** A false stone tips, and Mouse hangs from its edge and climbs out: seconds. */
export const FALLS = 2.6;
/** After this share of the par, and so many seconds with nothing new, a stone that must be sound is shown. */
export const HELP = { after: 1.5, quiet: 7 } as const;
/** Once across, in seconds from then: the lever, the stones locking one after another, and the end. */
export const LOCKS = { lever: 0.5, ripples: 1.3, over: 2.6 } as const;
/** With nothing to do for so many seconds, Mouse goes so many stones at most to where it stands before nothing that is read. */
export const ASIDE = { after: 0.35, far: 6 } as const;
