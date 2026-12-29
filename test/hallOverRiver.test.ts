// Bearbridge's grand feature (docs/CRITICAL_ROUTE.md, *Grand features*): its feasting hall over the river, beside its mill.
import { describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import type { HeistStop } from '../src/heist/ask';
import { heistRecipe } from '../src/heist/writeAsk';
import { criticalRefusals } from '../src/recipe/criticalRoute';
import { readRecipe } from '../src/recipe/recipe';
import { castlesInHooks, inMost, type Made } from './helpers/firstCastle';

const { recipe } = castleNamed('bearbridge')!;

describe('the heist of Bearbridge', () => {
  it('has a stop in the hall over the river, or two of the crew’s, and Dog’s in the mill besides, and something to take in every round', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const ask = heistRecipe(settle(recipe, seed), seed).criticalRoute!;
      const stops = ask.stops as readonly HeistStop[];
      expect(criticalRefusals(ask), `seed ${seed}`).toEqual([]);
      const halls = stops.filter(({ purpose }) => purpose === 'great hall');
      expect(halls.length, `seed ${seed}`).toBeGreaterThanOrEqual(1);
      expect(halls.length, `seed ${seed}`).toBeLessThanOrEqual(2);
      expect(new Set(halls.map(({ who }) => who)).size).toBe(halls.length);
      for (const hall of halls) expect(hall, `seed ${seed}`).toMatchObject({ where: { height: 'low' }, rank: 'must', isOnly: true });
      const place = ask.places!.find(({ is }) => is === 'hall over water')!;
      expect(place.by.map((use) => ('at' in use ? use.at : '')).sort()).toEqual(halls.map(({ id }) => id).sort());
      const mills = stops.filter(({ purpose }) => purpose === 'mill');
      expect(mills.map(({ who }) => who), `seed ${seed}`).toEqual(['dachshund']);
      for (const round of [1, 2, 3]) expect(stops.some((stop) => stop.round === round && stop.thing), `seed ${seed}, round ${round}`).toBe(true);
    }
  });

  it('leaves Dog’s one stop to the mill, where nobody is asked to cross', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const stops = heistRecipe({ ...settle(recipe, seed), crossings: 0 }, seed).criticalRoute!.stops;
      expect(stops.filter(({ purpose }) => purpose === 'great hall').map(({ who }) => who), `seed ${seed}`).not.toContain('dachshund');
    }
  });

  it('is refused where there is no water to stand over', () => {
    const asked = (siteKind: 'valley' | 'river' | 'gorge') => readRecipe({ ...settle(recipe, 5), siteKind });
    expect([asked('river').ok, asked('gorge').ok]).toEqual([true, true]);
    expect(asked('valley')).toEqual({ ok: false, refusals: ['A hall over water needs a river or a gorge to stand over. This recipe’s site is a valley.'] });
  });
});

describe('the hall over the river', () => {
  let plans: readonly Made<FloorPlan>[];
  castlesInHooks(10, { id: 'bearbridge' }, (all) => { plans = all; });

  it('stands on the first floor there is over it, two storeys high, with nine cells or more over the water, and the mill stands beside', () => {
    inMost(plans, 9, (plan) => {
      const [hall, mill] = (['hall over water', 'mill'] as const).map((is) => plan.critical!.places!.find(({ asked }) => asked.is === is)!);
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
});
