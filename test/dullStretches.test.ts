// No long dull stretch in the walks of the campaign's heists (test/helpers/dullStretch.ts), in the seed of six that had the longest in each castle; the larger castles are in dullStretchesLarge.test.ts.
import { expect, it } from 'vitest';
import type { DressedCastle } from '../src/castle/dressCastle';
import type { Placed } from '../src/clatter/clatter';
import type { NavGraph } from '../src/guards/navigation';
import type { Plan } from '../src/heist/plan';
import { metres } from '../src/scale';
import { dullStretches, MOST, walksAreWorthIt } from './helpers/dullStretch';

walksAreWorthIt('mousehold', 9);
walksAreWorthIt('belfry-crag', 9);
walksAreWorthIt('houndsmoor', 9);

it('a long bare corridor is one dull stretch, and a vase half way along it makes two', () => {
  const path = Array.from({ length: 13 }, (_, i) => i);
  const graph = { x: path.map((i) => metres(8 * i)), y: path.map(() => 0), floor: path.map(() => 1), room: path.map(() => 'corridor-1') } as unknown as NavGraph;
  const along = (kind: string, things: Placed[]) => dullStretches({
    dressed: { storeys: { plan: { rooms: [{ id: 'corridor-1', kind, openToSky: false, floorsHigh: 1, cells: ['a', 'b', 'c', 'd', 'e'] }] } } } as unknown as DressedCastle,
    graph, plan: { beats: [{ route: { path } }] } as unknown as Plan, things,
  })[0];
  const vase: Placed = { kind: 'vase', at: { x: metres(48), y: 0, z: metres(0.6) }, turn: 0 };
  // 96 m at 1.2 m a second.
  expect(along('corridor', [])).toBeCloseTo(80);
  expect(along('corridor', [])).toBeGreaterThan(MOST);
  expect(along('corridor', [vase])).toBeCloseTo(45 / 1.2, 0);
  expect(along('wallWalk', [])).toBe(0);
});
