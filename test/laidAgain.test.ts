// A heist's castle that will not do is laid out again on the same land, before another land is made (`firstHeistPlan`).
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { climbOf, climbWindowOf } from '../src/castle/dressCastle';
import { firstHeistPlan, terrainFor } from '../src/castle/createCastle';
import { turnFor } from '../src/castle/ground';
import { settle } from '../src/castle/wish';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
import { siteEdge } from '../src/floorplan/siteEdge';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { heistRecipe } from '../src/heist/writeAsk';
import { firstInHooks } from './helpers/firstCastle';

describe('a castle whose wall follows its land, and that has no window to climb to as it is laid out first', () => {
  let [plan, lands, seed] = [] as unknown as [FloorPlan, readonly number[], number];
  firstInHooks({ what: 'none at first, and one when they are laid out again', has: (own) => {
    const recipe = settle({}, own);
    if (recipe.curtainWall !== 'irregular') return undefined;
    const made: number[] = [];
    const edgeOf = (of: number) => { made.push(of); const terrain = terrainFor(recipe, of); return { edge: siteEdge(terrain, turnFor(terrain)) }; };
    const first = createFloorPlan(heistRecipe(recipe, own), own, edgeOf(own));
    if (first.climbingTower || climbWindowOf(first)) return undefined;
    made.length = 0;
    const laid = firstHeistPlan(recipe, own, edgeOf);
    return laid.seed === own && climbWindowOf(laid) ? { laid, made } : undefined;
  }, among: 60 }, (found, own) => { [plan, lands, seed] = [found.laid, found.made, own]; });

  it('has one on the land of its own seed, with no other land made', () => {
    expect(new Set(lands)).toEqual(new Set([seed]));
    expect(plan.seed).toBe(seed);
  });
});

describe('a castle whose window is behind a bridge’s piers as it is laid out first', () => {
  // The two whose bridges are high up, each of them for 120 seeds: it is one castle in thirty, and it is cheap to look.
  const castleOf = (n: number) => { const seed = Math.ceil(n / 2); return { seed, recipe: settle(castleNamed(n % 2 ? 'foxhall' : 'owlscar')!.recipe, seed) }; };
  let [plan, before, again] = [] as unknown as [FloorPlan, FloorPlan, readonly FloorPlan[]];
  let which: number;
  firstInHooks({ what: 'it there, and one when they are laid out again', has: (n) => {
    const { seed, recipe } = castleOf(n);
    const first = createFloorPlan(heistRecipe(recipe, seed), seed);
    if (!climbOf(first).isClimbBehindPiers) return undefined;
    // Not each of them has a better one in the few tries that it is given.
    const laid = firstHeistPlan(recipe, seed);
    return laid.seed === seed && climbWindowOf(laid) ? { laid, first } : undefined;
  }, among: 240 }, ({ laid, first }, n) => { [plan, before, which] = [laid, first, n]; });
  beforeAll(() => { const { seed, recipe } = castleOf(which); again = [1, 2].map(() => createFloorPlan(heistRecipe(recipe, seed), seed, { again: 1 })); });

  it('is laid out otherwise, and has one', () => {
    expect(climbWindowOf(before)).toBeUndefined();
    expect(plan.rooms).not.toEqual(before.rooms);
  });
  it('makes the same choices the next time', () => { expect(again[0].rooms).toEqual(again[1].rooms); });
});
