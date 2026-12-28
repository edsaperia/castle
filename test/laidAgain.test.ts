// A heist's castle that will not do is laid out again on the same land, before another land is made (`firstHeistPlan`).
import { describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { climbWindowOf } from '../src/castle/dressCastle';
import { firstHeistPlan, terrainFor } from '../src/castle/createCastle';
import { turnFor } from '../src/castle/ground';
import { settle } from '../src/castle/wish';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
import { siteEdge } from '../src/floorplan/siteEdge';
import { heistRecipe } from '../src/heist/writeAsk';

describe('a castle whose wall follows its land', () => {
  // Each of these went on to another seed's land before.
  it.each([13, 18, 53])('keeps the land of its own seed, %i, and has its window there', (seed) => {
    const lands: number[] = [];
    const recipe = settle({}, seed);
    expect(recipe.curtainWall).toBe('irregular');
    const plan = firstHeistPlan(recipe, seed, (own) => {
      lands.push(own);
      const terrain = terrainFor(recipe, own);
      return { edge: siteEdge(terrain, turnFor(terrain)) };
    });
    expect(plan.seed).toBe(seed);
    expect(new Set(lands)).toEqual(new Set([seed]));
    expect(climbWindowOf(plan)).toBeDefined();
  });
});

describe('a castle whose window is behind a bridge’s piers', () => {
  it.each([10, 16])('is laid out again: Foxhall’s seed %i is its own', (seed) => {
    const recipe = settle(castleNamed('foxhall')!.recipe, seed);
    const first = createFloorPlan(heistRecipe(recipe, seed), seed);
    expect(climbWindowOf(first)).toBeUndefined();
    const plan = firstHeistPlan(recipe, seed);
    expect(plan.seed).toBe(seed);
    expect(climbWindowOf(plan)).toBeDefined();
    // The same choices the next time.
    expect(createFloorPlan(heistRecipe(recipe, seed), seed, { again: 1 }).rooms).toEqual(createFloorPlan(heistRecipe(recipe, seed), seed, { again: 1 }).rooms);
  });
});
