import { describe, expect, it } from 'vitest';
import { createCastle, DEMO_RECIPE } from '../src/castle/createCastle';
import { waypointsOf, walkTo } from './helpers/walkRoutes';

const CASTLES = [1, 2, 3].map((seed) => createCastle(DEMO_RECIPE, seed));

describe('walking the dressed castle', () => {
  it('goes from the start, in at the gate, and along every route to the top room', () => {
    for (const { plan, level, start } of CASTLES) {
      expect(plan.routes).toHaveLength(4);
      plan.routes.forEach((route, i) => {
        try {
          const { player } = walkTo(level, start, waypointsOf(plan, route));
          expect(player.y).toBeCloseTo(10, 1); // the sixth floor, 2 units each
        } catch (error) {
          (error as Error).message = `seed ${plan.seed}, route ${i + 1}: ${(error as Error).message}`;
          throw error;
        }
      });
    }
  });
});
