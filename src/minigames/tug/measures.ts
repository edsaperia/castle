// Every number of Dog's tug (docs/TUG.md). None has been ruled on by Ed: first guesses, to be tuned by playing.
import { metres } from '../../scale';
import type { Round } from '../frame';

export interface TugRound {
  /** Seconds he rests, shows that he is about to pull, and pulls. */
  readonly rests: number;
  readonly tells: number;
  readonly pulls: number;
  /** How far a heave takes him at most, as a share of the whole way from the middle to where he loses his temper. */
  readonly heave: number;
  /** How likely he is to only make as if to pull, and to pull twice running. */
  readonly feints: number;
  readonly doubles: number;
  /** Seconds it is meant to take. */
  readonly par: number;
}
export const TUG: Readonly<Record<Round, TugRound>> = {
  1: { rests: 1.3, tells: 0.95, pulls: 0.6, heave: 0.31, feints: 0, doubles: 0, par: 24 },
  2: { rests: 1.15, tells: 0.8, pulls: 0.7, heave: 0.29, feints: 0, doubles: 0.25, par: 30 },
  3: { rests: 1, tells: 0.7, pulls: 0.75, heave: 0.27, feints: 0.25, doubles: 0.25, par: 36 },
  4: { rests: 0.9, tells: 0.58, pulls: 0.8, heave: 0.25, feints: 0.3, doubles: 0.35, par: 42 },
  5: { rests: 0.78, tells: 0.48, pulls: 0.85, heave: 0.23, feints: 0.35, doubles: 0.45, par: 50 },
};
/** The dug-in Dog is wound up all the way in so long; and held longer than this her paws slip. */
export const WINDS = 1;
export const SLIPS = 3;
/** What a pull of his takes, dug in and not; what slipping takes; and what letting go in the middle of a pull takes. */
export const TAKES = { dug: 0.05, loose: 0.42, slip: 0.14, letGo: 0.3 } as const;
/** A heave while he is about to pull is worth this share; and one half wound up much less than half, so that mashing the button is worth nothing. */
export const HEAVES = { told: 0.5, bends: 1.7 } as const;
/** Wound up less than this, she is not dug in yet when he pulls. */
export const DUG = 0.2;
/** Between two pulls running. */
export const GAP = 0.3;
/** So far over, he loses his temper: he shows it for so long, and then pulls with all he has for so long. */
export const FURY = { tells: 1.3, pulls: 1.4, back: 0.75 } as const;
/** Off her paws for so long after she has slipped, or been dragged to him; and where she is then. */
export const DOWN = { slip: 0.6, dragged: 1.4, back: -0.35 } as const;
/** Let go of, he flies for so long, and she is let through for so long before it is over. */
export const FLIES = 0.75;
export const PROUD = 3.4;
/** After so many times the par he tires, and pulls no harder than this share of it. */
export const TIRES = { after: 1.8, share: 0.35 } as const;

/** Where they stand, as metres in from the doorway he has his back to: he in the middle of it, how far that shifts either way, and she from him. */
export const STANDS = { him: metres(2), shifts: metres(1.15), apart: metres(1.75) } as const;
/** The floor that takes, in from the doorway. */
export const LANE = metres(5.4);
