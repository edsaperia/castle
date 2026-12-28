// Every room of the campaign's castles is there to be come to: by a door, a stair, a gallery or a stair up a court's wall
// (docs/WALKWAYS.md, *Every room is reached*).
import { describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { dressCastle } from '../src/castle/dressCastle';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { castlesInHooks, firstCastleInHooks, type Made } from './helpers/firstCastle';
import { unreachedIn } from './helpers/floorPlans';
import { standOn } from './helpers/pagePlan';
import { walkWalkway } from './helpers/walkRoutes';

describe.each(CASTLES.map(({ id }) => id))('the rooms of %s', (id) => {
  let plans: readonly Made<FloorPlan>[] = [];
  castlesInHooks(2, { id }, (all) => { plans = all; });

  it('can all be come to from the gate', () => {
    for (const { seed, made } of plans) expect(unreachedIn(made), `seed ${seed}`).toEqual([]);
  });
});

describe('a castle with rooms that only a gallery leads to, and rooms that only a stair up a court’s wall does', () => {
  let castle: { plan: FloorPlan; level: ReturnType<typeof standOn>['level'] };
  const without = (plan: FloorPlan, kind: string) => ({ ...plan, walkways: plan.walkways.filter((one) => one.kind !== kind) });
  firstCastleInHooks({
    what: 'both', id: ['houndsmoor', 'bearbridge', 'owlscar'],
    has: ({ plan, dressed }) => (['gallery', 'outsideStair'].every((kind) => unreachedIn(without(plan, kind)).length > 0) ? { plan, level: standOn(dressed ?? dressCastle(plan)).level } : undefined),
  }, (found) => { castle = found; });

  it('has them walked by the player’s own movement, with all that stands in its rooms', () => {
    const { plan, level } = castle;
    for (const walkway of plan.walkways) if (walkway.kind !== 'balcony') expect(() => walkWalkway(level, walkway), walkway.id).not.toThrow();
  });
});
