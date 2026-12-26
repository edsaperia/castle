// The player starts on the road, out of the water, and can walk up it to the gate, even where the road's first stretch
// runs down into a lake and no way on is found from there (seed 633521 of the demo's recipe, found by the fault hunter, #70).
import { describe, expect, it } from 'vitest';
import { createCastle, DEMO_RECIPE } from '../src/castle/createCastle';
import { walkTo, wayUp } from './helpers/walkRoutes';

describe.each([633521, 1])('the demo’s castle of seed %i', (seed) => {
  it('starts the player where the road is walked up to the front gate', () => {
    const { plan, ground, level, start } = createCastle(DEMO_RECIPE, seed);
    const places = wayUp(plan, ground.approach);
    expect(places.length).toBeGreaterThan(10);
    // It throws where the player is stuck.
    const { player } = walkTo(level, start, places);
    const { at: [x, y] } = places.at(-1)!;
    expect(Math.hypot(player.x - x, -player.z - y)).toBeLessThan(0.1);
  }, 60_000);
});
