import { castleNamed } from '../../src/campaign/castles';
import { beforeAll } from 'vitest';
import { planFor, planSteps } from '../../src/castle/createCastle';
import { settle } from '../../src/castle/wish';
import type { FloorPlan } from '../../src/floorplan/floorPlan';
import type { RecipeRequest } from '../../src/recipe/recipe';

/** How many seeds are looked at: a thing that none of these has is too seldom there. */
const SEEDS = 20;

/**
 * The plan of a campaign castle built for its heist that shows something, of the first seed that does: so that a change to
 * how castles are laid out does not turn a test red that is not about it. For a hook with time for it: each takes up to a second.
 */
export function firstCastle(id: string, wish: RecipeRequest, has: (plan: FloorPlan) => boolean): FloorPlan {
  for (let seed = 1; seed <= SEEDS; seed++) {
    const { plan } = planFor(settle({ ...castleNamed(id)!.recipe, ...wish }, seed), seed, true);
    if (has(plan)) return plan;
  }
  throw new Error(`No castle of ${id} has it, of seeds 1 to ${SEEDS}.`);
}

/**
 * The same, looked for in hooks, a seed in each, for a castle that is planned more than once to keep its machine
 * (`planFor`). Only for what needs its crossings, such as a room looked down into: the castle planned again has none, so a
 * seed whose castle does not have it as it is first planned is not planned again.
 */
export function firstCastleInHooks(id: string, wish: RecipeRequest, has: (plan: FloorPlan) => boolean, done: (plan: FloorPlan) => void) {
  let found: FloorPlan | undefined;
  for (let seed = 1; seed <= SEEDS; seed++) {
    beforeAll(() => {
      if (found) return;
      const steps = planSteps(settle({ ...castleNamed(id)!.recipe, ...wish }, seed), seed, true);
      let step = steps.next();
      // What is planned first has the crossings it asks for.
      if (!step.done && !has(step.value.plan)) return;
      while (!step.done) step = steps.next();
      if (has(step.value.plan)) found = step.value.plan;
    }, 60_000);
  }
  beforeAll(() => {
    if (!found) throw new Error(`No castle of ${id} has it, of seeds 1 to ${SEEDS}.`);
    done(found);
  });
}
