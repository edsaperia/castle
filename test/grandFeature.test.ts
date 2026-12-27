// A castle's grand feature, which its heist always goes through (docs/CRITICAL_ROUTE.md, *Grand features*; #213).
import { describe, expect, it } from 'vitest';
import { castleNamed, CASTLES } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { settle } from '../src/castle/wish';
import type { HeistStop } from '../src/heist/ask';
import { heistRecipe, writeAsk } from '../src/heist/writeAsk';
import { criticalRefusals } from '../src/recipe/criticalRoute';

const houndsmoor = castleNamed('houndsmoor')!.recipe;
/** Within a square wall, which needs no land first and is quicker to plan. */
const quick = (seed: number) => planFor(settle({ ...houndsmoor, curtainWall: 'square' }, seed), seed, true).plan;

describe('the heist of a castle with a feasting hall', () => {
  it('has one stop there, not high up, with something to take, at any seed', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const ask = heistRecipe(settle(houndsmoor, seed), seed).criticalRoute!;
      expect(criticalRefusals(ask), `seed ${seed}`).toEqual([]);
      const halls = ask.stops.filter(({ purpose }) => purpose === 'great hall') as HeistStop[];
      expect(halls, `seed ${seed}`).toHaveLength(1);
      const [{ id, who, where: { height }, thing, rank }] = halls;
      expect({ thing, rank }).toEqual({ thing: 'Salt cellar', rank: 'must' });
      expect(['ground', 'low']).toContain(height);
      expect(ask.places).toEqual([{ id: 'feature', is: 'great hall', by: [{ who, at: id }], where: { height }, least: { squares: [3, 5], high: 2 }, rank: 'must' }]);
    }
  });

  it('keeps its jail, its crown and something to take in every round', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const stops = heistRecipe(settle(houndsmoor, seed), seed).criticalRoute!.stops as readonly HeistStop[];
      for (const purpose of ['dungeon', 'crown room']) expect(stops.filter((stop) => stop.purpose === purpose), `seed ${seed}, ${purpose}`).toHaveLength(1);
      for (const round of [1, 2]) expect(stops.some((stop) => stop.round === round && stop.thing), `seed ${seed}, round ${round}`).toBe(true);
    }
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8])('is built round it: a hall of 15 cells or more, two storeys high or three, that somebody goes to: seed %i', (seed) => {
    const plan = quick(seed);
    const stop = plan.critical!.stops.find(({ asked }) => asked.purpose === 'great hall')!;
    expect(stop.given).toBe(true);
    const hall = plan.rooms.find(({ id }) => stop.given && id === stop.room)!;
    expect(hall.kind).toBe('greatHall');
    expect(hall.cells.length).toBeGreaterThanOrEqual(15);
    expect([2, 3]).toContain(hall.floorsHigh);
    expect(plan.critical!.ways.some((way) => way.given && way.rooms.includes(hall.id))).toBe(true);
  });

  it('is asked for by nobody else', () => {
    for (const { id, recipe } of CASTLES) if (id !== 'houndsmoor') expect(heistRecipe(settle(recipe, 1), 1).criticalRoute!.places, id).toBeUndefined();
    expect(writeAsk(1, 4, 3)).not.toHaveProperty('places');
  });
});
