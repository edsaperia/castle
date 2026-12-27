// How a place in the hall falls on the picture, and a finger on the picture on the hall; and the eye high over it that has
// all of it in the picture. Plain data. On the picture, x is to the right and y up from its middle, in halves of its height.
import { FIELD_OF_VIEW } from '../../player/measures';
import type { View } from '../../player/walk';
import type { Hall, Place } from './hall';
import { metres } from '../../scale';

const tanOf = ({ zoom = 1 }: View) => Math.tan((FIELD_OF_VIEW * Math.PI) / 360) / zoom;

export function onPicture(view: View, { x, y, z }: Place & { readonly y: number }): { x: number; y: number; ahead: number } {
  const [dx, dy, dz] = [x - view.x, y - view.y, z - view.z];
  const level = -dx * Math.sin(view.yaw) - dz * Math.cos(view.yaw);
  const ahead = Math.max(1e-3, level * Math.cos(view.pitch) + dy * Math.sin(view.pitch));
  const tan = tanOf(view);
  return { x: (dx * Math.cos(view.yaw) - dz * Math.sin(view.yaw)) / ahead / tan, y: (dy * Math.cos(view.pitch) - level * Math.sin(view.pitch)) / ahead / tan, ahead };
}

/** Where a finger on the picture is, at a height in the hall. */
export function underFinger(view: View, finger: { readonly x: number; readonly y: number }, height: number): Place {
  const tan = tanOf(view);
  const [right, up] = [finger.x * tan, finger.y * tan];
  const [cy, sy, cp, sp] = [Math.cos(view.yaw), Math.sin(view.yaw), Math.cos(view.pitch), Math.sin(view.pitch)];
  const level = cp - up * sp;
  const [dx, dy, dz] = [right * cy - level * sy, sp + up * cp, -right * sy - level * cy];
  const far = (height - view.y) / Math.min(-1e-3, dy);
  return { x: view.x + dx * far, z: view.z + dz * far };
}

/** It sees so many times narrower than the page's own view, from further off, and looks so far down. */
const NARROW = 3;
const DOWN = -1.02;
/** The hall is within this of the picture: under the words, and off its edges. */
const FRAME = { side: 1.68, top: 0.66, foot: -0.86 };
/** What is seen from in there is worked out from so high over its floor. */
const INSIDE = metres(1.5);

/** The eye over a hall, as near as can be with all of its free air in the picture; its longer side goes across. */
export function overHall({ air: { places }, y, floor }: Pick<Hall, 'air' | 'y' | 'floor'>): View {
  let best: { view: View; far: number } | undefined;
  for (let k = 0; k < 16; k++) {
    const yaw = (k * Math.PI) / 8;
    const [us, vs] = [places.map(({ x, z }) => x * Math.cos(yaw) - z * Math.sin(yaw)), places.map(({ x, z }) => -x * Math.sin(yaw) - z * Math.cos(yaw))];
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    const edge = places.filter((_, i) => us[i] < u0 + 0.5 || us[i] > u1 - 0.5 || vs[i] < v0 + 0.5 || vs[i] > v1 - 0.5);
    for (const shift of [-0.8, -0.5, -0.2, 0, 0.2, 0.5]) {
      const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2 + shift];
      const aim = { x: u * Math.cos(yaw) - v * Math.sin(yaw), z: -u * Math.sin(yaw) - v * Math.cos(yaw) };
      const from = (far: number): View => ({ x: aim.x + Math.sin(yaw) * Math.cos(DOWN) * far, y: y - Math.sin(DOWN) * far, z: aim.z + Math.cos(yaw) * Math.cos(DOWN) * far, yaw, pitch: DOWN, zoom: NARROW });
      const isIn = (far: number) => edge.every((one) => { const at = onPicture(from(far), { ...one, y }); return Math.abs(at.x) < FRAME.side && at.y < FRAME.top && at.y > FRAME.foot; });
      let [near, far] = [1, 150];
      if (!isIn(far)) continue;
      while (far - near > 0.05) [near, far] = isIn((near + far) / 2) ? [near, (near + far) / 2] : [(near + far) / 2, far];
      if (!best || far < best.far - 0.05) best = { far, view: { ...from(far), sightFrom: { x: aim.x, y: floor + INSIDE, z: aim.z } } };
    }
  }
  return best!.view;
}
