// The camera of a minigame played on a floor seen from high above: it goes up from behind a shoulder and down again as a
// crane does; and what is under a finger on the picture it gives. Plain numbers.
import { FIELD_OF_VIEW } from '../player/measures';
import type { View } from '../player/walk';

export const ease = (k: number): number => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };

/** Where a view looks at the floor, and how far off that is. */
function lookedAt(view: View, floorY: number): { x: number; z: number; far: number } {
  const ahead = { x: -Math.sin(view.yaw) * Math.cos(view.pitch), y: Math.sin(view.pitch), z: -Math.cos(view.yaw) * Math.cos(view.pitch) };
  const far = Math.max(0.3, (floorY - view.y) / Math.min(-0.05, ahead.y));
  return { x: view.x + ahead.x * far, z: view.z + ahead.z * far, far };
}

/** Between two views: what is looked at goes evenly over the floor, and the distance and how narrowly it sees by the same share in each moment. */
export function craned(from: View, to: View, k: number, floorY: number): View {
  const [a, b] = [lookedAt(from, floorY), lookedAt(to, floorY)];
  const turn = Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw));
  const [yaw, pitch] = [from.yaw + turn * k, from.pitch + (to.pitch - from.pitch) * k];
  const far = a.far * (b.far / a.far) ** k;
  const zoom = (from.zoom ?? 1) * ((to.zoom ?? 1) / (from.zoom ?? 1)) ** k;
  const [x, z] = [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k];
  return { x: x + Math.sin(yaw) * Math.cos(pitch) * far, y: floorY - Math.sin(pitch) * far, z: z + Math.cos(yaw) * Math.cos(pitch) * far, yaw, pitch, zoom, sightFrom: to.sightFrom ?? from.sightFrom };
}

/** Where on the floor a place on the picture is: x to the right and y up from its middle, in halves of its height. */
export function underFinger(view: View, { x, y }: { x: number; y: number }, floorY: number): { x: number; z: number } | undefined {
  const tan = Math.tan((FIELD_OF_VIEW * Math.PI) / 360) / (view.zoom ?? 1);
  const [sin, cos, ps, pc] = [Math.sin(view.yaw), Math.cos(view.yaw), Math.sin(view.pitch), Math.cos(view.pitch)];
  const way = {
    x: -sin * pc + cos * x * tan + sin * ps * y * tan,
    y: ps + pc * y * tan,
    z: -cos * pc - sin * x * tan + cos * ps * y * tan,
  };
  if (way.y > -1e-6) return undefined;
  const far = (floorY - view.y) / way.y;
  return { x: view.x + way.x * far, z: view.z + way.z * far };
}

/** From one view to another: the eye goes evenly, and turns as it goes. With `keeps`, a place that is looked at from both, that one stays in the middle of the picture on the way. */
export function evenly(from: View, to: View, k: number, keeps?: { readonly x: number; readonly y: number; readonly z: number }): View {
  const mix = (a: number, b: number, by = k) => a + (b - a) * by;
  const [x, y, z] = [mix(from.x, to.x), mix(from.y, to.y), mix(from.z, to.z)];
  const straight = mix(from.pitch, to.pitch);
  const pitch = keeps ? mix(Math.atan2(keeps.y - y, Math.hypot(keeps.x - x, keeps.z - z)), straight, k ** 4) : straight;
  return { x, y, z, yaw: from.yaw + Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw)) * k, pitch };
}
