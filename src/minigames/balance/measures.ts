// Every number of balancing, in one place for tuning. Lengths are in grid units (`metres` makes them), times in seconds. A
// lean is from -1, falling to the left, to 1, falling to the right. Ed has ruled none of them.
import { metres } from '../../scale';
import type { Round } from '../frame';

/** Going, with the button held: at this pace, and with the stick pushed up, at that. */
export const PACE = { goes: metres(0.95), hurries: metres(1.55) } as const;
/** How much faster a lean grows in a hurry; how hard the stick pushes against it; and how it is damped. */
export const LEANS = { hurried: 1.5, pushes: 5.2, damps: 1.6 } as const;
/** Down on all fours, the lean goes in about this long, and a gust pushes by no more than this share. */
export const GRIPS = { rights: 0.22, share: 0.04 } as const;
/** A gust is seen coming for so long, blows for so long, and pushes so hard. */
export const GUST = { warns: 1.1, blows: 1.05, pushes: 7.5 } as const;
/** Slipped, Fox hangs from it by the paws and is up again after so long, and is a little steadier after each. */
export const SLIP = { takes: 1.7, steadier: 0.88 } as const;
/** Down only this long before the gust is by a whisker. */
export const WHISKER = { within: 0.4, gives: 1, pace: 0.3, lasts: 0.5 } as const;
/** From one stretch to the next the picture goes over in so long. */
export const CROSSES = 0.7;
/** On a beam it begins so far out from the wall, for the picture to have room behind. */
export const BEGINS = metres(1.5);
export const LINGERS = 1.1;
export const CAMERA = { behind: metres(2.5), up: metres(1.75), pitch: -0.36, aside: metres(0.9) } as const;
/** A beam is so wide and thick, and a ledge so deep. */
export const BEAM = { wide: metres(0.26), thick: metres(0.3) } as const;
export const LEDGE = { deep: metres(0.5), thick: metres(0.16), off: metres(0.36), clear: metres(0.14) } as const;

export interface BalanceRound {
  /** Seconds between two gusts, from the end of one to the warning of the next. */
  readonly calm: readonly [number, number];
  /** How fast a lean grows of itself, and how hard Fox's own steps rock it. */
  readonly grows: number;
  readonly rocks: number;
}
export const BALANCE: Readonly<Record<Round, BalanceRound>> = {
  1: { calm: [3.2, 4.2], grows: 2, rocks: 1 },
  2: { calm: [2.6, 3.6], grows: 2.7, rocks: 1.5 },
  3: { calm: [2.1, 3.1], grows: 3.4, rocks: 2 },
  4: { calm: [1.7, 2.7], grows: 4.1, rocks: 2.5 },
  5: { calm: [1.4, 2.3], grows: 4.8, rocks: 3 },
};
