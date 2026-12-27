import { beforeAll, describe, expect, it } from 'vitest';
import { piecesOf } from '../../src/castle/pieceLevel';
import type { Level, Pieces } from '../../src/player/level';
import { BODY_HEIGHT, BODY_RADIUS, STEP_HEIGHT, WALK_SPEED } from '../../src/player/measures';
import { placePlayer, tick } from '../../src/player/movement';
import { heistInHooks, type HeistCastle } from './heistCastles';

/** Which castles each of the two files walks: 4 in all, or as many as `CASTLES` says (`npm run holds`, 12). */
export function seedsOf(file: number): number[] {
  const each = Math.ceil((Number(process.env.CASTLES) || 4) / 2);
  return Array.from({ length: each }, (_, i) => 100 + file * each + i);
}

/** How far to the side of its way each stretch is walked, as a careless player would: 0.5 m and 0.8 m to either side. */
const ASIDE = [-0.4, -0.25, 0.25, 0.4];
/** Held: moved, any way, by less than this share of the walking pace over this many ticks. Going round is not being held. */
const HELD = { share: 0.3, ticks: 18 };

export interface Holds { stretches: number; held: number; leaves: number; low: number }

/**
 * What holds the body at a place, wanting to go one way: the corner behind an open door (behind it, near, and wanting
 * towards its hinge or through it), something low that stands in a room, or anything else.
 */
function heldBy(pieces: Pieces, x: number, y: number, z: number, [wx, wz]: readonly [number, number]): 'leaves' | 'low' | undefined {
  for (const { hinge, run, length, wall, base } of pieces.leavesNear(x, z)) {
    if (Math.abs(base - y) > 0.05) continue;
    const [rx, rz] = [x - hinge[0], z - hinge[1]];
    const [along, behind] = [rx * run[0] + rz * run[1], rx * wall[0] + rz * wall[1]];
    const isInto = -(wx * run[0] + wz * run[1]) >= 0.2 || -(wx * wall[0] + wz * wall[1]) >= 0.5;
    if (isInto && behind > 0 && behind <= 0.3 && along >= -BODY_RADIUS && along <= length + BODY_RADIUS) return 'leaves';
  }
  for (const { at, along, half, base } of pieces.hopsNear(x, z)) {
    if (Math.abs(base - y) > 0.05) continue;
    const [rx, rz] = [x - at[0], z - at[1]];
    const [u, v] = [rx * along[0] + rz * along[1], -rx * along[1] + rz * along[0]];
    if (Math.hypot(Math.max(0, Math.abs(u) - half[0]), Math.max(0, Math.abs(v) - half[1])) <= BODY_RADIUS + 0.05) return 'low';
  }
  return undefined;
}

/** Walks every level stretch of every way of a castle's heist, to each side, and counts where the body is held and by what. */
export function holdsIn({ plan, graph }: HeistCastle, level: Level, pieces: Pieces): Holds {
  const holds: Holds = { stretches: 0, held: 0, leaves: 0, low: 0 };
  for (const beat of plan.beats) {
    const points = beat.route.path.map((id) => ({ x: graph.x[id], z: -graph.y[id], y: graph.height[id] }));
    for (let k = 0; k + 1 < points.length; k++) {
      const [a, b] = [points[k], points[k + 1]];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      if (length < 0.3 || Number.isNaN(a.y) || Number.isNaN(b.y) || Math.abs(a.y - b.y) > 0.01) continue;
      const [ux, uz] = [(b.x - a.x) / length, (b.z - a.z) / length];
      for (const aside of ASIDE) {
        const [sx, sz, tx, tz] = [a.x - uz * aside, a.z + ux * aside, b.x - uz * aside, b.z + ux * aside];
        const floor = level.surfaceBelow(sx, sz, a.y + 0.5, a.y - 0.5);
        // Only from where a body can stand.
        if (floor === undefined || level.nearest(sx, sz, floor + STEP_HEIGHT, floor + BODY_HEIGHT, BODY_RADIUS)) continue;
        holds.stretches++;
        let player = { ...placePlayer(sx, floor + 0.01, sz, Math.atan2(-(tx - sx), -(tz - sz))), standing: true };
        const back: [number, number][] = [];
        for (let t = 0; t < (length / WALK_SPEED) * 3 * 60 + 60; t++) {
          const [dx, dz] = [tx - player.x, tz - player.z];
          if (Math.hypot(dx, dz) < 0.1) break;
          player = tick(level, { ...player, yaw: Math.atan2(-dx, -dz) }, { right: 0, forward: 1, fast: false });
          back.push([player.x, player.z]);
          if (back.length <= HELD.ticks) continue;
          const [ox, oz] = back.shift()!;
          if (Math.hypot(player.x - ox, player.z - oz) >= (WALK_SPEED / 60) * HELD.ticks * HELD.share) continue;
          holds.held++;
          const far = Math.hypot(dx, dz);
          const by = heldBy(pieces, player.x, player.y, player.z, [dx / far, dz / far]);
          if (by) holds[by]++;
          break;
        }
      }
    }
  }
  return holds;
}

/**
 * Nobody is held in the corner behind a door that stands open, nor by something low that stands in a room, walking the
 * ways of these castles' heists to either side as a careless player would (#220).
 */
export function checkHoldsOf(seeds: readonly number[]) {
  describe.each(seeds)('walking the ways of the heist of castle %i to either side', (seed) => {
    let castle: HeistCastle;
    let holds: Holds;
    heistInHooks(seed, (made) => { castle = made; });
    beforeAll(() => {
      holds = holdsIn(castle, castle.level, castle.level.pieces ?? piecesOf(castle.dressed));
      console.log(`holds, castle ${seed}: ${JSON.stringify(holds)}`);
    }, 60_000);

    it('is held neither in the corner behind an open door nor by a pew, a bed, a chest or a low table', () => {
      expect(holds.stretches).toBeGreaterThan(200);
      expect(holds.leaves).toBe(0);
      expect(holds.low).toBe(0);
    });
  });
}
