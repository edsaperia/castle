// Every number of the shot, in one place for tuning. Lengths are in grid units (`metres` makes them), times in seconds,
// angles in radians. Ed has ruled none of them.
import { metres } from '../../scale';
import type { Round } from '../frame';

const degrees = (angle: number) => (angle * Math.PI) / 180;

/** The bow is held at this height over the feet. */
export const SHOULDER = metres(1.5);
/** Winding the bow again. */
export const WIND = 1.5;
/** The stick turns the bow this fast at a full push. */
export const TURN_RATE = degrees(38);
/** Pushed all the way for a moment, it comes to turn so much faster, for looking about. */
export const HASTE = { more: 0.4, after: 0.25, over: 0.5 } as const;
/** Pointed this near to a mark, it turns no faster than this share of that, so that a thumb can settle on it. */
export const SETTLES = { within: degrees(5), share: 0.5 } as const;
/** A swipe or the mouse turns it by this share of what it turns the view when walking. */
export const SWIPE_SHARE = 0.4;
/** It turns no further than this from the way it first faces, to the sides and up or down. */
export const WIDEST = { side: degrees(62), up: degrees(48), down: degrees(35) } as const;
/** Holding the breath steadies the bow over this long, down to this share of its sway. */
export const STEADIES_IN = 0.32;
export const STILLEST = 0.1;
/** Out of breath, it sways by this much more. */
export const GASPING = 1.7;
/** The breath comes back in this long. */
export const BREATHES_IN = 1.3;
/**
 * Holding the button brings the eye from the shoulder to the sight over the bow in this long, as the long shot's to its
 * glass; let go before it is so far there, it was a tap or a swipe to look round, and nothing is loosed. At the sight the
 * stick and a swipe turn the bow by this share of what they do at the shoulder, and the eye is so far ahead of it.
 */
export const SIGHT = { takes: 0.4, ready: 0.7, fine: 0.5, ahead: metres(0.35) } as const;
/** Let go this soon after the ring was gold, and the bolt goes where it was gold: a hand is no quicker than that. */
export const GRACE = 0.25;
/** The camera: behind the shoulder, to its right and over it. */
export const CAMERA = { behind: metres(1.35), right: metres(0.85), above: metres(0.45) } as const;
/** How big things are to shoot at, from their middle. */
export const SIZES = { lantern: metres(0.22), bell: metres(0.26), rope: metres(0.11) } as const;
/** How long the rope of a sack is, all of which can be cut. */
export const ROPE = metres(1.3);
/** A sack whose rope is cut has fallen so far, times the seconds squared. */
export const SACK_FALLS = 4.9;
/** What hangs swings to and fro in this long. */
export const SWINGS_IN = 2.5;
/** A hit nearer the middle than this share of the size is dead centre. */
export const CENTRE = 0.3;
/** After the last hit, or the last bolt, it is over in this long. */
export const LINGERS = 1.9;

export type TargetKind = 'lantern' | 'bell' | 'rope';

export interface ShotRound {
  /** What there is to hit. */
  targets: readonly TargetKind[];
  /** How far off they are, at the least and the most. */
  far: readonly [number, number];
  /** How far they swing to each side; the bell never does. */
  swing: number;
  /** How far the bow sways. */
  sway: number;
  /** How long the breath can be held. */
  breath: number;
  /** Bolts beyond one for each. */
  spare: number;
  /** Whether the ring lights up when a bolt loosed now would hit. */
  shows: boolean;
}

export const SHOT: Readonly<Record<Round, ShotRound>> = {
  1: { targets: ['lantern', 'lantern'], far: [metres(6), metres(8)], swing: metres(0.1), sway: degrees(1), breath: 3, spare: 3, shows: true },
  2: { targets: ['lantern', 'bell'], far: [metres(6.5), metres(10)], swing: metres(0.15), sway: degrees(1.3), breath: 2.7, spare: 3, shows: true },
  3: { targets: ['lantern', 'lantern', 'bell'], far: [metres(7.5), metres(12)], swing: metres(0.26), sway: degrees(1.6), breath: 2.4, spare: 4, shows: true },
  4: { targets: ['lantern', 'rope', 'bell'], far: [metres(8.5), metres(14)], swing: metres(0.34), sway: degrees(1.9), breath: 2.1, spare: 4, shows: false },
  5: { targets: ['lantern', 'rope', 'bell'], far: [metres(10), metres(17)], swing: metres(0.45), sway: degrees(2.3), breath: 1.8, spare: 3, shows: false },
};
