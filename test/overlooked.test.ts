// A room where Dog has a stop, and Fox looks down into it from a gallery (docs/CRITICAL_ROUTE.md, *Crossings*).
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { buildNavGraph, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import type { Plan } from '../src/heist/plan';
import { heistRecipe } from '../src/heist/writeAsk';
import { criticalRefusals } from '../src/recipe/criticalRoute';
import type { HeistStop } from '../src/heist/ask';
import { firstCastle } from './helpers/firstCastle';

const recipeOf = (id: string, seed: number, overlooks: number) => settle({ ...castleNamed(id)!.recipe, crossings: 1, overlooks }, seed);
const askOf = (seed: number, overlooks: number) => heistRecipe(recipeOf('bearbridge', seed, overlooks), seed).criticalRoute!;
const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);

describe('a heist that asks for Fox to look down into Dog’s room', () => {
  // Bearbridge's mill is a stop of Dog's, and in about a third of its heists her only one; and a crossing is only on a way that
  // the plan walks as it is given (#350). So it is asked for in most of the heists where Dog has a stop besides her mill, and in no other.
  it('asks for it in most heists where Dog has a stop besides her mill, and only where Fox is not one of the two who cross there', () => {
    const asks = SEEDS.map((seed) => askOf(seed, 1));
    const hasOther = ({ stops }: (typeof asks)[number]) => (stops as readonly HeistStop[]).some(({ who, wayIn, playedBy, purpose }) => who === 'dachshund' && !wayIn && !playedBy && !['mill', 'crown room', 'dungeon'].includes(purpose));
    const isSeen = (ask: (typeof asks)[number]) => ask.places?.some(({ overlookedBy }) => overlookedBy) === true;
    for (const ask of asks) if (isSeen(ask)) expect(hasOther(ask)).toBe(true);
    expect(asks.filter(isSeen).length).toBeGreaterThan(asks.filter(hasOther).length * 0.8);
    const seen = asks.flatMap(({ places }) => (places ?? []).filter(({ overlookedBy }) => overlookedBy));
    for (const { by, overlookedBy } of seen) {
      expect([by[0].who, overlookedBy]).toEqual(['dachshund', 'fox']);
      expect(by.some(({ who }) => who === 'fox')).toBe(false);
    }
  });

  it('is the same ask but for that', () => {
    for (const seed of SEEDS) {
      const { places, ...rest } = askOf(seed, 1);
      expect({ ...rest, places: places!.map(({ overlookedBy: _, ...place }) => place) }).toEqual(askOf(seed, 0));
    }
  });

  it('is refused for somebody who has no stops', () => {
    const { places, ...rest } = askOf(1, 1);
    expect(criticalRefusals({ ...rest, places: [{ ...places![0], overlookedBy: 'owl' }] })).toEqual([`The critical route's place "${places![0].id}" is to be looked down into by owl, who has no stops.`]);
  });
});

/** Whether Fox has a stop in a room that looks down into the crossing. */
const isOverlooked = ({ critical }: FloorPlan) => critical!.places?.some((place) => place.given && place.asked.overlookedBy !== undefined
  && critical!.stops.some((stop) => stop.given && stop.asked.who === place.asked.overlookedBy && place.offers.overlookedFrom.includes(stop.room))) === true;

describe.each(['goosemere', 'bearbridge', 'owlscar'])('a room that Fox looks down into, in the first castle of %s that has one', (id) => {
  let made: FloorPlan, dressed: DressedCastle, graph: NavGraph, plan: Plan;
  beforeAll(() => {
    // Without its mill, which has a stop of Dog's of its own.
    made = firstCastle(id, { crossings: 1, overlooks: 1, highBridges: 0, machine: 'none' }, isOverlooked);
  }, 60_000);
  beforeAll(() => { dressed = dressCastle(made); }, 60_000);
  beforeAll(() => {
    graph = buildNavGraph(dressed.storeys);
    plan = planFromAnswer(dressed, graph, { nearest: () => undefined, cast: () => undefined } as unknown as Parameters<typeof planFromAnswer>[2])!.plan;
  }, 60_000);
  const place = () => plan.places!.find(({ overlooked }) => overlooked)!;

  it('is two storeys high, and has a gallery with a door from a room of Fox’s a floor above', () => {
    const { room, floor, offers, overlooked } = place();
    expect(offers.high).toBe(2);
    expect(Math.min(...offers.squares)).toBeGreaterThanOrEqual(3);
    expect(made.rooms.find((one) => one.id === overlooked!.room)!.floor).toBe(floor + 1);
    const own = new Set(made.rooms.find((one) => one.id === overlooked!.room)!.cells);
    const gallery = made.walkways.find(({ over, kind, doors }) => kind === 'gallery' && over === room && doors.some(({ between: [inner] }) => own.has(inner)));
    expect(gallery?.floor).toBe(floor + 1);
  });

  it('is told in the plan, with the beat of Fox’s that ends up there', () => {
    const { who, beat, room } = place().overlooked!;
    expect(who).toBe('fox');
    expect([plan.beats[beat].who, plan.beats[beat].where.room]).toEqual(['fox', room]);
    expect(checkPlan(plan, dressed, graph)).toEqual([]);
  });

  it('is said to be wrong by the check, from any other room', () => {
    const wrong = { ...plan, places: [{ ...place(), overlooked: { ...place().overlooked!, room: 'nowhere' } }] };
    expect(checkPlan(wrong, dressed, graph)).toEqual([`the place ${place().id} is not looked down into from nowhere`]);
  });
});
