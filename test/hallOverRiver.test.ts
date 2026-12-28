// Bearbridge's grand feature (docs/CRITICAL_ROUTE.md, *Grand features*): its feasting hall over the river, beside its mill.
import { describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { settle } from '../src/castle/wish';
import type { HeistStop } from '../src/heist/ask';
import { heistRecipe } from '../src/heist/writeAsk';
import { criticalRefusals } from '../src/recipe/criticalRoute';
import { readRecipe } from '../src/recipe/recipe';

const { recipe } = castleNamed('bearbridge')!;

describe('the heist of Bearbridge', () => {
  it('has one stop in the hall over the river, which is never Dog’s, for she has the mill, and something to take in every round', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const ask = heistRecipe(settle(recipe, seed), seed).criticalRoute!;
      const stops = ask.stops as readonly HeistStop[];
      expect(criticalRefusals(ask), `seed ${seed}`).toEqual([]);
      const [hall, ...more] = stops.filter(({ purpose }) => purpose === 'great hall');
      expect(more, `seed ${seed}`).toEqual([]);
      expect(hall, `seed ${seed}`).toMatchObject({ where: { height: 'low' }, rank: 'must', isOnly: true });
      expect(hall.who).not.toBe('dachshund');
      expect(ask.places!.map(({ is }) => is), `seed ${seed}`).toEqual(['hall over water', 'mill']);
      for (const round of [1, 2, 3]) expect(stops.some((stop) => stop.round === round && stop.thing), `seed ${seed}, round ${round}`).toBe(true);
    }
  });

  it('is refused where there is no water to stand over', () => {
    const asked = (siteKind: 'valley' | 'river' | 'gorge') => readRecipe({ ...settle(recipe, 5), siteKind });
    expect([asked('river').ok, asked('gorge').ok]).toEqual([true, true]);
    expect(asked('valley')).toEqual({ ok: false, refusals: ['A hall over water needs a river or a gorge to stand over. This recipe’s site is a valley.'] });
  });
});

describe('the hall over the river', () => {
  it.each([1, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 19])('stands in castle %i on the first floor there is over it, two storeys high, with nine cells or more over the water, and the mill stands beside', (seed) => {
    const { plan } = planFor(settle(recipe, seed), seed, true);
    const [hall, mill] = plan.critical!.places!;
    if (!hall.given || !mill.given) throw new Error('not given');
    const room = plan.rooms.find(({ id }) => id === hall.rooms[0])!;
    expect([room.purpose, room.floor]).toEqual(['great hall', 2]);
    expect(room.floorsHigh).toBeGreaterThanOrEqual(2);
    expect(hall.offers.isOverWater).toBe(true);
    expect(room.cells.filter((cell) => plan.channel!.cells.includes(cell)).length).toBeGreaterThanOrEqual(9);
    // It stands on its arches: a bridge of the plan's carries it, with piers in the river.
    expect(plan.channel!.bridges.some(({ rooms, piers }) => rooms.includes(room.id) && piers.length > 0)).toBe(true);
  });
});
