import { beforeAll } from 'vitest';
import { buildLand, buildStone, joinCastle, planFor, type Castle, type Outdoors, type Planned, type Stone } from '../../src/castle/createCastle';
import type { RecipeRequest } from '../../src/recipe/recipe';

/** Makes a castle on its land before the tests, in three steps with a hook each, so that none comes near a hook's time limit on a slow machine. */
export function castleInSteps(recipe: RecipeRequest, seed: number, hand: (castle: Castle) => void) {
  let planned: Planned;
  let stone: Stone;
  let land: Outdoors;
  beforeAll(() => { planned = planFor(recipe, seed); });
  beforeAll(() => { stone = buildStone(recipe, seed, planned); });
  beforeAll(() => { land = buildLand(recipe, seed, planned); });
  beforeAll(() => hand(joinCastle(stone, land)));
}
