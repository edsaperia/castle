// Touches as plain arithmetic: the move stick, from where a thumb is against where it came down, and a swipe to look.
import type { Wish } from './movement';

/** How far a thumb moves for a full push, in CSS pixels: about 9 mm on a phone. */
export const STICK_REACH = 56;
/** The share of the reach a resting thumb can wander without doing anything. */
export const DEAD_ZONE = 0.15;
/** A push this near the rim is a full push, which is the faster pace. */
export const FULL_PUSH = 0.95;
/**
 * How far a swipe turns the head, in radians for each CSS pixel: half way round for half the width of a common phone held
 * sideways, 844 pixels. A CSS pixel is much the same length on every phone, so a swipe of 1 cm turns as far on all of them.
 */
export const SWIPE_TURN = Math.PI / 422;

/** A stick's push: each part from -1 to 1, together no longer than 1. Up is away from the player, as on a gamepad. */
export interface Push {
  readonly right: number;
  readonly up: number;
}

/** From how far the thumb is right of and below where it came down. It starts gently from the dead zone's edge. */
export function stickPush(right: number, down: number, reach = STICK_REACH): Push {
  const size = Math.hypot(right, down);
  const share = Math.min(1, size / reach);
  if (share <= DEAD_ZONE) return { right: 0, up: 0 };
  const strength = (share - DEAD_ZONE) / (1 - DEAD_ZONE);
  return { right: (right / size) * strength, up: (0 - down / size) * strength };
}

export const wishFromStick = ({ right, up }: Push): Wish =>
  ({ right, forward: up, fast: Math.hypot(right, up) >= FULL_PUSH });

/** How far a finger's move turns the head, in radians to the left and up. The view goes the way the finger does, as with a mouse. */
export const lookFromSwipe = (right: number, down: number): { left: number; up: number } => ({ left: -right * SWIPE_TURN, up: -down * SWIPE_TURN });
