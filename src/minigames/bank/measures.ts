// Every number of the bank shot, in one place for tuning. Lengths are in grid units (`metres` makes them), times in
// seconds, angles in radians. Ed has ruled none of them.
import { metres } from '../../scale';
import type { Round } from '../frame';

const degrees = (angle: number) => (angle * Math.PI) / 180;

/** The bow is held at this height over the feet. */
export const SHOULDER = metres(1.5);
/** The camera: behind the shoulder, to its right and over it. */
export const CAMERA = { behind: metres(1.35), right: metres(0.7), above: metres(0.45) } as const;
/** The stick turns the bow this fast at a full push; this share of that with the button held, and while the line is on a shield. */
export const TURN_RATE = degrees(48);
export const FINE = { held: 0.3, onShield: 0.55 } as const;
/** A swipe or the mouse turns it by this share of what it turns the view when walking, and by this share of that with the button held. */
export const SWIPE = { share: 0.4, held: 0.4 } as const;
/** It turns no further than this from the way it first faces, to the sides and up or down. */
export const WIDEST = { side: degrees(85), up: degrees(45), down: degrees(35) } as const;

/** With the button held the picture closes in by this share of the way to the shield, this fast. */
export const CLOSES = { by: 0.2, rate: 6 } as const;
/** After a ride the stick is heeded again once it has been let go to this, or this many seconds later. */
export const HEEDS = { push: 0.25, after: 0.6 } as const;

/** How far out from its wall the middle of a shield is. */
export const SHIELD_OUT = metres(0.32);
export const BELL = metres(0.2);
/** A bolt goes no further than this between two bounces, and bounces no more often. */
export const FURTHEST = metres(40);
export const MOST_BOUNCES = 5;

/** How fast a bolt flies, slow enough to ride with. */
export const FLIES = metres(15);
/** Passing something it has not hit by less than this, from its edge, is by a whisker: time slows to this share for so long, and so much comes off the clock. */
export const WHISKER = { within: metres(0.13), pace: 0.13, lasts: 0.55, gives: 1 } as const;
/** A bolt for the middle of a rope clears the bell beside its way by this: only one nearer the bell's side of the rope goes by a whisker. */
export const BELL_OFF = metres(0.17);
/** How far behind the bolt the camera rides, how far off it stays from where the bolt ends, how far out from a shield it stands once the bolt has bounced, and how far over the way. */
export const RIDES = { behind: metres(1.3), stops: metres(2.8), out: metres(0.3), over: metres(0.22), turns: 0.24 } as const;
/** Off a shield it hangs for a blink, at this share of its pace, while the picture turns after it. */
export const CLANG = { pace: 0.12, lasts: 0.26 } as const;
/** After the bolt has ended, it is looked at for this long: when it cut a rope, and when it did not. */
export const LOOKS = { cut: 1.15, missed: 0.75 } as const;
/** At the start each rope is shown for this long. */
export const SHOWN = 1.25;
/** What a sack has fallen, times the seconds squared. */
export const SACK_FALLS = 4.9;
/** After each miss the line after the bounce is so much longer, and the rope so much easier to cut. */
export const HELPS = { line: metres(0.9), rope: 1.12, from: 2, most: 2 } as const;

export interface BankRound {
  /** For each rope, how many shields it takes to get to it. */
  readonly bounces: readonly number[];
  /** How many of those ropes have a shield that turns, the last ones. */
  readonly turning: number;
  /** How far it turns to each side, and how long it takes to go to and fro. */
  readonly turns: { readonly by: number; readonly every: number };
  /** How far off the first shield is, and how far on from there. */
  readonly first: readonly [number, number];
  readonly then: readonly [number, number];
  readonly shield: number;
  /** How near to a rope's middle a bolt must come to cut it. */
  readonly rope: number;
  /** Bells hung beside the way. */
  readonly bells: number;
  /** How much of the way after the last bounce the dotted line shows. */
  readonly line: number;
}

export const BANK: Readonly<Record<Round, BankRound>> = {
  1: { bounces: [1, 1], turning: 0, turns: { by: 0, every: 1 }, first: [metres(3.5), metres(7)], then: [metres(2.5), metres(6)], shield: metres(0.46), rope: metres(0.24), bells: 0, line: metres(9) },
  2: { bounces: [1, 1], turning: 0, turns: { by: 0, every: 1 }, first: [metres(3.5), metres(7.5)], then: [metres(3), metres(7)], shield: metres(0.44), rope: metres(0.2), bells: 1, line: metres(3.6) },
  3: { bounces: [1, 1, 1], turning: 1, turns: { by: degrees(6), every: 5 }, first: [metres(3.5), metres(8)], then: [metres(3), metres(8)], shield: metres(0.42), rope: metres(0.18), bells: 1, line: metres(2.6) },
  4: { bounces: [1, 1, 2], turning: 1, turns: { by: degrees(7), every: 4.6 }, first: [metres(3.5), metres(8)], then: [metres(3), metres(8)], shield: metres(0.4), rope: metres(0.16), bells: 2, line: metres(2) },
  5: { bounces: [1, 2, 2], turning: 2, turns: { by: degrees(8), every: 4.2 }, first: [metres(3.5), metres(8.5)], then: [metres(3), metres(9)], shield: metres(0.38), rope: metres(0.14), bells: 2, line: metres(1.5) },
};
