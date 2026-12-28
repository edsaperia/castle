// Every number of balancing, in one place for tuning. Lengths are in grid units (`metres` makes them), times in seconds. A
// lean is from -1, falling to the left, to 1, falling to the right. Ed has ruled none of them.
import { metres } from '../../scale';
import type { Round } from '../frame';

/** Going, with the button held: at this pace, and with the stick pushed up, at that. */
export const PACE = { goes: metres(0.95), hurries: metres(1.55) } as const;
/** How much faster a lean grows in a hurry; how hard the stick pushes against it; and how it is damped. */
export const LEANS = { hurried: 1.5, pushes: 5.2, damps: 1.6 } as const;
/** Down on all fours, nothing moves Fox but a small share of a gust; and the lean goes only slowly, so that one is up again with most of what one went down with. */
export const GRIPS = { rights: 1.6, share: 0.03 } as const;
/** A gust is seen coming for so long, and blows for so long. */
export const GUST = { warns: 1.1, blows: 0.8 } as const;
/** Slipped, Fox hangs from it by the paws for so long at least, and climbs up again once the button is let go and pressed anew, or by itself after `most`; so far back from where it was, and a little steadier after each. */
export const SLIP = { takes: 1.2, most: 7, climbs: 0.35, back: metres(0.8), steadier: 0.92, down: metres(1.08), off: metres(0.14) } as const;
/** Down only this long before the gust is by a whisker. */
export const WHISKER = { within: 0.4, gives: 1, pace: 0.3, lasts: 0.5 } as const;
/** Against the wall along a ledge, at such a lean, one comes off it again with such a push, and has to catch that; and with so much more for each time that it was touched within the last few seconds, for leaning on it is no way along. */
export const WALL = { at: 0.45, off: 1.7, more: 0.75, forgets: 2.5 } as const;
/** The first gust is seen coming after so long, and at round 1, where one learns to go, so much later; and on a short way, one that takes less than `long` to go, the calms are shorter, down to such a share. */
export const SOON = { first: [1, 1.9], learns: 1.4, long: 14, least: 0.5 } as const;
/** From one stretch to the next: Fox is down for so long, and what the stick was pushed for before is not heeded; and there is no gust for so long. */
export const CROSSES = 1.1;
export const CALM_FIRST = 3;
/** On a beam it begins so far out from the wall, for the picture to have room behind. */
export const BEGINS = metres(1.5);
export const LINGERS = 1.1;
export const CAMERA = { behind: metres(2.5), up: metres(1.75), pitch: -0.36, aside: metres(0.9), overBeam: metres(0.7) } as const;
/** A beam is so wide and thick, and a ledge so deep. */
export const BEAM = { wide: metres(0.26), thick: metres(0.3) } as const;
/** A rope swings from side to side, once in so long, and comes to rest at such a rate; a gust and Fox's steps set it going, and it takes the feet from under whoever is up. It gives by so much in its middle, and goes so far aside. */
export const ROPE = { beats: 1.9, rests: 0.75, blown: 9, stepped: 1.1, tips: 3.2, gives: metres(0.22), aside: metres(0.2), swings: 0.35 } as const;
/** On a rope Fox begins past its hook. */
export const ON_ROPE = metres(0.5);
export { LEDGE } from '../../castle/ledges';

export interface BalanceRound {
  /** Seconds between two gusts, from the end of one to the warning of the next. */
  readonly calm: readonly [number, number];
  /** How hard a gust pushes: one who leans into it can stay up, or not quite. */
  readonly gust: number;
  /** How fast a lean grows of itself, and how hard Fox's own steps rock it. */
  readonly grows: number;
  readonly rocks: number;
}
export const BALANCE: Readonly<Record<Round, BalanceRound>> = {
  1: { calm: [4.4, 5.6], gust: 4.2, grows: 2, rocks: 1 },
  2: { calm: [3.9, 5.2], gust: 4.6, grows: 2.7, rocks: 1.5 },
  3: { calm: [3.4, 4.7], gust: 5, grows: 3.4, rocks: 2 },
  4: { calm: [3, 4.2], gust: 5.4, grows: 4.1, rocks: 2.5 },
  5: { calm: [2.6, 3.8], gust: 5.8, grows: 4.8, rocks: 3 },
};
