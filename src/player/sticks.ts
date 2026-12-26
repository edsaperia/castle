// The two touch sticks as plain arithmetic: where a thumb is, against where it came down, to what it asks for.
import type { Wish } from './movement';

/** How far a thumb moves for a full push, in CSS pixels: about 9 mm on a phone. */
export const STICK_REACH = 56;
/** The share of the reach a resting thumb can wander without doing anything. */
export const DEAD_ZONE = 0.15;
/** A push this near the rim is a full push, which is the faster pace. */
export const FULL_PUSH = 0.95;
/** How fast a full push of the look stick turns the head, in radians a second. */
export const TURN_SPEED = (150 * Math.PI) / 180;
export const NOD_SPEED = (85 * Math.PI) / 180;

/** A stick's push: each part from -1 to 1, together no longer than 1. Up is away from the player, as on a gamepad. */
export interface Push {
  readonly right: number;
  readonly up: number;
}

/** From how far the thumb is right of and below where it came down. It starts gently from the dead zone's edge. */
export function stickPush(right: number, down: number): Push {
  const size = Math.hypot(right, down);
  const share = Math.min(1, size / STICK_REACH);
  if (share <= DEAD_ZONE) return { right: 0, up: 0 };
  const strength = (share - DEAD_ZONE) / (1 - DEAD_ZONE);
  return { right: (right / size) * strength, up: (0 - down / size) * strength };
}

export const wishFromStick = ({ right, up }: Push): Wish =>
  ({ right, forward: up, fast: Math.hypot(right, up) >= FULL_PUSH });

/** How fast the look stick turns the head, in radians a second. Small pushes turn much less, for looking at one thing. */
export function lookFromStick({ right, up }: Push): { left: number; up: number } {
  const strength = Math.hypot(right, up);
  return { left: -right * strength * TURN_SPEED, up: up * strength * NOD_SPEED };
}
