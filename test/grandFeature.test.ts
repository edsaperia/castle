// A castle's grand feature, which its heist always goes through (docs/CRITICAL_ROUTE.md, *Grand features*; #213).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { castleNamed, CASTLES } from '../src/campaign/castles';
import { castleSolids } from '../src/castle/createCastle';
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
import type { Furnishing } from '../src/castle/furnish';
import { castlesInHooks, eachInHooks, firstInHooks, inMost, type Made } from './helpers/firstCastle';

const houndsmoor = castleNamed('houndsmoor')!.recipe;

/** The plans of the first castles of each, planned once for all that is asked of them. */
const plans = {} as Record<string, readonly Made<FloorPlan>[]>;
for (const [id, count] of [['houndsmoor', 8], ['belfry-crag', 8], ['goosemere', 5], ['owlscar', 5], ['foxhall', 6], ['mousehold', 6]] as const) castlesInHooks(count, { id }, (all) => { plans[id] = all; });
/** The room of a stop with a purpose: undefined if the castle has none. */
function roomFor(plan: FloorPlan, purpose: string) {
  const stop = plan.critical!.stops.find(({ asked }) => asked.purpose === purpose);
  return plan.rooms.find(({ id }) => stop?.given && id === stop.room);
}

describe('the heist of a castle with a feasting hall', () => {
  it('has one stop there, not high up, with something to take, at any seed', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const ask = heistRecipe(settle(houndsmoor, seed), seed).criticalRoute!;
      expect(criticalRefusals(ask), `seed ${seed}`).toEqual([]);
      const halls = ask.stops.filter(({ purpose }) => purpose === 'great hall') as HeistStop[];
      expect(halls, `seed ${seed}`).toHaveLength(1);
      const [{ id, who, where: { height }, sort, rank }] = halls;
      expect({ sort, rank }).toEqual({ sort: 'Silver dog bowl', rank: 'must' });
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

  it('is built round it: a hall of 15 cells or more, two storeys high or three, that somebody goes to', () => {
    inMost(plans.houndsmoor, 6, (plan) => {
      const hall = roomFor(plan, 'great hall')!;
      expect(hall).toBeDefined();
      expect(hall.kind).toBe('greatHall');
      expect(hall.cells.length).toBeGreaterThanOrEqual(15);
      expect([2, 3]).toContain(hall.floorsHigh);
      expect(plan.critical!.ways.some((way) => way.given && way.rooms.includes(hall.id))).toBe(true);
    });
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

  it('is given the tower: nine cells, right through the top floor and four storeys over it, with nothing above', () => {
    inMost(plans['belfry-crag'], 4, (plan) => {
      const tower = roomFor(plan, 'bell tower')!;
      expect(tower).toBeDefined();
      expect([tower.cells.length, tower.rises, tower.floor + tower.floorsHigh - 1]).toEqual([9, 4, 3]);
    });
  });

  it('is given the walk of its cloister', () => {
    inMost(plans.goosemere, 4, (plan) => {
      expect(plan.cloisters).not.toHaveLength(0);
      expect(roomFor(plan, 'cloister')?.id).toBe(plan.cloisters[0].walk);
    });
  });

  describe('as three of them stand', () => {
    let towers: readonly DressedCastle[];
    firstInHooks({ what: 'a bell tower of nine cells', least: 3, among: 8, has: (seed) => {
      const { made: plan } = plans['belfry-crag'][seed - 1];
      return roomFor(plan, 'bell tower')?.cells.length === 9 ? dressCastle(plan) : undefined;
    } }, (_, __, all) => { towers = all; });
    const towerOf = ({ storeys: { plan } }: DressedCastle) => plan.rooms.find(({ rises }) => rises)!;

    it('is open from the tower’s floor to its ceiling, with three bells hanging in it, one over the other, and their ropes in reach', () => {
      for (const dressed of towers) {
        const { storeys, bells } = dressed;
        const tower = towerOf(dressed);
        for (let floor = 2; floor <= 7; floor++) for (const cell of tower.cells) expect(storeys.at(floor, cell)).toMatchObject({ id: tower.id });
        expect(bells!.room).toBe(tower.id);
        expect(bells!.bells).toHaveLength(3);
        const heights = bells!.bells.map(({ at }) => at[2]);
        expect(heights).toEqual([...heights].sort((a, b) => a - b));
        // Over head height, and under the ceiling: 4 m and 28 m over the ground.
        for (const { at: [, , z], radius, rope } of bells!.bells) {
          expect(z - radius * 2).toBeGreaterThan(2 + 1.5);
          expect(z).toBeLessThan(14);
          expect(rope - 2).toBeCloseTo(0.75);
        }
      }
    });

    // One had banners across it, chandeliers under its bells, and shields and paintings up its walls.
    it('has nothing up its tower but torches and its bells, so that they are seen from the floor', () => {
      for (const dressed of towers) {
        const { cloths, lamps } = dressed;
        const tower = towerOf(dressed);
        const over = (tower.floor - 1) * 2 + 2;
        expect(propsOf(dressed).flatMap(({ props }) => props.pieces).filter(({ room, at }) => room === tower.id && at[2] > over)).toEqual([]);
        expect(cloths.hung.filter(({ room, at }) => room === tower.id && at[2] > over)).toEqual([]);
        const own = lamps.filter(({ room }) => room === tower.id);
        expect(new Set(own.map(({ kind }) => kind))).toEqual(new Set(['Wall torch']));
        expect(own.length).toBeGreaterThanOrEqual(2);
      }
    });

    it('has what the heist asked for on a table there, across the floor from the door that one comes in by', () => {
      for (const dressed of towers) {
        const { storeys: { plan } } = dressed;
        const { stops, ways } = plan.critical!;
        const stop = stops.find(({ asked }) => asked.purpose === 'bell tower')!;
        const { source } = nameRooms(dressed).get(stop.given ? stop.room : '')!;
        expect(source!.kind).toBe((stop.asked as HeistStop).thing);
        const way = ways.find(({ asked }) => asked.to === stop.asked.id)!;
        const cellsOf = (id: string) => plan.rooms.find((one) => one.id === id)!.cells;
        const [before, own] = [cellsOf(way.given ? way.rooms.at(-2)! : ''), roomFor(plan, 'bell tower')!.cells];
        const { edge: [[ax, ay], [bx, by]] } = plan.openings.find(({ floor, between }) => floor === 2 && between.some((cell) => own.includes(cell)) && between.some((cell) => before.includes(cell)))!;
        // It had stood 4 m from it, beside the door.
        expect(2 * Math.hypot(source!.at.x - (ax + bx) / 2, -source!.at.z - (ay + by) / 2)).toBeGreaterThan(5);
      }
    });
  });

  describe('Goosemere’s', () => {
    let cloisters: readonly Made<DressedCastle>[];
    eachInHooks(3, () => plans.goosemere, dressCastle, (all) => { cloisters = all; });
    it('has what the heist asked for on a table in its walk', () => {
      inMost(cloisters, 2, (dressed) => {
        // The last one's there, for Mouse has only the water to turn.
        const stop = dressed.storeys.plan.critical!.stops.filter(({ asked }) => asked.purpose === 'cloister').at(-1)!;
        expect((stop.asked as HeistStop).thing).toBeDefined();
        expect(stop.given && nameRooms(dressed).get(stop.room)!.source?.kind).toBe((stop.asked as HeistStop).thing);
      });
    });
  });
});

it.each([['belfry-crag', 6, 4], ['houndsmoor', 2, 6], ['goosemere', 1, 4]] as const)('the castle answers that the feature is there, and how high it is: %s', (id, high, least) => {
  inMost(plans[id], least, (plan) => {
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

  it('has their way lead by every one of its landings', () => {
    // Within Foxhall's two rings of walls there is less space for a way past them all.
    inMost(plans[id], id === 'foxhall' ? 3 : 4, (plan) => {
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

it('Foxhall has its two great towers within its two rings, and some castle of the first ones has all the rooms of its heist besides', () => {
  inMost(plans.foxhall, 5, (plan) => expect(plan.towers).toHaveLength(2));
  inMost(plans.foxhall, 1, (plan) => expect(plan.critical!.stops.filter(({ given, asked }) => !given && !asked.wayIn)).toEqual([]));
});

it('says that a stairwell is not there for somebody whose way goes elsewhere', () => {
  const { made: plan } = plans.foxhall.find(({ made }) => made.critical!.places![0].given)!;
  const asked = plan.recipe.criticalRoute!;
  const [place] = asked.places!;
  const other = asked.ways.find((way) => plan.critical!.ways.some((one) => one.given && one.asked.from === way.from && one.asked.to === way.to && !(plan.critical!.places![0] as { rooms: string[] }).rooms.some((room) => one.rooms.includes(room))))!;
  const who = asked.stops.find(({ id }) => id === other.from)!.who;
  const wrong = { ...asked, places: [{ ...place, by: [{ who, from: other.from, to: other.to }] }] };
  expect(answerCritical(plan, wrong, createTopology(plan.recipe, plan.seed), new Map()).places![0]).toMatchObject({ given: false });
});

describe('the heist of a castle with a great kitchen', () => {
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

  it('has a kitchen of six cells or more, one storey high, and the hall over two of them at least', () => {
    inMost(plans.mousehold, 4, (plan) => {
      const [kitchen, hall] = [roomFor(plan, 'kitchen')!, roomFor(plan, 'great hall')!];
      expect([kitchen, hall]).not.toContain(undefined);
      expect([kitchen.floor, kitchen.floorsHigh]).toEqual([1, 1]);
      expect(kitchen.cells.length).toBeGreaterThanOrEqual(6);
      expect([hall.floor, hall.floorsHigh]).toEqual([2, 2]);
      expect(hall.cells.filter((cell) => kitchen.cells.includes(cell)).length).toBeGreaterThanOrEqual(2);
      expect(plan.critical!.places![0]).toMatchObject({ given: true, rooms: [kitchen.id], asked: { is: 'great kitchen' } });
    });
  });

  describe('as two of them stand', () => {
    let kitchens: readonly { plan: FloorPlan; dressed: DressedCastle; tables: readonly Furnishing[] }[];
    firstInHooks({ what: 'a wall for the hearth, and more than one table in the kitchen', least: 2, among: 6, has: (seed) => {
      const { made: plan } = plans.mousehold[seed - 1];
      if (!hearthWall(plan)?.wall) return undefined;
      const dressed = dressCastle(plan);
      const tables = propsOf(dressed).flatMap(({ props: { models, pieces } }) => pieces.filter((piece) => piece.room === roomFor(plan, 'kitchen')!.id && models[piece.model].kind === 'Work table'));
      return tables.length > 1 ? { plan, dressed, tables } : undefined;
    } }, (_, __, all) => { kitchens = all; });

    it('names the walls that the two have, with no door in either, and keeps windows off that one', () => {
      for (const { plan, dressed: { windows, storeys } } of kitchens) {
        const kitchen = roomFor(plan, 'kitchen')!;
        const [place] = plan.critical!.places!;
        const { room, walls } = (place as { under: { room: string; walls: { cell: string; beyond: string; isOutside: boolean }[] } }).under;
        // The hall right over it, which need not be the one that the heist stops in.
        const hall = plan.rooms.find(({ id }) => id === room)!;
        expect(hall.floor).toBe(2);
        const floors = Array.from({ length: hall.floorsHigh }, (_, i) => hall.floor + i);
        expect(hearthWall(plan)!.rooms).toEqual(expect.arrayContaining([kitchen.id, hall.id]));
        expect(walls.length).toBeGreaterThan(0);
        for (const { cell, beyond, isOutside } of walls) {
          for (const one of [kitchen, hall]) expect([one.cells.includes(cell), one.cells.includes(beyond)]).toEqual([true, false]);
          for (const floor of [1, ...floors]) expect(plan.openings.some((one) => one.floor === floor && one.between.includes(cell) && one.between.includes(beyond))).toBe(false);
          if (isOutside) for (const floor of floors) expect(plan.rooms.some((one) => !one.openToSky && floor >= one.floor && floor < one.floor + one.floorsHigh && one.cells.includes(beyond))).toBe(false);
        }
        const wall = hearthWall(plan)!.wall!;
        expect(windows.filter(({ room: own, cell, side }) => [kitchen.id, hall.id].includes(own) && cell === wall.cell && storeys.cells.get(cell)!.sides[side].beyond === wall.beyond)).toEqual([]);
      }
    });

    it('has the ewer on the table with the most floor before it, of those that stand close together', () => {
      for (const { plan, dressed, tables } of kitchens) {
        const { at } = nameRooms(dressed).get(roomFor(plan, 'kitchen')!.id)!.source!;
        const own = tables.reduce((best, one) => (Math.hypot(one.at[0] - at.x, one.at[1] + at.z) < Math.hypot(best.at[0] - at.x, best.at[1] + at.z) ? one : best));
        // 80 cm out from its front no other table stands: one had been on a table with another right before it, where nobody could reach it.
        const before = [own.at[0] + Math.cos(own.facing) * 0.8, own.at[1] + Math.sin(own.facing) * 0.8];
        for (const other of tables) if (other !== own) expect(Math.hypot(other.at[0] - before[0], other.at[1] - before[1])).toBeGreaterThan(0.5);
      }
    });
  });

  // In some a way goes along every row of the hall and it has no table, and in others nobody can reach it. Both are made so here, for they are rare.
  describe.each([['no table', () => []], ['a table that nobody can reach', (piece: Furnishing) => [{ ...piece, at: [piece.at[0] + 100, piece.at[1], piece.at[2]] as Furnishing['at'] }]]] as const)('whose hall has %s for the silver dog bowl', (_, moved) => {
    let { made, dressed, graph, level, told } = {} as { made: FloorPlan; dressed: DressedCastle; graph: NavGraph; level: Level; told: ToldPlan };
    firstInHooks({ what: 'the silver dog bowl in the hall as they stand', among: 6, has: (seed) => {
      const { made: own } = plans.mousehold[seed - 1];
      const castle = dressCastle(own);
      const hall = roomFor(own, 'great hall');
      // What Mousehold has in the silver dog bowl's place.
      const salt = own.critical?.stops.map(({ asked }) => asked as HeistStop).find(({ sort }) => sort === 'Silver dog bowl')?.thing;
      if (!hall || !salt || !roomFor(own, 'kitchen') || nameRooms(castle).get(hall.id)!.source?.kind !== salt) return undefined;
      const { furnishings } = castle;
      const bare = { ...castle, furnishings: { ...furnishings, pieces: furnishings.pieces.flatMap((piece): readonly Furnishing[] => (piece.room === hall.id ? moved(piece) : [piece])) } };
      const solid = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(castle)]);
      const nav = buildNavGraph(castle.storeys);
      while (!clearJoins(nav, solid)(1000));
      return { made: own, dressed: bare, graph: nav, level: solid, told: planFromAnswer(bare, nav, solid)! };
    } }, (found) => { ({ made, dressed, graph, level, told } = found); });

    it('has it on another table of the kitchen, and the scene there, so that the round after the jail has it', () => {
      const kitchen = roomFor(made, 'kitchen')!;
      // And in the ewer's.
      const stops = dressed.storeys.plan.critical!.stops.map(({ asked }) => asked as HeistStop);
      const things = told.plan.beats.flatMap(({ round, where, item }) => (item ? [{ round, room: where.room, kind: item.kind, at: item.at }] : []));
      const [salt, ewer] = ['Silver dog bowl', 'Silver ewer'].map((sort) => things.find((one) => one.kind === stops.find((stop) => stop.sort === sort)!.thing)!);
      // Mousehold frees our mouse first: that is all of the first round, which is won by leaving with her, and the hall's thing is the next round's (#161, X241).
      expect([salt.round, salt.room]).toEqual([2, kitchen.id]);
      expect(ewer.room).toBe(kitchen.id);
      expect(Math.hypot(salt.at.x - ewer.at.x, salt.at.z - ewer.at.z)).toBeGreaterThan(0.3);
      expect(new Set(things.map(({ round }) => round))).toEqual(new Set([2]));
      expect(told.plan.beats.filter(({ round }) => round === 1).some(({ friend }) => friend !== undefined)).toBe(true);
      expect(checkPlan(told.plan, dressed, graph, level)).toEqual([]);
    });
  });
});
