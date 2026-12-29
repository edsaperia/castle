// Short walks between the things that happen (docs/heist/short-walks.md), in the first castle of the campaign as its map
// opens it: three seeds that nobody chose.
import { LOOT } from '../src/heist/loot';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { onFoot } from '../src/floorplan/onFoot';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { middlesOf } from '../src/heist/between';
import { isKeptClear } from '../src/heist/games';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { withLinks } from '../src/heist/links';
import { clearOf, marksOf, nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { walksIn } from '../src/heist/shortWalks';
import { withScenes } from '../src/heist/watches';
import { heistRecipe } from '../src/heist/writeAsk';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { dressedInHooks } from './helpers/castleInHooks';

const recipeOf = (seed: number, shortWalks = 12) => settle({ ...castleNamed('mousehold')!.recipe, shortWalks }, seed);
/** Metres between two places of a graph. */
const apart = (graph: NavGraph, a: number, b: number) => 2 * Math.hypot(graph.x[a] - graph.x[b], graph.y[a] - graph.y[b]);

describe.each([1037, 1481, 2369])('a heist at Mousehold, seed %i', (seed) => {
  let castle: FloorPlan;
  let dressed: DressedCastle;
  let level: Level;
  let graph: NavGraph;
  let plan: Plan;
  beforeAll(() => { castle = planFor(recipeOf(seed), seed, true).plan; }, 60_000);
  beforeAll(() => { dressed = dressCastle(castle); }, 60_000);
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); }, 60_000);
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); }, 60_000);
  beforeAll(() => { plan = withScenes(planFromAnswer(dressed, graph, level)!.plan, dressed, level, nameRooms(dressed), graph); }, 60_000);

  const purposeOf = (id: string) => dressed.storeys.plan.rooms.find((room) => room.id === id)!.purpose;

  it('goes to the jail, and then the hall, the kitchen and the cheese, and can be carried out', () => {
    const things = plan.beats.filter(({ kind }) => kind !== 'walk');
    // Our mouse is freed first, and that is all of the first round (#161, X241).
    expect(things.map(({ kind, item }) => (item ? LOOT[item.kind]!.of : kind))).toEqual(['spring', 'mousehold', 'mousehold', 'mousehold']);
    expect(things.at(-1)!.item!.kind).toBe('Vintage cheese');
    expect(purposeOf(things[0].where.room)).toBe('nursery');
    expect(purposeOf(things[2].where.room)).toBe('kitchen');
    expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
  });

  it('has something on every walk of 50 m or more, and no more than 75 m from anything that happens to the next', () => {
    for (const beat of plan.beats) {
      const at = beat.game && middlesOf(beat, graph).find(({ room }) => room === beat.game!.room)!.at * 2;
      const long = beat.route.length * 2;
      // But the way to the jail, where our mouse is freed first: that round is only the jail (#161, X241).
      if (long >= 50 && !isKeptClear(dressed, beat)) expect(beat.game, beat.words).toBeDefined();
      for (const empty of at === undefined ? [long] : [at, long - at]) expect(empty, beat.words).toBeLessThanOrEqual(75);
    }
  });

  it('has a way out after the first round, no longer than the castle is wide and high: our mouse’s room is upstairs, and not by the passage under the wall', () => {
    const { route } = plan.waysOut!.find(({ round, who }) => round === 1 && who === 'fox')!;
    expect(route.length * 2).toBeLessThanOrEqual(110);
  });

  it('walks less than half of its ways a second time', () => {
    const walked = new Set<string>();
    let [all, again] = [0, 0];
    for (const { route: { path } } of plan.beats) {
      const steps = path.slice(1).map((id, i) => ({ key: [id, path[i]].sort((a, b) => a - b).join(), long: apart(graph, id, path[i]) }));
      for (const { key, long } of steps) { all += long; if (walked.has(key)) again += long; }
      for (const { key } of steps) walked.add(key);
    }
    expect(again / all).toBeLessThan(0.45);
  });

  it('begins a door away from its first room', () => {
    const [first] = plan.beats;
    expect(plan.starts![0].where.room).not.toBe(first.where.room);
    expect(first.route.path.length).toBeGreaterThan(3);
  });
});

describe.each([['houndsmoor', 1], ['belfry-crag', 12], ['owlscar', 1]] as const)('a heist of short walks in a larger castle, %s %i', (id, seed) => {
  let [dressed, level, graph, plan] = [] as unknown as [DressedCastle, Level, NavGraph, Plan];
  dressedInHooks(settle(castleNamed(id)!.recipe, seed), seed, true, (own) => { dressed = own; });
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); }, 60_000);
  let told: Plan;
  beforeAll(() => {
    const names = nameRooms(dressed);
    told = planFromAnswer(dressed, graph, level)!.plan;
    plan = withScenes(withLinks(told, { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, told.signs) }, dressed.doors, clearOf(dressed)), dressed, level, names, graph);
  }, 60_000);

  it('still has a scene past the guards, and a minigame on every way of 60 m or more', () => {
    expect(plan.beats.some(({ game }) => game?.watch)).toBe(true);
    for (const { route, game, words } of plan.beats) if (route.length * 2 >= 60) expect(game, words).toBeDefined();
  });
  it('has nobody sent further than 150 m for a link', () => {
    const before = new Set(told.beats.map(({ words }) => words));
    for (const { route, words } of plan.beats) if (!before.has(words)) expect(route.length * 2, words).toBeLessThanOrEqual(150);
  });
});

describe('the choice of a castle by its walks', () => {
  it('takes one that costs no more than the seed’s own', () => {
    const [own, chosen] = [0, 12].map((shortWalks) => planFor(recipeOf(1000, shortWalks), 1000, true).plan);
    expect(own.seed).toBe(1000);
    // The seed's own, with the heist that is asked for where walks are short.
    const { cost } = walksIn({ ...own, recipe: chosen.recipe });
    expect(walksIn(chosen).cost).toBeLessThan(cost);
  }, 30_000);

  it('counts a stop that is missing, and a jail with no way out from it', () => {
    const plan = planFor(recipeOf(1037), 1037, true).plan;
    const { cost, legs } = walksIn(plan);
    // In the order that they are played: our mouse first.
    expect(legs.map(({ to }) => to)).toEqual(['dungeon', 'great hall', 'kitchen', 'crown room']);
    const critical = plan.critical!;
    const withoutKitchen = { ...plan, critical: { ...critical, stops: critical.stops.map((stop) => (stop.asked.purpose === 'kitchen' ? { asked: stop.asked, given: false as const, why: '' } : stop)) } };
    expect(walksIn(withoutKitchen).cost).toBeGreaterThan(cost);
    // Of a dungeon, that is: nobody asks for a passage from a room upstairs.
    const kept = planFor({ ...recipeOf(1037), keptIn: 'dungeon' }, 1037, true).plan;
    expect(kept.critical!.waysOut.some(({ by }) => by === 'underneath')).toBe(true);
    expect(walksIn({ ...kept, critical: { ...kept.critical!, waysOut: kept.critical!.waysOut.filter(({ by }) => by !== 'underneath') } }).cost).toBeCloseTo(walksIn(kept).cost + 15);
  }, 30_000);
});

describe('how far it is on foot', () => {
  it('is the same both ways, and nothing within a room of one’s own', () => {
    const plan = planFor(recipeOf(1037), 1037, true).plan;
    const foot = onFoot(plan);
    const [a, b] = ['great hall', 'kitchen'].map((purpose) => foot.cellsOf(plan.rooms.find((room) => room.purpose === purpose)!.id));
    expect(foot.way(a, new Set(b))!.long).toBeCloseTo(foot.way(b, new Set(a))!.long);
    expect(foot.way(a, new Set(a))!.long).toBe(0);
    // Shut the hall itself in, and there is none.
    const round = new Set(plan.rooms.flatMap(({ id }) => foot.cellsOf(id)).filter((cell) => !a.includes(cell)));
    expect(foot.way(a, new Set(b.slice(0, 1)), new Set([...round].filter((cell) => cell !== b[0])))?.cells.length ?? 2).toBeLessThanOrEqual(2);
  }, 30_000);
});

describe('the ask of a heist of short walks', () => {
  it('has two stops in each round, the hall first and then the kitchen under it; any other is as it was', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const stops = heistRecipe(recipeOf(seed), seed).criticalRoute!.stops.filter(({ wayIn }) => !wayIn);
      expect(stops.map(({ purpose, round }) => `${round} ${purpose}`)).toEqual(['1 great hall', '1 dungeon', '2 kitchen', '2 crown room']);
    }
  });
});
