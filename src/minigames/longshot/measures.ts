// Every number of the long shot, in one place for tuning. Lengths are in grid units (`metres` makes them), times in seconds,
// angles in radians. Ed has ruled none of them.
import { metres } from '../../scale';
import type { Round } from '../frame';

const degrees = (angle: number) => (angle * Math.PI) / 180;

/** The bow is at this height over the feet. */
export const SHOULDER = metres(1.5);
/** Before the eye is at the spyglass: behind the shoulder, to its right and over it. */
export const CAMERA = { behind: metres(1.7), right: metres(0.75), above: metres(0.6) } as const;
/** Through the spyglass the picture is this share of the way on to the post; the eye goes to it in so long. */
export const SPYGLASS = { share: 0.72, takes: 0.5 } as const;
/** The stick turns the bow this fast at a full push, and with the eye at the glass by this share of that. */
export const TURNS = { rate: degrees(34), fine: 0.11 } as const;
export const SWIPE = { share: 0.35, fine: 0.12 } as const;
export const WIDEST = { side: degrees(35), up: degrees(22), down: degrees(40) } as const;
/** The breath held steadies it in so long, to this share of its sway; it is back in so long, and gone it sways so much more. */
export const BREATH = { steadies: 0.7, stillest: 0.12, back: 1.6, gasping: 1.6 } as const;
/** How fast an umbrella flies. Its fall is allowed for as it is laid: what is in the glass's middle is what it comes to, but for the wind. */
export const FLIES = metres(42);
/** The picture rides with it at this share of its pace. */
export const RIDES = { pace: 0.5, behind: metres(3.2), over: metres(0.7), stops: metres(5) } as const;
/** How far a full wind takes it aside in the first second, as a pull. */
export const WIND_PULLS = metres(3.4);
/** What there is to hit: a board on a post, with a lantern over it; so near its edge is by a whisker. */
export const POST = { high: metres(2.6), whisker: metres(0.12) } as const;
export const WHISKER = { gives: 1, pace: 0.15, lasts: 0.6 } as const;
/** How far off the post is, and how far down at the least. */
export const FAR = { least: metres(42), most: metres(78), drop: metres(6) } as const;
export const LOOKS = 2.2;
/** How far off its mark the bow points at first, aside and up. */
export const AT_FIRST = { yaw: 0.06, pitch: 0.03 } as const;

export interface LongRound {
  /** From its middle to its edge. */
  readonly board: number;
  /** How hard it blows at the most, 0 to 1, and in how long it comes and goes. */
  readonly wind: number;
  readonly every: number;
  readonly sway: number;
  /** How long the breath can be held. */
  readonly breath: number;
  /** How much of its way the dots show. The eye at the glass is 0.72 of the way there, and sees only what is beyond. */
  readonly dots: number;
}
export const LONG: Readonly<Record<Round, LongRound>> = {
  1: { board: metres(0.75), wind: 0.5, every: 7, sway: degrees(0.7), breath: 5, dots: 1 },
  2: { board: metres(0.68), wind: 0.65, every: 6.4, sway: degrees(0.8), breath: 4.5, dots: 0.93 },
  3: { board: metres(0.62), wind: 0.8, every: 5.8, sway: degrees(0.9), breath: 4, dots: 0.84 },
  4: { board: metres(0.56), wind: 0.9, every: 5.2, sway: degrees(1), breath: 3.6, dots: 0.76 },
  5: { board: metres(0.5), wind: 1, every: 4.7, sway: degrees(1.1), breath: 3.2, dots: 0.3 },
};
