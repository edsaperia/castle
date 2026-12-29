// Foxhall is the last and grandest castle, and is no maze of small, samey rooms (#213): its rooms are grand. Its stops are
// rooms of state larger than any other castle's, and between them its ways go through fewer rooms and less corridor. That
// costs no more castles laid out again for want of their heist than large rooms did: 5 of these 14 seeds, on batch 31.
import { describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { planInHooks } from './helpers/castleInHooks';

const SEEDS = Array.from({ length: 14 }, (_, i) => i + 1);

describe('Foxhall, whose rooms are grand', () => {
  const plans = new Map<number, FloorPlan>();

  // A step in each hook: the first of them alone has taken five seconds on a slow machine.
  const recipeOf = (seed: number) => settle(castleNamed('foxhall')!.recipe, seed);
  for (const seed of SEEDS) planInHooks(recipeOf(seed), seed, true, ({ plan }) => { plans.set(seed, plan); });
  it.each(SEEDS)('is planned round the heist of seed %i', (seed) => {
    expect(recipeOf(seed).roomSizes).toBe('grand');
    expect(plans.get(seed)?.critical).toBeDefined();
  });

  it('is laid out again, for want of its heist, for no more seeds than with large rooms: 5 of 14', () => {
    expect(plans.size).toBe(SEEDS.length);
    expect([...plans].filter(([seed, plan]) => plan.seed !== seed).length).toBeLessThanOrEqual(5);
  });

  it('has stops of 8 cells on average or more, where large rooms had under 7, and a great hall of 18 cells or more in most castles', () => {
    const sizes = [...plans.values()].flatMap((plan) => plan.critical!.stops.flatMap((stop) => {
      const own = stop.given ? plan.rooms.find(({ id }) => id === stop.room)! : undefined;
      return own?.kind === 'destinationRoom' ? [{ cells: own.cells.length, purpose: stop.asked.purpose }] : [];
    }));
    expect(sizes.reduce((sum, { cells }) => sum + cells, 0) / sizes.length).toBeGreaterThanOrEqual(8);
    const halls = sizes.filter(({ purpose }) => purpose === 'great hall');
    expect(halls.length).toBeGreaterThan(SEEDS.length / 2);
    // Twice as large as before in most castles; in a cramped one, as large as the great hall of any other.
    expect(halls.filter(({ cells }) => cells >= 18).length).toBeGreaterThan(halls.length / 2);
  });

  it('goes through 2.2 stretches of corridor or fewer between two stops, where large rooms had 2.7', () => {
    let [ways, corridors] = [0, 0];
    for (const plan of plans.values()) {
      const kinds = new Map(plan.rooms.map(({ id, kind }) => [id, kind]));
      for (const way of plan.critical!.ways) {
        if (!way.given) continue;
        ways++;
        corridors += way.rooms.slice(1, -1).filter((id) => kinds.get(id) === 'corridor').length;
      }
    }
    expect(corridors / ways).toBeLessThanOrEqual(2.2);
  });
});
