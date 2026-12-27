// Every number of the glide, in one place for tuning. Lengths are in grid units (`metres` makes them), times in seconds,
// angles in radians. Ed has ruled none of them.
import { metres } from '../../scale';
import type { Round } from '../frame';

/** The way it is meant to fly, looked for backwards from the window. */
export const COURSE = {
  /** It is looked for a step at a time, each so long. */
  step: metres(3),
  /**
   * What room it wants: free air all round it, which is half the bat's wings and a margin; the radius of its tightest turn;
   * and how far over a roof or a court it keeps. Where there is no such way, the second will do, which may
   * also plunge: so many of the slopes are its to choose from.
   */
  rooms: [
    { air: metres(1.9), turns: metres(14), overGround: metres(3), slopes: 7 },
    { air: metres(1.55), turns: metres(10), overGround: metres(1.8), slopes: 9 },
  ],
  /** Close by stone is where flying is best, up to so far from it, and no more air than this is looked for. */
  close: metres(6.4),
  /** Over the land outside. */
  overLand: metres(9),
  /** How steeply it goes down, as height for each length, the ways it may choose from. Up is the end of a swoop. */
  slopes: [-0.42, -0.24, -0.08, 0.08, 0.22, 0.36, 0.5, 0.72, 1] as readonly number[],
  /** Straight out from the window, for so many steps. */
  straight: 2,
  /** So many ways are followed at once. */
  followed: 40,
} as const;

export interface RoundMeasures {
  /** The length of the way, its hoops' radius, and how far apart they are. */
  readonly length: number;
  readonly hoop: number;
  readonly apart: number;
  /** The share of them that move, how far to each side, and how long there and back takes. */
  readonly moving: number;
  readonly moves: number;
  readonly takes: number;
  /** How hard gusts push, in units a second each second. */
  readonly wind: number;
  /** Whether a lantern on the castle looks for it: how long its light takes to go round. */
  readonly lantern?: number;
  /** How much of each bend is flown without being asked: the rest is the player's. */
  readonly bends: number;
  /** How far to the side of the way a hoop may be. */
  readonly aside: number;
  /** How fast it goes with nothing gained or lost. */
  readonly cruise: number;
  /** The plan reckons on so many times that. */
  readonly planned: number;
  readonly flaps: number;
}

export const MEASURES: Readonly<Record<Round, RoundMeasures>> = {
  1: { length: metres(215), hoop: metres(2.6), apart: metres(19), moving: 0, moves: 0, takes: 5, wind: 0, bends: 0.15, aside: metres(2.5), cruise: metres(8.5), planned: 1.12, flaps: 5 },
  2: { length: metres(240), hoop: metres(2.3), apart: metres(20), moving: 0, moves: 0, takes: 5, wind: metres(1.2), bends: 0.1, aside: metres(2.5), cruise: metres(9.2), planned: 1.12, flaps: 5 },
  3: { length: metres(265), hoop: metres(2.0), apart: metres(21), moving: 0.3, moves: metres(1.4), takes: 4.6, wind: metres(1.8), bends: 0.08, aside: metres(2.5), cruise: metres(9.9), planned: 1.1, flaps: 4 },
  4: { length: metres(290), hoop: metres(1.75), apart: metres(23), moving: 0.4, moves: metres(1.7), takes: 4.2, wind: metres(2.4), lantern: 9, bends: 0.05, aside: metres(2.6), cruise: metres(10.6), planned: 1.05, flaps: 4 },
  5: { length: metres(320), hoop: metres(1.5), apart: metres(25), moving: 0.5, moves: metres(2), takes: 3.8, wind: metres(3), lantern: 7, bends: 0, aside: metres(2.8), cruise: metres(11.3), planned: 1, flaps: 3 },
};

export const FLYING = {
  /** How far the stick turns it off the way, at most, and how quickly it answers: shares a second. */
  turns: 0.85,
  dips: 0.7,
  answers: 4.2,
  /** A small push of the stick does less than its share, for a close touch: its power. */
  gentle: 1.35,
  /** Left alone, it comes back to the way's own direction so quickly; up and down as quickly as it answers. */
  levels: 3.6,
  /** Where it will cross the next ring is reckoned as if it went on so for this far. */
  reckons: metres(8),
  /** Going down gives speed and going up spends it: a share of real gravity. `usual` is the slope that is held without either. */
  falls: metres(9.81) * 0.5,
  usual: 0.19,
  /** How quickly the air takes back what is over its usual speed, a share a second. */
  drag: 0.24,
  /** Its slowest and fastest, in shares of the usual. */
  slowest: 0.62,
  fastest: 1.85,
  /** Slower than usual, it sinks: units a second at the slowest. */
  sinks: metres(2.2),
  /** What a hoop gives, through its middle and just inside it, and what a missed one takes: shares of the usual speed. */
  middle: 0.2,
  inside: 0.16,
  missed: 0.3,
  /** Each middle in a row gives so much more, up to so many. */
  inARow: 0.02,
  most: 6,
  /** The share of a hoop's radius that is its middle, and how much of the wings may brush its edge. */
  heart: 0.5,
  edge: metres(0.25),
  /** So many middles in a row give a wingbeat back. */
  givesBack: 3,
} as const;

/** A wingbeat: how long it takes, how much speed it gives, and how fast it lifts. */
export const FLAP = { takes: 0.55, speed: 0.2, lifts: metres(4.6) } as const;
/** It keeps so far from stone, and leaves the way by no more than this however much air there is. */
export const KEEPS_OFF = metres(0.75);
export const FURTHEST_OFF = metres(6);
/** Against stone, flown at by so much of its speed, or in the lantern's light: what that takes, and how long before it can happen again. */
export const BRUSH = { towards: 0.22, takes: 0.3, again: 2 } as const;
export const LIGHT = { wide: metres(1.9), again: 3, reach: metres(3.4) } as const;
/** In at the window, and on to its feet. */
export const COMES_IN = 0.95;
/** Nothing is asked of the player in the last of it: the window takes it in. */
export const GIVEN = metres(9);
