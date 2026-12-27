// The doors that a heist's links keep shut (src/heist/links.ts) are solid for as long as they are not wholly open: a
// level that asks the heist in play which of them are shut now, as the dungeon's level does for its cells' doors.
import type { Point } from '../grid/grid';
import { heistInPlay } from '../heist/live';
import type { Level } from '../player/level';
import { BODY_HEIGHT } from '../player/measures';

/** A way that can be shut, as the dungeon's are written: the middle of its foot, the way it faces, its half width, height and thickness. */
interface Way { at: readonly [number, number, number]; out: readonly [number, number] | Point; half: number; high: number; thick: number }

/** A level in which `shut()` ways are solid. */
export function withShutWays(level: Level, shut: () => readonly Way[]): Level {
  /** A place as a way has it: along it, and through it. */
  const inWay = ({ at: [ax, ay], out: [ox, oy] }: Way, x: number, z: number): [number, number] => { const [dx, dy] = [x - ax, -z - ay]; return [dx * oy - dy * ox, dx * ox + dy * oy]; };
  return {
    surfaceBelow: (x, z, top, bottom) => level.surfaceBelow(x, z, top, bottom),
    nearest(x, z, bottom, top, radius) {
      let best = level.nearest(x, z, bottom, top, radius);
      for (const way of shut()) {
        if (top < way.at[2] || bottom > way.at[2] + Math.max(way.high, BODY_HEIGHT)) continue;
        const [along, across] = inWay(way, x, z);
        const [a, b] = [Math.min(way.half, Math.max(-way.half, along)) - along, Math.min(way.thick / 2, Math.max(-way.thick / 2, across)) - across];
        const far = Math.hypot(a, b);
        const [ox, oy] = way.out;
        if (far <= radius && (!best || far < best.distance)) best = { distance: far, dx: a * oy + b * ox, dz: a * ox - b * oy };
      }
      return best;
    },
    cast(x, y, z, dx, dy, dz, far) {
      let best = level.cast?.(x, y, z, dx, dy, dz, far);
      for (const way of shut()) {
        const [along, across] = inWay(way, x, z);
        const [ox, oy] = way.out;
        const go = [dx * oy + dz * ox, dx * ox - dz * oy, dy];
        const from = [along, across, y - way.at[2]];
        const [low, high] = [[-way.half, -way.thick / 2, 0], [way.half, way.thick / 2, way.high]];
        let [enter, leave, side] = [0, far, -1];
        for (let k = 0; k < 3; k++) {
          if (Math.abs(go[k]) < 1e-9) { if (from[k] < low[k] || from[k] > high[k]) leave = -1; continue; }
          const [a, b] = [(low[k] - from[k]) / go[k], (high[k] - from[k]) / go[k]].sort((p, q) => p - q);
          if (a > enter) [enter, side] = [a, k];
          leave = Math.min(leave, b);
        }
        if (enter > leave || side < 0 || (best && best.distance <= enter)) continue;
        const back = go[side] > 0 ? -1 : 1;
        best = side === 2 ? { distance: enter, nx: 0, ny: back, nz: 0 } : side === 1 ? { distance: enter, nx: back * ox, ny: 0, nz: -back * oy } : { distance: enter, nx: back * oy, ny: 0, nz: back * ox };
      }
      return best;
    },
  };
}

/** A castle's level with the heist's link doors solid while they are shut. */
export const withLinkDoors = (level: Level, dressed: object): Level =>
  withShutWays(level, () => (heistInPlay(dressed)?.doors ?? []).filter(({ share }) => share < 1).map(({ door }) => door));
