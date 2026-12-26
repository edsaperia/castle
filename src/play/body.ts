// The player's body moved in any direction, up and down too, as a rope or a climb moves it: it is stopped by what it
// meets, as walking is, and by ceilings and floors.
import type { Level } from '../player/level';
import { BODY_HEIGHT, BODY_RADIUS, STEP_HEIGHT } from '../player/measures';
import { pushOut } from '../player/movement';
import type { Vec } from './vec';

const HAIR = 1e-3;

export interface Moved {
  /** Where the feet are now. */
  at: Vec;
  /** Whether the head was stopped by something overhead, or the feet by a floor. */
  isHeadStopped: boolean;
  isOnFloor: boolean;
  /** Whether the body could not move level at all, being wedged. */
  isWedged: boolean;
}

/** Whether the body would fit with its feet at a place: nothing touches it from a step up to the top of its head. */
export const fits = (level: Level, { x, y, z }: Vec): boolean =>
  !level.nearest(x, z, y + STEP_HEIGHT * 0.5, y + BODY_HEIGHT, BODY_RADIUS);

/** Moves the feet from `from` by a change, up or down first, then level, sliding along what is in the way. */
export function moveBody(level: Level, from: Vec, change: Vec): Moved {
  let { x, y, z } = from;
  let [isHeadStopped, isOnFloor] = [false, false];
  if (change.y > 0) {
    const hit = level.cast?.(x, y + BODY_HEIGHT, z, 0, 1, 0, change.y + HAIR);
    const rise = hit ? Math.max(0, hit.distance - HAIR) : change.y;
    isHeadStopped = rise < change.y;
    y += rise;
  } else if (change.y < 0) {
    const floor = level.surfaceBelow(x, z, y + HAIR, y + change.y);
    isOnFloor = floor !== undefined;
    y = floor ?? y + change.y;
  }
  const free = pushOut(level, x + change.x, y, z + change.z);
  if (free) ({ x, z } = free);
  return { at: { x, y, z }, isHeadStopped, isOnFloor, isWedged: !free };
}
