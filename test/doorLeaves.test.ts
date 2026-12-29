// Nobody is trapped by a door that stands open (#415): a player found Fox wedged in a doorway of Mousehold 1407, by the
// leaves of a pair that stand open, where forward, right and back did nothing. The corner behind a leaf (`outOfCorner`)
// took the doorway for its corner, and steered whoever wanted out along the leaf and across, into the jamb.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { piecesOf, withLeaves, withPieces } from '../src/castle/pieceLevel';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { BODY_HEIGHT, BODY_RADIUS, STEP_HEIGHT } from '../src/player/measures';
import { placePlayer, tick } from '../src/player/movement';
import { flatGround } from './helpers/castleChecks';

/** How far a body gets in a second, walking one way from a place. */
function gets(level: Level, [x, y, z]: readonly [number, number, number], yaw: number, ticks = 60): number {
  let player = { ...placePlayer(x, y, z, yaw), standing: true };
  for (let i = 0; i < ticks; i++) player = tick(level, player, { right: 0, forward: 1, fast: false, crouch: false });
  return Math.hypot(player.x - x, player.z - z);
}

describe('a door that stands open, in Mousehold 1407 where a player was trapped', () => {
  // Made in hooks, a step in each, as castleInHooks makes a castle.
  let [plan, dressed, level] = [] as unknown as [FloorPlan, DressedCastle, Level];
  beforeAll(() => { plan = planFor(settle(castleNamed('mousehold')!.recipe, 1407), 1407, true).plan; });
  beforeAll(() => { dressed = dressCastle(plan); });
  beforeAll(() => { level = withPieces(withLeaves(createMeshLevel([flatGround(dressed.storeys), ...castleSolids(dressed)]), dressed), piecesOf(dressed)); });

  it('lets the body walk away from where it was, in the doorway by the leaves of a pair, nearly every way', () => {
    // Where the player stood, on the ground floor, in the drawing's coordinates: by two leaves, a body's width from the
    // hinge of one of them.
    const at = [-5.82, 0, 2.95] as const;
    expect(level.pieces!.leavesNear(at[0], at[2]).filter(({ base }) => base === 0).length).toBeGreaterThanOrEqual(2);
    const ways = Array.from({ length: 16 }, (_, k) => gets(level, at, (k * Math.PI) / 8));
    // A second's walk is 0.67; whatever stands in the way at once may hold it, but nothing else.
    expect(ways.filter((far) => far > 0.2).length, ways.map((far) => far.toFixed(2)).join(' ')).toBeGreaterThanOrEqual(14);
  });

  it.each([0, 1, 2, 3])('lets the body walk away from all round every leaf that stands open, two ways of four at the least: share %i of 4', (share) => {
    const fits = (x: number, z: number, base: number) => !level.nearest(x, z, base + STEP_HEIGHT + 0.001, base + BODY_HEIGHT, BODY_RADIUS + 0.01) && level.surfaceBelow(x, z, base + 0.1, base - 0.1) !== undefined;
    /** Whether there is floor and room for a body from there to half a unit away, by the stone alone and not by how it walks: a pocket that nobody can come into is no trap. */
    const isWithin = (x: number, z: number, base: number) => {
      const seen = new Set(['0,0']);
      for (const at of seen) {
        const [i, k] = at.split(',').map(Number);
        if (Math.hypot(i, k) * 0.05 >= 0.5) return false;
        for (const [a, b] of [[i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]]) if (!seen.has(`${a},${b}`) && fits(x + a * 0.05, z + b * 0.05, base)) seen.add(`${a},${b}`);
      }
      return true;
    };
    const leaves = [...new Set(dressed.doors.pieces.filter((piece) => piece.leaf && piece.block).flatMap(({ at: [x, y] }) => level.pieces!.leavesNear(x, -y)))].filter((_, i) => i % 4 === share);
    const held: string[] = [];
    let starts = 0;
    for (const { hinge, run, wall, length, base } of leaves) {
      // Before it and behind it, past its hinge and past its end: in the doorway, by the leaf, and in its corner.
      for (let along = -0.3; along <= length + 0.3; along += 0.15) for (let behind = -0.3; behind <= 0.35; behind += 0.15) {
        const [x, z] = [hinge[0] + run[0] * along + wall[0] * behind, hinge[1] + run[1] * along + wall[1] * behind];
        if (!fits(x, z, base)) continue;
        starts++;
        // Along it and across it, each way: two thirds of a second's walk, 0.45, unless something is in the way at once.
        const ways = [run, wall].flatMap(([a, b]) => [Math.atan2(-a, -b), Math.atan2(a, b)]).map((yaw) => gets(level, [x, base, z], yaw, 40)).filter((far) => far > 0.2).length;
        if (ways < WAYS && !isWithin(x, z, base)) held.push(`${ways} of 4 at x ${x.toFixed(2)}, z ${z.toFixed(2)}, floor ${base / 2 + 1}`);
      }
    }
    expect(starts).toBeGreaterThan(150);
    expect(held).toEqual([]);
  });
});
/** Of four ways, so many at the least lead away from anywhere by an open leaf. */
const WAYS = 2;
