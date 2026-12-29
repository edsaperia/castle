// The chest that the mouse has ridden in at the gate in (docs/heist/castle.md), left open beside where she begins:
// a stranger who had been told of it found her standing in a cellar, and no chest (#408). Where it goes is worked out here, as
// plain data; the `heist` feature draws it. It is only to be seen, and stands off the way that she goes.
import type { Level } from '../player/level';
import { metres } from '../scale';
import type { Start } from './plan';

export interface ChestAt { readonly x: number; readonly y: number; readonly z: number; readonly turn: number }

/** How far off it is tried, and how far to each side of straight ahead of her, the best first: the camera is behind her, and has what is at her side as well; the clear floor round its middle; how far that is to be from the way she goes; and how high she looks from. */
const CHEST = { far: [1.35, 1.15, 1.6, 1.9, 2.2, 2.6].map((far) => metres(far)), aside: [0.65, 0.85, 1.05, 0.45, 1.25, 1.4, 0.25], room: metres(0.62), high: metres(0.95), offWay: metres(0.66), eye: metres(1.1) } as const;

/** Beside where one who came in a chest begins, ahead of her for the first picture to have it; `way` is where she goes from there. Nothing for anybody else, or where there is no room. */
export function chestBy(level: Level, start: Start | undefined, way: readonly { readonly x: number; readonly z: number }[]): ChestAt | undefined {
  if (start?.by !== 'in a chest') return undefined;
  const { at: { x, y, z }, yaw } = start;
  const all = [{ x, z }, ...way];
  const isOffWay = (px: number, pz: number) => all.slice(1).every((to, i) => {
    const from = all[i];
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    const t = Math.max(0, Math.min(1, ((px - from.x) * dx + (pz - from.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(from.x + dx * t - px, from.z + dz * t - pz) > CHEST.offWay;
  });
  for (const far of CHEST.far) for (const aside of CHEST.aside) for (const side of [1, -1]) {
    const round = yaw + aside * side;
    const [px, pz] = [x - Math.sin(round) * far, z - Math.cos(round) * far];
    const isLevel = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => {
      const ground = level.surfaceBelow(px + a * CHEST.room * 0.7, pz + b * CHEST.room * 0.7, y + metres(0.3), y - metres(0.3));
      return ground !== undefined && Math.abs(ground - y) < metres(0.03);
    });
    // With no pillar between, and its open front towards her.
    const [dx, dy, dz] = [px - x, metres(0.5) - CHEST.eye, pz - z];
    const long = Math.hypot(dx, dy, dz);
    if (isLevel && isOffWay(px, pz) && !level.cast?.(x, y + CHEST.eye, z, dx / long, dy / long, dz / long, long) && !level.nearest(px, pz, y + metres(0.08), y + CHEST.high, CHEST.room)) return { x: px, y, z: pz, turn: Math.atan2(x - px, z - pz) };
  }
  return undefined;
}
