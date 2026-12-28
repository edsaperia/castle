// A heist's castle that will not do is laid out again on the same land, before another land is made (`firstHeistPlan`).
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { climbWindowOf } from '../src/castle/dressCastle';
import { firstHeistPlan, terrainFor } from '../src/castle/createCastle';
import { turnFor } from '../src/castle/ground';
import { settle } from '../src/castle/wish';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
import { siteEdge } from '../src/floorplan/siteEdge';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { heistRecipe } from '../src/heist/writeAsk';

// The plans are made in hooks, a step in each, which have a hook's own time.
describe.each([13, 18, 53])('a castle whose wall follows its land, of seed %i', (seed) => {
  const recipe = settle({}, seed);
  const lands: number[] = [];
  let plan: FloorPlan;
  beforeAll(() => {
    plan = firstHeistPlan(recipe, seed, (own) => {
      lands.push(own);
      const terrain = terrainFor(recipe, own);
      return { edge: siteEdge(terrain, turnFor(terrain)) };
    });
  });

  // Each of these went on to another seed's land before.
  it('keeps the land of its own seed, and has its window there', () => {
    expect(recipe.curtainWall).toBe('irregular');
    expect(plan.seed).toBe(seed);
    expect(new Set(lands)).toEqual(new Set([seed]));
    expect(climbWindowOf(plan)).toBeDefined();
  });
});

describe.each([10, 16])('Foxhall’s seed %i, whose window is behind a bridge’s piers', (seed) => {
  const recipe = settle({ ...castleNamed('foxhall')!.recipe, crossings: 0 }, seed);
  let [first, plan, again] = [] as unknown as [FloorPlan, FloorPlan, readonly FloorPlan[]];
  beforeAll(() => { first = createFloorPlan(heistRecipe(recipe, seed), seed); });
  beforeAll(() => { plan = firstHeistPlan(recipe, seed); });
  beforeAll(() => { again = [1, 2].map(() => createFloorPlan(heistRecipe(recipe, seed), seed, { again: 1 })); });

  it('has none as it is laid out first', () => { expect(climbWindowOf(first)).toBeUndefined(); });
  it('is laid out again, and is its own', () => {
    expect(plan.seed).toBe(seed);
    expect(climbWindowOf(plan)).toBeDefined();
  });
  it('makes the same choices the next time', () => { expect(again[0].rooms).toEqual(again[1].rooms); });
});
