// Every number of the snatch, in one place for tuning. Lengths are in grid units (`metres` makes them), times in seconds,
// angles in radians. Ed has ruled none of them.
import { metres } from '../../scale';
import type { Round } from '../frame';

/** Where it is flown: round and round under the vault of a jail, one storey high. */
export const RING = {
  /** How wide the way round is, from its middle, and how high the middle of Bat's body is over the floor: the best first. */
  radii: [metres(1.3), metres(1.05), metres(0.85)],
  heights: [metres(2.45), metres(2.2), metres(1.95)],
  /** Free air all round it: half his wings, drawn in more where there is less. */
  airs: [metres(0.65), metres(0.5), metres(0.4)],
  /** Free over him. */
  over: metres(0.45),
} as const;

export interface SnatchRound {
  /** How fast Bat goes round. */
  readonly speed: number;
  /** So long before the light, or after it, a press is still in time. */
  readonly near: number;
}
export const MEASURES: Readonly<Record<Round, SnatchRound>> = {
  1: { speed: metres(2.7), near: 0.26 },
  2: { speed: metres(3.2), near: 0.2 },
  3: { speed: metres(3.8), near: 0.15 },
  4: { speed: metres(4.4), near: 0.115 },
  5: { speed: metres(5), near: 0.09 },
};
/** A press comes a little after the eye: so much later is as good. */
export const GRACE = 0.08;

export const SWOOP = {
  /** The least time down to what he wants, whatever the way; the moment there, for the keys and for the lock; and the way back up. */
  least: 0.42, takes: 0.16, turns: 0.5, back: 0.95,
  /** Half as wide as he is with his wings folded. */
  folded: metres(0.3),
  /** From where he is by himself, up to the ring; and down to his feet at the end. */
  up: 0.95, down: 0.8,
} as const;

/** After so many misses the light is green for longer, by so much; after so many, he goes by himself as it turns. */
export const HELP = { after: 2, longer: 1.7, alone: 4 } as const;
/** How long the cell's door takes to swing open. */
export const SWINGS = 1.1;
/** Played by itself, whoever was locked up is seen to come out, for so long, so far within the bars to begin with and so far before them at the end. */
export const COMES_OUT = { for: 1.7, from: metres(0.4), to: metres(0.72) } as const;
/** The middle of his body over his feet, and how far from the wall it is as he takes the keys, or has one in the lock. */
export const [MIDDLE, OFF] = [metres(0.7), metres(0.5)];
/** He comes down so far before the door, out of its way. */
export const STANDS = metres(1.3);
/** Nearer to the middle of the ring than this, level, he can take off for it. */
export const TAKES_OFF = metres(4);
