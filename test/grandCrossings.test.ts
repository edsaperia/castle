// A castle's grand feature that two of the crew stop in, one after the other (docs/CRITICAL_ROUTE.md, *Crossings*).
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { buildNavGraph, type NavGraph } from '../src/guards/navigation';
import type { HeistStop } from '../src/heist/ask';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import type { Plan } from '../src/heist/plan';
import { heistRecipe } from '../src/heist/writeAsk';
import { criticalRefusals } from '../src/recipe/criticalRoute';
import type { GrandFeature } from '../src/recipe/recipe';
import { firstInHooks } from './helpers/firstCastle';

const recipeOf = (id: string, seed: number) => settle({ ...castleNamed(id)!.recipe, crossings: 1 }, seed);
const FEATURES = [['belfry-crag', 'great tower', 'bell tower', 80], ['houndsmoor', 'great hall', 'great hall', 60], ['goosemere', 'cloister', 'cloister', 30]] as const;

describe.each(FEATURES)('the ask of a heist with a crossing, in %s', (id, is, purpose, least) => {
  const asks = Array.from({ length: 200 }, (_, i) => heistRecipe(recipeOf(id, i + 1), i + 1).criticalRoute!);
  const shared = asks.flatMap((ask) => ask.places!.filter((place) => place.is === is && place.by.length > 1).map((place) => ({ ask, place })));

  it('is one that can be read, and still has the feature', () => {
    for (const ask of asks) {
      expect(criticalRefusals(ask)).toEqual([]);
      expect(ask.places!.filter((place) => place.is === is)).toHaveLength(1);
    }
  });

  it('often has two of them stop in the feature, at one height, and what there is to take is left for the second', () => {
    expect(shared.length).toBeGreaterThan(least);
    for (const { ask, place } of shared) {
      const stops = place.by.map((use) => ask.stops.find((stop) => 'at' in use && stop.id === use.at) as HeistStop);
      expect(stops.map((stop) => stop.purpose)).toEqual([purpose, purpose]);
      expect(stops[0].who).not.toBe(stops[1].who);
      expect(stops[0].where.height).toBe(stops[1].where.height);
      expect([stops[0].thing === undefined, stops[1].thing === undefined]).toEqual([true, false]);
      expect(ask.stops.indexOf(stops[1])).toBeGreaterThan(ask.stops.indexOf(stops[0]));
    }
  });

  it('leaves something to take in every round', () => {
    for (const ask of asks) {
      const stops = ask.stops as readonly HeistStop[];
      for (const round of new Set(stops.flatMap((stop) => (stop.round ? [stop.round] : [])))) expect(stops.some((stop) => stop.round === round && stop.thing)).toBe(true);
    }
  });
});

it('a cloister, whose walk is narrow, takes the squares that Dog has a stop in from no more heists than have none without it', () => {
  const without = (grandFeature: GrandFeature) => Array.from({ length: 200 }, (_, i) => i + 1).filter((seed) => !heistRecipe({ ...recipeOf('goosemere', seed), grandFeature }, seed).criticalRoute!.places
    ?.some(({ is, by: [first, second], least }) => is === 'crossing' && first.who === 'dachshund' && second && 'at' in second && least?.squares?.join() === '3,3')).length;
  expect(without('cloister')).toBeLessThanOrEqual(without('none'));
});

describe.each(['belfry-crag', 'houndsmoor', 'goosemere'])('a grand feature that two of them stop in, in the first castle of %s that has one', (id) => {
  let made: FloorPlan, dressed: DressedCastle, graph: NavGraph, plan: Plan;
  // A seed in each hook, for all that were looked at in one took nearly twenty seconds.
  firstInHooks({ what: 'a grand feature that two of them stop in', has: (seed) => {
    const { plan } = planFor(settle({ ...castleNamed(id)!.recipe, crossings: 1 }, seed), seed, true);
    return plan.critical!.places?.some(({ given, asked }) => given && asked.id === 'feature' && asked.by.length > 1) ? plan : undefined;
  } }, (found) => { made = found; });
  beforeAll(() => { dressed = dressCastle(made); }, 60_000);
  beforeAll(() => {
    graph = buildNavGraph(dressed.storeys);
    plan = planFromAnswer(dressed, graph, { nearest: () => undefined, cast: () => undefined, surfaceBelow: () => undefined } as unknown as Parameters<typeof planFromAnswer>[2])!.plan;
  }, 60_000);

  it('is one room, and the feature itself', () => {
    const place = made.critical!.places!.find(({ asked }) => asked.id === 'feature')!;
    if (!place.given) throw new Error(place.why);
    const [room] = place.rooms.map((one) => made.rooms.find((own) => own.id === one)!);
    if (id === 'belfry-crag') expect(room.rises).toBeGreaterThan(0);
    else if (id === 'houndsmoor') expect(room.kind).toBe('greatHall');
    else expect(room.id).toBe(made.cloisters[0].walk);
    expect(place.offers.high).toBe(room.floorsHigh + (room.rises ?? 0));
  });

  it('is where a beat of each ends, one after the other', () => {
    const [place] = plan.places!;
    expect(place.by.map(({ endsThere }) => endsThere)).toEqual([true, true]);
    expect(place.by.map(({ beat }) => plan.beats[beat].where.room)).toEqual([place.room, place.room]);
    expect(new Set(place.by.map(({ who }) => who)).size).toBe(2);
    expect(checkPlan(plan, dressed, graph)).toEqual([]);
  });
});
