// The sums that the minigames' own cameras share (#267): over the shoulder of one who aims, and how far back the room lets
// a camera go. Plain data, in the drawing's coordinates. The walk's camera is `src/player/followCamera.ts`, apart.
import type { Cast } from '../play/bolts';
import { lookWay, type Vec } from '../play/vec';

/** Where a camera over the right shoulder stands: so far back along the way the eye looks, so far to the right, so high over the eye. */
export interface Shoulder { readonly behind: number; readonly right: number; readonly above: number }

/** The camera over the shoulder of one whose eye is at `eye`, looking some way: the bow's, the bank shot's and the long shot's. */
export function overShoulder(eye: Vec, yaw: number, pitch: number, { behind, right, above }: Shoulder): Vec {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const ahead = lookWay(yaw, pitch);
  return { x: eye.x - ahead.x * behind + cos * right, y: eye.y - ahead.y * behind + above, z: eye.z - ahead.z * behind - sin * right };
}

/** How far a camera can go from a place along a way of length 1, up to `far`, keeping `spare` off any stone: 0 where there is no room at all. */
export function roomBehind(cast: Cast, from: Vec, way: Vec, far: number, spare: number): number {
  return Math.max(0, Math.min(far, (cast(from, way, far + spare)?.distance ?? Infinity) - spare));
}
