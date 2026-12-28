import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { buildNavGraph, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import type { Plan } from '../src/heist/plan';
import { heistRecipe, writeAsk } from '../src/heist/writeAsk';
import { createTopology } from '../src/topology/createTopology';
import { readRecipe, type RecipeRequest } from '../src/recipe/recipe';
import { firstCastle } from './helpers/firstCastle';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const asked = (seed: number, crossings: number) => writeAsk(seed, { crew: 4, rounds: 3, loot: 'chance', crossings });
const recipeOf = (id: string, seed: number, crossings: number): RecipeRequest => settle({ ...CASTLES.find((one) => one.id === id)!.recipe, grandFeature: 'none', crossings }, seed);

describe('a heist that asks for the crew to cross', () => {
  it('asks for none unless it is told to', () => expect(SEEDS.filter((seed) => asked(seed, 0).places)).toEqual([]));

  it('has Dog there first and another in a later beat, in most', () => {
    const first = SEEDS.map((seed) => {
      const { stops, places } = asked(seed, 1);
      const [one, other] = places![0].by;
      const at = (id: string) => stops.findIndex((stop) => stop.id === id);
      expect('at' in one).toBe(true);
      expect(at('at' in other ? other.at : other.to), `seed ${seed}`).toBeGreaterThan(at((one as { at: string }).at));
      return one.who;
    });
    // Fewer since a crossing is only on a way that the plan walks as it is given (#350): 176 of 200, where it was over 180.
    expect(first.filter((who) => who === 'dachshund').length).toBeGreaterThan(170);
  });

  it('leaves something to take in every round that was to have it, and never in a room that both stop in before the second of them', () => {
    for (const seed of SEEDS) {
      const { stops, places } = writeAsk(seed, { crew: 4, rounds: 3, loot: 'everyRound', crossings: 1 });
      const [first, second] = places![0].by;
      if ('at' in first && 'at' in second) expect(stops.find(({ id }) => id === first.at)!.thing, `seed ${seed}`).toBeUndefined();
      for (const round of [1, 2, 3]) expect(stops.some((stop) => stop.round === round && stop.thing), `seed ${seed}, round ${round}`).toBe(true);
    }
  });

  it('has the paths of the two side by side, with the room on one and a door to it from the other', () => {
    let shared = 0;
    for (const seed of SEEDS.slice(0, 40)) {
      const read = readRecipe(heistRecipe(recipeOf('owlscar', seed, 1), seed));
      if (!read.ok) throw new Error(read.refusals.join());
      const { crew, paths, places, connections } = createTopology(read.recipe, seed);
      const room = places.find(({ stop }) => stop?.squares);
      if (!room) continue;
      shared++;
      const [who, comer] = read.recipe.criticalRoute!.places![0].by.map((use) => crew!.find((one) => one.who === use.who)!.path);
      expect(paths[comer], `seed ${seed}`).toContain(room.id);
      const others = connections.flatMap(({ from: a, to: b }) => (a === room.id ? [b] : b === room.id ? [a] : []));
      expect(others.some((id) => paths[who].includes(id)), `seed ${seed}`).toBe(true);
    }
    expect(shared).toBeGreaterThan(30);
  });
});

describe('a crossing where somebody is sprung', () => {
  it('has no way through it that nobody walks: whoever is sprung goes on from the jail', () => {
    const wrong = SEEDS.flatMap((seed) => (['mouse', 'bat', 'dachshund'] as const).flatMap((frees) => {
      const { stops, places = [] } = writeAsk(seed, { crew: 3, rounds: 2, loot: 'everyRound', frees, crossings: 1 });
      const theirs = new Set(stops.filter(({ playedBy }) => playedBy).map(({ id }) => id));
      return places.flatMap(({ by }) => by).filter((use) => theirs.has('at' in use ? use.at : use.to)).map(() => `${seed} ${frees}`);
    }));
    expect(wrong).toEqual([]);
  });
});

/** Its crossing, which may not be its first place: Bearbridge's mill comes before it. */
const crossingOf = ({ critical }: FloorPlan) => critical!.places?.find(({ asked: { is } }) => is === 'crossing');

describe.each(['goosemere', 'bearbridge', 'owlscar', 'foxhall'])('a room where the crew cross, in the first castle of %s that has one', (id) => {
  let made: FloorPlan, dressed: DressedCastle, graph: NavGraph, plan: Plan;
  beforeAll(() => { made = firstCastle(id, { grandFeature: 'none', machine: 'none', crossings: 1 }, (own) => crossingOf(own)?.given === true); }, 60_000);
  beforeAll(() => { dressed = dressCastle(made); }, 60_000);
  beforeAll(() => {
    graph = buildNavGraph(dressed.storeys);
    plan = planFromAnswer(dressed, graph, { nearest: () => undefined, cast: () => undefined, surfaceBelow: () => undefined } as unknown as Parameters<typeof planFromAnswer>[2])!.plan;
  }, 60_000);

  it('is tilted squares, three by three or more, open to each other', () => {
    const place = crossingOf(made)!;
    if (!place.given) throw new Error(place.why);
    expect(place.rooms).toHaveLength(1);
    const [wide, long] = place.offers.squares;
    expect([[3, 3], [3, 4], [3, 5], [4, 4]]).toContainEqual([wide, long]);
    // And all of it is squares, but for a bay of three cells at the most.
    expect(place.offers.cells - wide * long).toBeLessThanOrEqual(3);
    expect(made.rooms.find((room) => room.id === place.rooms[0])!.cells).toHaveLength(place.offers.cells);
  });

  it('is come to by both of them, one after the other, in the plan’s own beats', () => {
    // Goosemere's cloister is a place of the heist's too, and no crossing.
    const crossings = plan.places!.filter(({ is }) => is === 'crossing');
    expect(crossings).toHaveLength(1);
    const [{ room, by }] = crossings;
    expect(by.map(({ who }) => who)).toEqual(crossingOf(made)!.asked.by.map(({ who }) => who));
    expect(by[1].beat).toBeGreaterThan(by[0].beat);
    for (const { beat } of by) expect(plan.beats[beat].route.path.some((node) => graph.room[node] === room)).toBe(true);
    expect(checkPlan(plan, dressed, graph)).toEqual([]);
  });

  it('is said to be wrong by the check, where a beat is not one that goes there', () => {
    const place = plan.places!.find(({ is }) => is === 'crossing')!;
    const elsewhere = plan.beats.findIndex(({ who, route }) => who !== place.by[0].who && !route.path.some((node) => graph.room[node] === place.room));
    const wrong = { ...plan, places: [{ ...place, by: [{ ...place.by[0], who: plan.beats[elsewhere].who, beat: elsewhere, endsThere: false }] }] };
    expect(checkPlan(wrong, dressed, graph)).toEqual([`beat ${elsewhere + 1} does not go to the place ${place.id}`]);
  });
});
