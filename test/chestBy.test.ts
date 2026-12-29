// The chest that the mouse came in, left open by where she begins (src/heist/chestBy.ts, #408).
import { describe, expect, it } from 'vitest';
import { chestBy } from '../src/heist/chestBy';
import type { Start } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { metres } from '../src/scale';
import { firstHeistInHooks, type HeistCastle } from './helpers/heistCastles';

const open: Level = { surfaceBelow: () => 0, nearest: () => undefined };
const start = { who: 'mouse', by: 'in a chest', at: { x: 0, y: 0, z: 0 }, yaw: 0.6 } as unknown as Start;

describe('the chest that the mouse came in', () => {
  it('is hers alone, on level floor, ahead of her to one side and open towards her', () => {
    expect(chestBy(open, { ...start, by: 'from above' }, [])).toBeUndefined();
    expect(chestBy(open, undefined, [])).toBeUndefined();
    const { x, z, turn } = chestBy(open, start, [])!;
    // Of what is ahead of her, a third of a turn across.
    expect((-Math.sin(start.yaw) * x - Math.cos(start.yaw) * z) / Math.hypot(x, z)).toBeGreaterThan(0.5);
    expect(Math.sin(turn) * x + Math.cos(turn) * z).toBeCloseTo(-Math.hypot(x, z));
  });

  it('stands off the way that she goes, and nowhere where there is no room', () => {
    for (let i = 0; i < 12; i++) {
      const way = [{ x: Math.sin(i / 2) * 4, z: Math.cos(i / 2) * 4 }];
      const at = chestBy(open, start, way);
      if (!at) continue;
      const along = (at.x * way[0].x + at.z * way[0].z) / 16;
      expect(Math.hypot(at.x - way[0].x * Math.max(0, along), at.z - way[0].z * Math.max(0, along))).toBeGreaterThan(metres(0.65));
    }
    expect(chestBy({ ...open, nearest: () => ({ distance: 0 }) as ReturnType<Level['nearest']> }, start, [])).toBeUndefined();
    expect(chestBy({ ...open, surfaceBelow: (x) => (x > 0 ? 0 : -0.1) }, start, [])?.x ?? 1).toBeGreaterThan(0);
  });
});

describe('in castles as they are', () => {
  let castles: readonly HeistCastle[] = [];
  // The place is worked out for each, so that what is counted is how many have it.
  firstHeistInHooks({ what: 'a mouse in a chest, with room for it by her', least: 3, among: 5, has: (own) => {
    const way = own.plan.beats.find(({ who }) => who === 'mouse')?.route.path ?? [];
    return chestBy(own.level, own.plan.starts?.find(({ who }) => who === 'mouse'), way.slice(0, 12).map((id) => ({ x: own.graph.x[id], z: -own.graph.y[id] }))) && own;
  } }, (_, __, all) => { castles = all; });

  it('is by her in most', () => { expect(castles.length).toBeGreaterThanOrEqual(3); });
});
