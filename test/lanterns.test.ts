// The lanterns by a castle's front gate and by the window that a heist's climber comes in by (docs/CASTLE.md, *Lamps*).
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, firstPlan, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { entrancesOf, inFrame } from '../src/castle/entrances';
import { LANTERN, MOST_LAMPS_OUTSIDE, type Lamp } from '../src/castle/lamps';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import type { RecipeRequest } from '../src/recipe/recipe';
import { USUAL_RECIPE } from './helpers/usualRecipe';

const CASTLES: Record<string, () => FloorPlan> = {
  gatehouse: () => plain({ entrance: 'gatehouse' }, 1),
  'low gatehouse': () => plain({ entrance: 'gatehouse', floors: 2, pathsToTopRoom: 1, otherDestinationRooms: 0 }, 5),
  barbican: () => plain({ entrance: 'barbican' }, 3),
  porch: () => plain({ entrance: 'porch' }, 2),
  'plain gate': () => plain({ entrance: 'plain' }, 1),
  'four gatehouses': () => plain({ entrance: 'gatehouse', curtainWall: 'concentric', symmetry: 'eightfold' }, 1),
  heist: () => planFor(settle({}, 5), 5, true).plan,
};
const plain = (recipe: RecipeRequest, seed: number) => firstPlan({ ...USUAL_RECIPE, ...recipe }, seed);
const inTheOpen = ({ lamps }: DressedCastle) => lamps.filter(({ room }) => room === null);
const isLantern = ({ kind }: Lamp) => kind === 'Lantern';

describe.each(Object.entries(CASTLES))('the lamps outside a castle: %s', (name, planned) => {
  let plan: FloorPlan;
  let dressed: DressedCastle;
  let level: Level;
  beforeAll(() => { plan = planned(); });
  beforeAll(() => { dressed = dressCastle(plan); });
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });

  it('are no more than can light one stone, with some at every gate', () => {
    const lamps = inTheOpen(dressed);
    expect(lamps.length).toBeLessThanOrEqual(MOST_LAMPS_OUTSIDE);
    for (const entrance of entrancesOf(plan)) {
      expect(lamps.filter(({ at: [x, y, z] }) => { const [u, v] = inFrame(entrance, x, y); return z < 3 && Math.abs(u) < 3 && v > 0 && v < 5; }).length).toBeGreaterThanOrEqual(1);
    }
  });

  it('are a lantern either side of the front gate and of no other, and one by the window that is climbed to', () => {
    const lanterns = inTheOpen(dressed).filter(isLantern);
    expect(lanterns).toHaveLength(dressed.climbTo ? 3 : 2);
    const [front] = entrancesOf(plan);
    const [left, right] = lanterns.slice(0, 2).map(({ at: [x, y] }) => inFrame(front, x, y));
    expect(left[0]).toBeCloseTo(-right[0], 6);
    expect(left[1]).toBeCloseTo(right[1], 6);
    expect(Math.abs(left[0])).toBeLessThan(3);
    // Over the head of whoever goes in, who is 0.875 high.
    for (const { at } of lanterns) expect(at[2]).toBeGreaterThan(1);
    expect(dressed.climbTo !== undefined).toBe(name === 'heist');
  });

  it('have the lanterns’ brackets flat on bare stone, and nothing but air round the light', () => {
    for (const { at: [x, y, z], light, facing } of inTheOpen(dressed).filter(isLantern)) {
      const out = [Math.cos(facing), Math.sin(facing)] as const;
      // Close to the wall, for it to fall along the stone.
      expect(Math.hypot(light[0] - x, light[1] - y)).toBeCloseTo(LANTERN.out, 6);
      const cast = (from: readonly number[], way: readonly number[], far: number) => level.cast!(from[0], from[2], -from[1], way[0], way[2], -way[1], far);
      // From before each end of the bracket's plate, and its two sides, straight back to the wall.
      for (const [aside, up] of [[0, 0.02], [0, LANTERN.high], [-0.03, 0.18], [0.03, 0.18]]) {
        const from = [x + out[0] * 0.3 - out[1] * aside, y + out[1] * 0.3 + out[0] * aside, z + up];
        expect(Math.abs(cast(from, [-out[0], -out[1], 0], 1)!.distance - 0.3), `${aside} ${up}`).toBeLessThan(0.02);
      }
      for (let k = 0; k < 8; k++) {
        const turned = facing + (k * Math.PI) / 4;
        expect(cast(light, [Math.cos(turned), Math.sin(turned), 0], 0.15), `towards ${k}`).toBeUndefined();
      }
      for (const up of [1, -1]) expect(cast(light, [0, 0, up], 0.4)).toBeUndefined();
    }
  });

  it('have the lanterns clear of banners and windows', () => {
    const lanterns = inTheOpen(dressed).filter(isLantern);
    const things = [
      ...dressed.cloths.hung.filter(({ room }) => room === null).map(({ at: [x, y, z], width, height }) => ({ x, y, low: z - height, high: z, wide: width / 2 })),
      ...dressed.windows.map(({ cell, side, width, foot, top }) => {
        const { from, to } = dressed.storeys.cells.get(cell)!.sides[side];
        return { x: (from[0] + to[0]) / 2, y: (from[1] + to[1]) / 2, low: foot, high: top, wide: width / 2 };
      }),
    ];
    for (const { at: [x, y, z] } of lanterns) {
      for (const one of things) {
        if (one.high < z || one.low > z + LANTERN.high) continue;
        expect(Math.hypot(one.x - x, one.y - y)).toBeGreaterThan(one.wide + 0.1);
      }
    }
  });
});
