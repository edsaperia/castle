// Ways that are shut for a time, such as a door that is locked until somebody picks it: a level in which nobody goes through
// them, whatever is drawn there. What is shut is kept by whoever shuts it, and may change from one moment to the next.
import type { Point } from '../grid/grid';
import type { Level } from '../player/level';
import { BODY_HEIGHT } from '../player/measures';

/** What a shut way wants before it opens, for whoever pushes at it to be told (shutPush.ts): a key, the works that move it from elsewhere, our dog's strength, our mouse's paws at a lock, or somebody on its other side. */
export type ShutWants = 'key' | 'works' | 'dog' | 'mouse' | 'other side';

/** The middle of its foot (in plan, and its height), the way through it in plan, of length 1, half its width, its height and how thick what shuts it is. */
export interface ShutWay { at: readonly [x: number, y: number, z: number]; out: Point; half: number; high: number; thick: number; /** The camera goes through it, as through an open leaf: whatever is drawn there goes while it is between them. */ isSeenPast?: true; /** What it wants before it opens, where that is known. */ wants?: ShutWants; /** What it is made of, for the sound it gives when pushed. */ stuff?: 'wood' | 'iron' | 'stone'; /** It stands about, and shuts nothing: whoever walks into it is told nothing. */ isOnlyThere?: true }

const isShutWay = (one: object): one is ShutWay => 'at' in one && 'out' in one && 'half' in one && 'thick' in one && 'high' in one;

/** Every way shut in a level now, whoever shut it: its own, a gate's works, a dungeon's, a heist's. */
export const shutWaysIn = (level: Level): ShutWay[] => (level.changing?.() ?? []).filter(isShutWay);

/** A level in which those ways are solid for as long as they are in `shut`. */
export function withShutWays(level: Level, shut: Iterable<ShutWay>): Level {
  /** A place as a way has it: along it, and through it. */
  const inWay = ({ at: [ax, ay], out: [ox, oy] }: ShutWay, x: number, z: number): [number, number] => { const [dx, dy] = [x - ax, -z - ay]; return [dx * oy - dy * ox, dx * ox + dy * oy]; };
  return {
    ...(level.pieces && { pieces: level.pieces }),
    ...(level.pastLeaves && { pastLeaves: withShutWays(level.pastLeaves, { * [Symbol.iterator]() { for (const way of shut) if (!way.isSeenPast) yield way; } }) }),
    changing() {
      const below = level.changing ? level.changing() : [];
      return below && [...below, ...shut];
    },
    surfaceBelow: (x, z, top, bottom) => level.surfaceBelow(x, z, top, bottom),
    nearest(x, z, bottom, top, radius) {
      let best = level.nearest(x, z, bottom, top, radius);
      for (const way of shut) {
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
      for (const way of shut) {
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
        if (enter > leave || side < 0 || best && best.distance <= enter) continue;
        const back = go[side] > 0 ? -1 : 1;
        best = side === 2 ? { distance: enter, nx: 0, ny: back, nz: 0 } : side === 1 ? { distance: enter, nx: back * ox, ny: 0, nz: -back * oy } : { distance: enter, nx: back * oy, ny: 0, nz: back * ox };
      }
      return best;
    },
  };
}
