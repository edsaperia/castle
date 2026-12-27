// The camera behind the fox, for the third-person view: plain numbers over the level, as the movement is.
//
// It turns about a point at the fox's shoulders and wants to stand behind it, a little above and over the right
// shoulder. The straight line out to there is tried with the same collision the player walks with, a little at a time;
// where it meets anything the camera stops short, so that it never sees through a wall. Where there is no room at all,
// as on a spiral stair or in a narrow passage, it is at the fox's eye instead, which is the first-person view.
import { metres } from '../scale';
import type { Level } from './level';
import { EYE_HEIGHT, STEEPEST_LOOK } from './measures';
import type { View } from './walk';

export const FOLLOW = {
  /** The point turned about, over the feet: about the shoulders. */
  pivot: metres(1.55),
  /** How far behind it the camera wants to be, along the way the player looks. */
  behind: metres(2.8),
  /** And to the right, so that the fox stands off the middle of the picture, and above. */
  right: metres(0.4),
  above: metres(0.45),
  /** It looks a little further down than the player does, so that the fox's feet are in the picture. */
  tilt: 0.12,
  /** How near the camera may come to anything. Far more than the corners of its nearest picture plane. */
  clearance: metres(0.2),
  /** With less room than this on the line it is at the eye; it comes back out only with `roomy`. */
  tight: metres(0.7),
  roomy: metres(1),
  /** Aiming down the crossbow's sights: close over the right shoulder, looking exactly where the player does. */
  aim: { behind: metres(1.2), right: metres(0.5), above: metres(0.2) },
  /** How quickly it closes in to aim and goes back: the share still to go after a second. */
  aiming: Math.exp(-6),
  /** How quickly it eases back out once there is room again: the share still to go after a second. */
  easeOut: Math.exp(-3),
} as const;

/** Where to draw from, with how far from the pivot that is, and whether it is the fox's own eye. */
export interface FollowView extends View {
  readonly distance: number;
  readonly isFirstPerson: boolean;
}

export interface FollowCamera {
  /** Where to draw from, for an eye where `walk.view()` has it, `seconds` after the last picture, aiming or not. */
  follow(eye: View, seconds: number, isAiming?: boolean): FollowView;
}

/** Steps along the line, as a share of the clearance; the edge is then found more closely by halves. */
const STEP = 0.5;
const HALVINGS = 7;

/** Whether a camera at a place would come within the clearance of anything. */
const isBlocked = (level: Level, x: number, y: number, z: number) =>
  level.nearest(x, z, y - FOLLOW.clearance, y + FOLLOW.clearance, FOLLOW.clearance) !== undefined;

/**
 * How far along the line from `from` by `way` the camera can go, as a share of it, before it would come within the
 * clearance of anything. The start is taken to be free: it is inside the player's own body.
 */
export function freeShare(level: Level, from: readonly [number, number, number], way: readonly [number, number, number]): number {
  const length = Math.hypot(...way);
  if (length === 0) return 1;
  const at = (share: number) => isBlocked(level, from[0] + way[0] * share, from[1] + way[1] * share, from[2] + way[2] * share);
  const steps = Math.ceil(length / (FOLLOW.clearance * STEP));
  for (let i = 1; i <= steps; i++) {
    if (!at(i / steps)) continue;
    let [free, blocked] = [(i - 1) / steps, i / steps];
    for (let k = 0; k < HALVINGS; k++) {
      const middle = (free + blocked) / 2;
      if (at(middle)) blocked = middle;
      else free = middle;
    }
    return free;
  }
  return 1;
}

export function createFollowCamera(level: Level): FollowCamera {
  /** How far out the camera is, as a share of the whole line, and whether it is at the eye. */
  let shown: number | undefined;
  let isFirstPerson = false;
  /** How far in to the aim it has come, 0 to 1. */
  let aim = 0;

  return {
    follow(eye, seconds, isAiming = false) {
      aim = (isAiming ? 1 : 0) - ((isAiming ? 1 : 0) - aim) * FOLLOW.aiming ** seconds;
      const between = (out: number, closer: number) => out + (closer - out) * aim;
      const [behind, right, above] = [between(FOLLOW.behind, FOLLOW.aim.behind), between(FOLLOW.right, FOLLOW.aim.right), between(FOLLOW.above, FOLLOW.aim.above)];
      const { yaw, pitch } = eye;
      const pivot = [eye.x, eye.y - EYE_HEIGHT + FOLLOW.pivot, eye.z] as const;
      // Back along the way the player looks, then to the right of it and up.
      const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
      const back = [sin * Math.cos(pitch), -Math.sin(pitch), cos * Math.cos(pitch)];
      const way = [
        back[0] * behind + cos * right,
        back[1] * behind + above,
        back[2] * behind - sin * right,
      ] as const;
      const length = Math.hypot(...way);
      const free = freeShare(level, pivot, way);
      // In at once, so that nothing ever comes between; out gently, so that it does not jump about by doorways.
      shown = shown === undefined || free < shown ? free : free - (free - shown) * FOLLOW.easeOut ** seconds;
      const room = free * length;
      isFirstPerson = room < (isFirstPerson ? FOLLOW.roomy : FOLLOW.tight);
      if (isFirstPerson) return { ...eye, distance: 0, isFirstPerson };
      return {
        x: pivot[0] + way[0] * shown,
        y: pivot[1] + way[1] * shown,
        z: pivot[2] + way[2] * shown,
        yaw, pitch: Math.max(-STEEPEST_LOOK, pitch - FOLLOW.tilt * (1 - aim)), distance: shown * length, isFirstPerson,
      };
    },
  };
}
