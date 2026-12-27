// Every number of the drop, in one place for tuning. Lengths are in grid units (`metres` makes them), times in seconds,
// angles in radians. Ed has ruled none of them.
import { metres } from '../../scale';
import type { Round } from '../frame';

/** Where it can be flown: round and round a tall room or a court. */
export const ROUNDS_OF_AIR = {
  /** How high over the floor the bat flies, the best first. */
  heights: [metres(4.6), metres(5.4), metres(3.9), metres(6.4)],
  /** The way round is an oval: half its length at most. */
  longest: metres(13),
  /**
   * Free air all round it, which is half the bat's wings and a margin; the tightest turn; and how far it keeps from the
   * middle of a chandelier, which is nothing to walk into, but is to a bat; and half the oval's length at least. Where there is
   * no such way round, the second will do, and then the third, which is for the smaller halls.
   */
  rooms: [
    { air: metres(1.15), turns: metres(3), chandelier: metres(1.9), shortest: metres(3.4) },
    { air: metres(0.85), turns: metres(2.1), chandelier: metres(1.5), shortest: metres(3.4) },
    { air: metres(0.7), turns: metres(1.7), chandelier: metres(1.2), shortest: metres(2.8) },
  ],
} as const;

export interface RoundMeasures {
  /** How fast the bat goes round. */
  readonly speed: number;
  /** What is dropped, in turn: to a friend, or on a guard. */
  readonly drops: readonly ('friend' | 'guard')[];
  /** Whether the guard walks, how far to each side of his middle, and how fast. */
  readonly walks: number;
  readonly walking: number;
  /** How much of the mark on the floor is seen, 0 to 1, where it would fall if it were let go now. */
  readonly mark: number;
  /** How near the middle is a hit, on a head and into the paws. */
  readonly head: number;
  readonly paws: number;
  /** How far to a side of the middle of its way it may have to be steered, as a share of the room there. */
  readonly aside: number;
  /** How slowly time goes as the mark comes up to somebody, 1 for no slower, for there to be time to let go. */
  readonly slows: number;
  /** How hard draughts push it across its way. */
  readonly wind: number;
  /** How much of a time round the plan gives each thing. */
  readonly planned: number;
}
export const MEASURES: Readonly<Record<Round, RoundMeasures>> = {
  1: { speed: metres(3.9), drops: ['friend', 'guard', 'friend'], walks: 0, walking: 0, mark: 1, head: metres(1.05), paws: metres(1.15), aside: 0.1, slows: 0.55, wind: 0, planned: 0.45 },
  2: { speed: metres(4.6), drops: ['guard', 'friend', 'guard'], walks: metres(1), walking: metres(0.4), mark: 1, head: metres(0.9), paws: metres(0.98), aside: 0.4, slows: 0.78, wind: 0, planned: 0.75 },
  3: { speed: metres(5.1), drops: ['guard', 'friend', 'guard'], walks: metres(1.4), walking: metres(0.6), mark: 0.9, head: metres(0.85), paws: metres(0.94), aside: 0.55, slows: 0.88, wind: metres(0.3), planned: 1 },
  4: { speed: metres(5.3), drops: ['friend', 'guard', 'friend', 'guard'], walks: metres(1.6), walking: metres(0.7), mark: 0.8, head: metres(0.83), paws: metres(0.92), aside: 0.55, slows: 0.88, wind: metres(0.35), planned: 1.1 },
  5: { speed: metres(5.7), drops: ['guard', 'friend', 'guard', 'guard'], walks: metres(1.8), walking: metres(0.8), mark: 0.7, head: metres(0.78), paws: metres(0.87), aside: 0.6, slows: 0.94, wind: metres(0.45), planned: 1.35 },
};

export const FLYING = {
  /** How fast the stick takes it across its way, and how quickly it answers and lets go: shares a second. */
  across: metres(1.8),
  answers: 5,
  /** Let alone, it goes back to the middle of its way, by such a share of how far off it is in a second. */
  back: 0.9,
  /** It leaves the middle of its way by no more than this, however much air there is. */
  furthest: metres(1.9),
  /** What it holds hangs so far under the middle of its body. */
  hangs: metres(0.45),
} as const;

export const FALLING = {
  gravity: metres(9.81),
  /** So far from the middle, it still falls beside a friend, who picks it up: but it is heard. */
  beside: metres(1.9),
  /** Nearer than this, a miss is told as too soon or too late. */
  nearly: metres(3.2),
  /** A guard as near as this to where something lands looks up from his round, for so long. */
  startles: metres(4),
  looksUp: 2.2,
  /** The next thing is in its feet so long after the last has come down, and one that missed so long after it was fetched. */
  next: 0.6,
  fetched: 2.2,
} as const;

/** Let go so many seconds after the mark was last green, it is as good as on it: a thumb is a little late, and so is a phone. */
export const GRACE = 0.1;

/** The mark on the floor is a circle so wide, to its edge. */
export const MARK = metres(0.42);
/**
 * The ring round whoever a thing is for, to its edge. A hit is told from the middle of what falls: so the ring is less than
 * that by the mark's own half, and the mark is on them just when the two touch.
 */
export const ringOf = (reach: number): number => reach - MARK;

/** Time slows within this of somebody, beyond where it is a hit, and changes its pace so quickly: a share a second. */
export const SLOWS = { within: metres(1.3), changes: 9 } as const;

/** After so many misses at one, the mark is shown whole and near enough is near enough; after so many, the crew do without. */
export const HELP = { after: 2, wider: 1.5, gives: 6, laps: 6 } as const;
/** How long it goes on after the last has come down, for the catch or the stars to be seen. */
export const ENDS = 1.6;
/** Where somebody may stand: this much room, and this far from anybody else. */
export const STANDS = { radius: metres(0.55), height: metres(1.8), apart: metres(3), /** Bat comes down so far from them. */ beside: metres(1.2) } as const;
