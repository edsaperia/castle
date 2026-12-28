import { castleNamed } from '../../src/campaign/castles';
import { planFor } from '../../src/castle/createCastle';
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
