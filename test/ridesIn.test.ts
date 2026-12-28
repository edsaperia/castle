// The chest that Mouse rides in by (src/heist/ridesIn.ts), and what she says at a mousehole (src/heist/holeWords.ts).
import { describe, expect, it } from 'vitest';
import type { HoleSpot } from '../src/castle/holeEyes';
import { withShutWays } from '../src/castle/shutWays';
import { holeFor } from '../src/heist/holeWords';
import type { Plan } from '../src/heist/plan';
import { CHEST, chestBy, climbOut, solidOf } from '../src/heist/ridesIn';
import type { Level } from '../src/player/level';
import { metres } from '../src/scale';
import { heistsInHooks } from './helpers/heistCastles';

const open: Level = { surfaceBelow: () => 0, nearest: () => undefined, cast: () => undefined };
// She looks to -z, so that her left is -x.
const START = { x: 0, y: 0, z: 0, yaw: 0 };

describe('the chest that Mouse rides in by', () => {
  it('stands 1.15 m to her left with its front to her, or on her right where the way goes by on the left', () => {
    const left = chestBy(open, START, [])!;
    // 1.15 m is 0.575 units; its front looks to +x, which is a yaw of -90 degrees.
    expect([left.x, left.z, Math.sin(left.yaw)]).toEqual([expect.closeTo(-0.575, 6), expect.closeTo(0, 6), expect.closeTo(-1, 6)]);
    expect(chestBy(open, START, [[{ x: 0, z: 0 }, { x: -3, z: 0 }]])!.x).toBeCloseTo(0.575, 6);
  });
  it('is not there where there is no space for it', () => {
    expect(chestBy({ ...open, nearest: () => ({ distance: 0, dx: 0, dz: 0 }) }, START, [])).toBeUndefined();
    // Nor over a step down.
    expect(chestBy({ ...open, surfaceBelow: (x, z) => (Math.hypot(x, z) < 0.3 ? 0 : -0.1) }, START, [])).toBeUndefined();
  });
  it('is solid where it stands', () => {
    const chest = chestBy(open, START, [])!;
    const level = withShutWays(open, [solidOf(chest)]);
    // Its front is half its depth, 0.1875, from its middle at -0.575.
    expect(level.nearest(0, 0, 0.1, 0.5, 1)!.distance).toBeCloseTo(0.3875, 6);
    expect(level.nearest(0, 0, 0.1, 0.5, 1)!.dx).toBeLessThan(0);
  });
  it('has her in it at first, up over its front, and out where she begins', () => {
    const chest = chestBy(open, START, [])!;
    const at = (share: number) => climbOut(chest, START, share)!;
    expect(at(0)).toMatchObject({ x: chest.x, z: chest.z, standing: true, crouching: true });
    expect(at(0).y).toBeLessThan(at(0.18).y);
    expect(at(0.18).y).toBeLessThan(at(0.32).y);
    // Over its front, her feet clear its edge.
    const front = 1 - (CHEST.deep / 2) / Math.hypot(chest.x, chest.z);
    const over = Array.from({ length: 200 }, (_, i) => at(0.32 + (i / 200) * 0.2199)).find(({ x }) => Math.abs(x) <= front * Math.abs(chest.x))!;
    expect(over.y).toBeGreaterThan(CHEST.high);
    expect([over.standing, climbOut(chest, START, 0.54)]).toEqual([false, undefined]);
  });
});

describe('the chest in castles as the page rolls them', () => {
  const heists = heistsInHooks(6);
  it('stands on the floor of the room that she starts in, off every way, in most of them', () => {
    let stands = 0;
    for (const { dressed, level, graph, plan } of heists()) {
      const start = plan.starts!.find(({ who }) => who === 'mouse');
      if (!start) continue;
      const ways = plan.beats.map(({ route }) => route.path.filter((id) => graph.floor[id] === start.where.floor).map((id) => ({ x: graph.x[id], z: -graph.y[id] })));
      const chest = chestBy(level, { ...start.at, yaw: start.yaw }, ways);
      if (!chest) continue;
      stands++;
      expect(dressed.storeys.under(chest.x, chest.y + 0.1, chest.z)).toMatchObject({ id: start.where.room });
      for (const { x, z } of ways.flat()) expect(Math.hypot(x - chest.x, z - chest.z)).toBeGreaterThan(metres(0.9));
    }
    expect(stands).toBeGreaterThanOrEqual(4);
  });
});

describe('what a mousehole is to a heist', () => {
  const spot = (x: number): HoleSpot => ({ room: 'study', x, y: 0, z: 0, out: [0, 1], isHome: false });
  const walls = (x: number) => ({ game: { name: 'walls', laid: { begins: { x, y: 0, z: 0.4, yaw: 0 } } } });
  const plan = { beats: [{}, walls(0), {}, walls(5)] } as unknown as Plan;
  it('is her way at the beat that goes in by it, still to come before that, and none after it or anywhere else', () => {
    expect([0, 1, 2].map((beat) => holeFor(plan, beat, spot(0)))).toEqual(['later', 'now', 'none']);
    expect([holeFor(plan, 2, spot(5)), holeFor(plan, 0, spot(9))]).toEqual(['later', 'none']);
  });
});
