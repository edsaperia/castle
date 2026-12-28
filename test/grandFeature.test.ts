// A castle's grand feature, which its heist always goes through (docs/CRITICAL_ROUTE.md, *Grand features*; #213).
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed, CASTLES } from '../src/campaign/castles';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { propsOf } from '../src/castle/features';
import { settle } from '../src/castle/wish';
import type { HeistStop } from '../src/heist/ask';
import { hearthWall } from '../src/floorplan/floorPlan';
import { answerCritical } from '../src/floorplan/criticalAnswer';
import { createTopology } from '../src/topology/createTopology';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer, type ToldPlan } from '../src/heist/fromAnswer';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { nameRooms } from '../src/heist/places';
import { heistRecipe, writeAsk } from '../src/heist/writeAsk';
import { criticalRefusals } from '../src/recipe/criticalRoute';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { planInHooks } from './helpers/castleInHooks';
import { MOUSEHOLD_BEFORE } from './helpers/mouseholdBefore';

const houndsmoor = castleNamed('houndsmoor')!.recipe;
const recipeOf = (id: string, seed: number) => settle(castleNamed(id)!.recipe, seed);
const heistPlan = (id: string, seed: number) => planFor(recipeOf(id, seed), seed, true).plan;
/** Within a square wall, which needs no land first and is quicker to plan. */
const quick = (seed: number) => planFor(settle({ ...houndsmoor, curtainWall: 'square' }, seed), seed, true).plan;

describe('the heist of a castle with a feasting hall', () => {
  it('has one stop there, not high up, with something to take, at any seed', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const ask = heistRecipe(settle(houndsmoor, seed), seed).criticalRoute!;
      expect(criticalRefusals(ask), `seed ${seed}`).toEqual([]);
      const halls = ask.stops.filter(({ purpose }) => purpose === 'great hall') as HeistStop[];
      expect(halls, `seed ${seed}`).toHaveLength(1);
      const [{ id, who, where: { height }, sort, rank }] = halls;
      expect({ sort, rank }).toEqual({ sort: 'Salt cellar', rank: 'must' });
      expect(['ground', 'low']).toContain(height);
      expect(ask.places).toEqual([{ id: 'feature', is: 'great hall', by: [{ who, at: id }], where: { height }, least: { high: 2 }, rank: 'must' }]);
    }
  });

  it('keeps its jail, its crown and something to take in every round', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const stops = heistRecipe(settle(houndsmoor, seed), seed).criticalRoute!.stops as readonly HeistStop[];
      for (const purpose of ['dungeon', 'crown room']) expect(stops.filter((stop) => stop.purpose === purpose), `seed ${seed}, ${purpose}`).toHaveLength(1);
      for (const round of [1, 2]) expect(stops.some((stop) => stop.round === round && stop.thing), `seed ${seed}, round ${round}`).toBe(true);
    }
  });

  it.each([1, 2, 3, 4, 5, 7, 8, 9])('is built round it: a hall of 15 cells or more, two storeys high or three, that somebody goes to: seed %i', (seed) => {
    const plan = quick(seed);
    const stop = plan.critical!.stops.find(({ asked }) => asked.purpose === 'great hall')!;
    expect(stop.given).toBe(true);
    const hall = plan.rooms.find(({ id }) => stop.given && id === stop.room)!;
    expect(hall.kind).toBe('greatHall');
    expect(hall.cells.length).toBeGreaterThanOrEqual(15);
    expect([2, 3]).toContain(hall.floorsHigh);
    expect(plan.critical!.ways.some((way) => way.given && way.rooms.includes(hall.id))).toBe(true);
  });

  // Or where it asks for crossings, which are places too (#227), as the campaign's four large castles do (#350).
  it('is asked for only where a castle’s recipe names one, or crossings', () => {
    for (const { recipe } of CASTLES) {
      const places = heistRecipe(settle(recipe, 1), 1).criticalRoute!.places ?? [];
      // Bearbridge has its mill besides, which is a machine's room and no grand feature.
      expect(places.filter(({ is }) => is !== 'mill').length > 0).toBe((recipe.grandFeature ?? 'none') !== 'none' || (recipe.crossings ?? 0) > 0);
      expect(places.some(({ is }) => is === 'mill')).toBe(recipe.machine === 'mill');
    }
    expect(writeAsk(1, { crew: 4, rounds: 3 })).not.toHaveProperty('places');
  });
});

describe('the heist of a castle with a bell tower, or a cloister', () => {
  // In the cloister Mouse has the water to turn, and somebody comes there after her for what there is to take (#263).
  it.each([['belfry-crag', 'bell tower', 1], ['goosemere', 'cloister', 2]] as const)('has its stops there, and still something to take in every round, and its crown: %s', (id, purpose, many) => {
    const { recipe } = castleNamed(id)!;
    for (let seed = 1; seed <= 200; seed++) {
      const ask = heistRecipe(settle(recipe, seed), seed).criticalRoute!;
      const stops = ask.stops as readonly HeistStop[];
      expect(criticalRefusals(ask), `seed ${seed}`).toEqual([]);
      // With crossings, the feature may be a stop of two of the crew, one after the other (docs/CRITICAL_ROUTE.md).
      const most = { [purpose]: (recipe.crossings ?? 0) > 0 ? 2 : many, 'crown room': 1 };
      for (const one of [purpose, 'crown room']) {
        const there = stops.filter((stop) => stop.purpose === one).length;
        expect(there >= 1 && there <= most[one], `seed ${seed}, ${one}: ${there}`).toBe(true);
      }
      // Mouse turns the water in the cloister, and another comes after her for what there is to take (#263).
      const there = stops.filter((stop) => stop.purpose === purpose);
      if (many === 2) expect([there.length, there[0].who, there[0].thing, there[1].who === 'mouse'], `seed ${seed}`).toEqual([2, 'mouse', undefined, false]);
      if (recipe.frees) expect(stops.some((stop) => stop.purpose === 'dungeon'), `seed ${seed}`).toBe(true);
      for (let round = 1; round <= recipe.rounds!; round++) expect(stops.some((stop) => stop.round === round && stop.thing), `seed ${seed}, round ${round}`).toBe(true);
      // Something in the feature itself, and never what is in another room as well.
      // What there is to take there is the last one's, where two stop.
      const thing = stops.filter((stop) => stop.purpose === purpose && stop.thing).at(-1)?.thing;
      expect(thing, `seed ${seed}`).toBeDefined();
      expect(stops.filter((stop) => stop.thing === thing), `seed ${seed}, ${thing}`).toHaveLength(1);
    }
  });

  it('starts from the climbing tower’s wall-walk on the floor below it, not up another stair', () => {
    let changed = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { recipe } = castleNamed('goosemere')!;
      const first = (one: typeof recipe) => (heistRecipe(settle(one, seed), seed).criticalRoute!.stops as readonly HeistStop[]).find(({ who, wayIn }) => who === 'fox' && !wayIn)!.where.height;
      expect(first(recipe), `seed ${seed}`).not.toBe('high');
      if (first({ ...recipe, climbingTower: 'none' }) === 'high') changed++;
    }
    expect(changed).toBeGreaterThan(0);
  });

  it.each([1, 2, 3, 4, 5, 6])('is given the tower: nine cells, right through the top floor and four storeys over it, with nothing above: seed %i', (seed) => {
    const plan = heistPlan('belfry-crag', seed);
    const stop = plan.critical!.stops.find(({ asked }) => asked.purpose === 'bell tower')!;
    const tower = plan.rooms.find(({ id }) => stop.given && id === stop.room)!;
    expect(tower.cells).toHaveLength(9);
    expect(tower.rises).toBe(4);
    expect(tower.floor + tower.floorsHigh - 1).toBe(3);
  });

  describe.each([1, 2, 3, 4])('Goosemere, seed %i', (seed) => {
    let plan: FloorPlan;
    planInHooks(recipeOf('goosemere', seed), seed, true, (planned) => { plan = planned.plan; });
    it('is given the walk of its cloister', () => {
      const stop = plan.critical!.stops.find(({ asked }) => asked.purpose === 'cloister')!;
      expect(stop.given && stop.room).toBe(plan.cloisters[0].walk);
    });
  });

  it('is open from the tower’s floor to its ceiling, with three bells hanging in it, one over the other, and their ropes in reach', () => {
    const { plan, storeys, bells } = dressCastle(heistPlan('belfry-crag', 1));
    const tower = plan.rooms.find(({ rises }) => rises)!;
    for (let floor = 2; floor <= 7; floor++) for (const cell of tower.cells) expect(storeys.at(floor, cell)).toMatchObject({ id: tower.id });
    expect(bells!.room).toBe(tower.id);
    const heights = bells!.bells.map(({ at }) => at[2]);
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    // Over head height, and under the ceiling: 4 m and 28 m over the ground.
    for (const { at: [, , z], radius, rope } of bells!.bells) {
      expect(z - radius * 2).toBeGreaterThan(2 + 1.5);
      expect(z).toBeLessThan(14);
      expect(rope - 2).toBeCloseTo(0.75);
    }
  });
  it('has nothing up its tower but torches and its bells, so that they are seen from the floor', () => {
    // Seed 1 had banners across it, chandeliers under its bells, and shields and paintings up its walls.
    const dressed = dressCastle(heistPlan('belfry-crag', 1));
    const { storeys: { plan }, cloths, lamps } = dressed;
    const tower = plan.rooms.find(({ rises }) => rises)!;
    const over = (tower.floor - 1) * 2 + 2;
    expect(propsOf(dressed).flatMap(({ props }) => props.pieces).filter(({ room, at }) => room === tower.id && at[2] > over)).toEqual([]);
    expect(cloths.hung.filter(({ room, at }) => room === tower.id && at[2] > over)).toEqual([]);
    const own = lamps.filter(({ room }) => room === tower.id);
    expect(new Set(own.map(({ kind }) => kind))).toEqual(new Set(['Wall torch']));
    expect(own.length).toBeGreaterThanOrEqual(3);
  });

  describe.each([['belfry-crag', 'bell tower', 1], ['goosemere', 'cloister', 5], ['goosemere', 'cloister', 20]] as const)('%s, %s, seed %i', (id, purpose, seed) => {
    let dressed: DressedCastle;
    planInHooks(recipeOf(id, seed), seed, true, (planned) => { dressed = planned.dressed ?? dressCastle(planned.plan); });
    it('has what the heist asked for on a table there', () => {
    const stop = dressed.storeys.plan.critical!.stops.filter(({ asked }) => asked.purpose === purpose).at(-1)!;
    expect((stop.asked as HeistStop).thing).toBeDefined();
    expect(stop.given && nameRooms(dressed).get(stop.room)!.source?.kind).toBe((stop.asked as HeistStop).thing);
    });
  });

  it.each([1, 5, 8])('has the tower’s table across the floor from the door that one comes in by: seed %i', (seed) => {
    const plan = heistPlan('belfry-crag', seed);
    const { source, room } = [...nameRooms(dressCastle(plan)).values()].find(({ name }) => name === 'bell tower')!;
    const { stops, ways } = plan.critical!;
    const way = ways.find(({ asked }) => asked.to === stops.find((stop) => stop.given && stop.room === room)!.asked.id)!;
    const cellsOf = (id: string) => plan.rooms.find((one) => one.id === id)!.cells;
    const [before, own] = [cellsOf(way.given ? way.rooms.at(-2)! : ''), cellsOf(room)];
    const { edge: [[ax, ay], [bx, by]] } = plan.openings.find(({ floor, between }) => floor === 2 && between.some((cell) => own.includes(cell)) && between.some((cell) => before.includes(cell)))!;
    // It had stood 4 m from it, beside the door.
    expect(2 * Math.hypot(source!.at.x - (ax + bx) / 2, -source!.at.z - (ay + by) / 2)).toBeGreaterThan(8);
  });
});

describe.each([['belfry-crag', 6], ['houndsmoor', 2], ['goosemere', 1]].flatMap(([id, high]) => [1, 2, 3, 4].map((seed) => [id, seed, high] as [string, number, number])))('%s, seed %i', (id, seed, high) => {
  let plan: FloorPlan;
  planInHooks(recipeOf(id, seed), seed, true, (planned) => { plan = planned.plan; });
  it('answers that the feature is there, and how high it is', () => {
    const place = plan.critical!.places!.find(({ asked }) => asked.id === 'feature')!;
    if (!place.given) throw new Error(place.why);
    expect(place.offers.high).toBe(high);
  });
});

describe.each([['owlscar', 3, 5], ['foxhall', 5, 7]] as const)('the heist of a castle with an open stairwell: %s', (id, least, most) => {
  it('has somebody go up it or down between two of their own stops, and not whoever begins a later round, at any seed', () => {
    const { recipe } = castleNamed(id)!;
    for (let seed = 1; seed <= 100; seed++) {
      const ask = heistRecipe(settle(recipe, seed), seed).criticalRoute!;
      expect(criticalRefusals(ask), `seed ${seed}`).toEqual([]);
      const stops = ask.stops as readonly HeistStop[];
      const [{ is, by: [use], rank }] = ask.places!;
      if (!('from' in use)) throw new Error('nobody goes through it');
      expect([is, rank]).toEqual(['stairwell', 'must']);
      const own = stops.filter(({ who }) => who === use.who).map((stop) => stop.id);
      expect(own.indexOf(use.to), `seed ${seed}`).toBe(own.indexOf(use.from) + 1);
      // Whoever begins a later round goes on from where the last one ended, which may be anywhere.
      const { round } = stops.find((stop) => stop.id === use.to)!;
      if (round! > 1) expect(stops.find((stop) => stop.round === round)!.id, `seed ${seed}`).not.toBe(use.to);
      for (const one of [1, 2, 3]) expect(stops.some((stop) => stop.round === one && stop.thing), `seed ${seed}, round ${one}`).toBe(true);
    }
  });

  describe.each([1, 2, 3, 4, 5, 6])('seed %i', (seed) => {
    let plan: FloorPlan;
    planInHooks(recipeOf(id, seed), seed, true, (planned) => { plan = planned.plan; });
    it('has their way lead by every one of its landings', () => {
    const [place] = plan.critical!.places!;
    if (!place.given) throw new Error(place.why);
    const [well] = plan.stairwells;
    expect(well.to - well.from + 1).toBeGreaterThanOrEqual(least);
    expect(well.to - well.from + 1).toBeLessThanOrEqual(most);
    expect(place.rooms.map((room) => plan.rooms.find((one) => one.id === room)!.floor)).toEqual(Array.from({ length: well.to - well.from + 1 }, (_, i) => well.from + i));
    const [use] = place.asked.by;
    const way = plan.critical!.ways.find(({ asked }) => 'from' in use && asked.from === use.from && asked.to === use.to)!;
    expect(way.given && place.rooms.every((room) => way.rooms.includes(room))).toBe(true);
    expect(place.offers).toMatchObject({ cells: 9, squares: [3, 3], high: well.to - well.from + 1 });
    });
  });
});

it('Foxhall has its two great towers within its two rings, and its heist all its rooms', () => {
  const plan = heistPlan('foxhall', 5);
  expect(plan.towers).toHaveLength(2);
  expect(plan.critical!.stops.filter(({ given, asked }) => !given && !asked.wayIn)).toEqual([]);
});

it('says that a stairwell is not there for somebody whose way goes elsewhere', () => {
  const plan = heistPlan('foxhall', 5);
  const asked = plan.recipe.criticalRoute!;
  const [place] = asked.places!;
  const other = asked.ways.find((way) => plan.critical!.ways.some((one) => one.given && one.asked.from === way.from && one.asked.to === way.to && !(plan.critical!.places![0] as { rooms: string[] }).rooms.some((room) => one.rooms.includes(room))))!;
  const who = asked.stops.find(({ id }) => id === other.from)!.who;
  const wrong = { ...asked, places: [{ ...place, by: [{ who, from: other.from, to: other.to }] }] };
  expect(answerCritical(plan, wrong, createTopology(plan.recipe, plan.seed), new Map()).places![0]).toMatchObject({ given: false });
});

describe('the heist of a castle with a great kitchen', () => {
  const both = (seed: number) => {
    const plan = heistPlan('mousehold', seed);
    const roomOf = (purpose: string) => {
      const stop = plan.critical!.stops.find(({ asked }) => asked.purpose === purpose);
      return plan.rooms.find(({ id }) => stop?.given && id === stop.room)!;
    };
    return { plan, kitchen: roomOf('kitchen'), hall: roomOf('great hall') };
  };

  it('has a stop there on the ground floor, with the ewer to take, and one in its hall', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const ask = heistRecipe(settle(castleNamed('mousehold')!.recipe, seed), seed).criticalRoute!;
      expect(criticalRefusals(ask), `seed ${seed}`).toEqual([]);
      const stops = ask.stops as readonly HeistStop[];
      expect(stops.filter(({ purpose }) => purpose === 'kitchen').map(({ where: { height }, sort }) => [height, sort]), `seed ${seed}`).toEqual([['ground', 'Silver ewer']]);
      expect(stops.filter(({ purpose }) => purpose === 'great hall'), `seed ${seed}`).toHaveLength(1);
      expect(stops.filter(({ purpose }) => purpose === 'dungeon'), `seed ${seed}`).toHaveLength(1);
    }
  });

  it.each([1, 2, 3, 4, 5, 6])('has a kitchen of six cells or more, one storey high, and the hall over two of them at least: seed %i', (seed) => {
    const { plan, kitchen, hall } = both(seed);
    expect([kitchen.floor, kitchen.floorsHigh]).toEqual([1, 1]);
    expect(kitchen.cells.length).toBeGreaterThanOrEqual(6);
    expect([hall.floor, hall.floorsHigh]).toEqual([2, 2]);
    expect(hall.cells.filter((cell) => kitchen.cells.includes(cell)).length).toBeGreaterThanOrEqual(2);
    expect(plan.critical!.places![0]).toMatchObject({ given: true, rooms: [kitchen.id], asked: { is: 'great kitchen' } });
  });

  it.each([1, 3, 6])('names the walls that the two have, with no door in either, and keeps windows off the one for the hearth and its flue: seed %i', (seed) => {
    let asked = 0;
    const { plan, kitchen, hall } = both(seed);
    const [place] = plan.critical!.places!;
    const { room, walls } = (place as { under: { room: string; walls: { cell: string; beyond: string; isOutside: boolean }[] } }).under;
    expect(room).toBe(hall.id);
    expect(walls.length, `seed ${seed}`).toBeGreaterThan(0);
    for (const { cell, beyond, isOutside } of walls) {
      asked++;
      for (const one of [kitchen, hall]) expect([one.cells.includes(cell), one.cells.includes(beyond)]).toEqual([true, false]);
      for (const floor of [1, 2, 3]) expect(plan.openings.some((one) => one.floor === floor && one.between.includes(cell) && one.between.includes(beyond))).toBe(false);
      if (isOutside) for (const floor of [2, 3]) expect(plan.rooms.some((one) => !one.openToSky && floor >= one.floor && floor < one.floor + one.floorsHigh && one.cells.includes(beyond))).toBe(false);
    }
    const { wall } = hearthWall(plan)!;
    expect(wall, 'a wall for the flue').toBeDefined();
    if (!wall) return;
    const { windows, storeys } = dressCastle(plan);
    expect(windows.filter(({ room: own, cell, side }) => [kitchen.id, hall.id].includes(own) && cell === wall.cell && storeys.cells.get(cell)!.sides[side].beyond === wall.beyond), `seed ${seed}`).toEqual([]);
    expect(asked).toBeGreaterThan(0);
  });

  // In the first the hall's table can't be reached (with the dumb waiter in the hall it can), and in the others a way goes along every row of it and it has none.
  // The last is Mousehold as it is now.
  describe.each([[1, 'none', MOUSEHOLD_BEFORE], [7, 'spit', MOUSEHOLD_BEFORE], [8, 'spit', MOUSEHOLD_BEFORE], [1259, 'spit', castleNamed('mousehold')!.recipe]] as const)('whose hall has no place for the salt cellar: seed %i, machine %s', (seed, machine, recipe) => {
    let [dressed, graph, level, told] = [] as unknown as [DressedCastle, NavGraph, Level, ToldPlan];
    beforeAll(() => { dressed = dressCastle(planFor(settle({ ...recipe, machine }, seed), seed, true).plan); });
    beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); });
    beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); });
    beforeAll(() => { told = planFromAnswer(dressed, graph, level)!; });

    it('has it on another table of the kitchen, and the scene there, so that each round has something to take', () => {
      const kitchen = dressed.storeys.plan.rooms.find(({ purpose }) => purpose === 'kitchen')!;
      // What Mousehold has in their place.
      const stops = dressed.storeys.plan.critical!.stops.map(({ asked }) => asked as HeistStop);
      const things = told.plan.beats.flatMap(({ round, where, item }) => (item ? [{ round, room: where.room, kind: item.kind, at: item.at }] : []));
      const [salt, ewer] = ['Salt cellar', 'Silver ewer'].map((sort) => things.find((one) => one.kind === stops.find((stop) => stop.sort === sort)!.thing)!);
      expect([salt.round, salt.room]).toEqual([1, kitchen.id]);
      expect(ewer.room).toBe(kitchen.id);
      expect(Math.hypot(salt.at.x - ewer.at.x, salt.at.z - ewer.at.z)).toBeGreaterThan(0.3);
      expect(new Set(things.map(({ round }) => round))).toEqual(new Set([1, 2]));
      expect(checkPlan(told.plan, dressed, graph, level)).toEqual([]);
    });
  });

  it('has the ewer on the table with the most floor before it, of three that stand close together', () => {
    // Seed 2's had been on one with a table right before it, where nobody could reach it.
    const dressed = dressCastle(heistPlan('mousehold', 2));
    const { id } = dressed.storeys.plan.rooms.find(({ purpose }) => purpose === 'kitchen')!;
    const tables = propsOf(dressed).flatMap(({ props: { models, pieces } }) => pieces.filter((piece) => piece.room === id && models[piece.model].kind === 'Work table'));
    expect(tables.length).toBeGreaterThan(1);
    const { at } = nameRooms(dressed).get(id)!.source!;
    const own = tables.reduce((best, one) => (Math.hypot(one.at[0] - at.x, one.at[1] + at.z) < Math.hypot(best.at[0] - at.x, best.at[1] + at.z) ? one : best));
    // 80 cm out from its front no other table stands.
    const before = [own.at[0] + Math.cos(own.facing) * 0.8, own.at[1] + Math.sin(own.facing) * 0.8];
    for (const other of tables) if (other !== own) expect(Math.hypot(other.at[0] - before[0], other.at[1] - before[1])).toBeGreaterThan(0.5);
  });
});
