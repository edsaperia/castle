import { describe, expect, it } from 'vitest';
import { canCross, createFloorPlan } from '../src/floorplan/createFloorPlan';
import { findCrossings } from '../src/floorplan/crossings';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { completeCells } from '../src/grid/grid';
import type { RecipeRequest } from '../src/recipe/recipe';
import { createTopology } from '../src/topology/createTopology';
import { gather, roomAt, spotKey, spotsOf, walkable, walks } from './helpers/floorPlans';
import { countSeparatePaths } from './helpers/separatePaths';

/** Each grand thing by itself and several together, over the kinds of castle. */
const REQUESTS: RecipeRequest[] = [
  { greatArches: 1 }, { greatArches: 3, floors: 5 }, { greatArches: 5, floors: 7, pathsToTopRoom: 2 }, { greatArches: 2, floors: 6, symmetry: 'halfTurn', pathsToTopRoom: 4 },
  { greatArches: 2, floors: 5, symmetry: 'mirror', symmetryDegree: 'routes' }, { greatArches: 2, floors: 5, curtainWall: 'octagonal' },
  { greatTowers: 1 }, { greatTowers: 3, floors: 5, towerRise: 4 }, { greatTowers: 2, floors: 3, towerRise: 1 }, { greatTowers: 2, symmetry: 'halfTurn', pathsToTopRoom: 2 },
  { greatTowers: 4, floors: 5, symmetry: 'quarterTurn', pathsToTopRoom: 4 }, { greatTowers: 2, floors: 6, curtainWall: 'irregular' },
  { stairwells: 1 }, { stairwells: 2, floors: 6 }, { stairwells: 1, floors: 3 }, { stairwells: 1, floors: 9, pathsToTopRoom: 2 }, { stairwells: 2, floors: 5, symmetry: 'mirror', pathsToTopRoom: 4 },
  { stairwells: 2, floors: 5, symmetry: 'halfTurn', pathsToTopRoom: 4 },
  { roomSizes: 'large' }, { roomSizes: 'grand' }, { roomSizes: 'grand', floors: 6 }, { roomSizes: 'grand', floors: 6, symmetry: 'mirror' }, { roomSizes: 'grand', floors: 5, symmetry: 'halfTurn', pathsToTopRoom: 4 },
  { scales: 2, curtainWall: 'octagonal', floors: 5 }, { scales: 3, curtainWall: 'octagonal', floors: 5 }, { scales: 3, curtainWall: 'octagonal', symmetry: 'mirror' },
  { scales: 3, curtainWall: 'octagonal', symmetry: 'halfTurn', pathsToTopRoom: 4, floors: 5 }, { scales: 2, curtainWall: 'concentric', floors: 5 },
  { magic: 1, greatArches: 3, floors: 5 }, { magic: 1, greatArches: 2, floors: 7, pathsToTopRoom: 2 }, { magic: 2, stairwells: 1, floors: 5 }, { magic: 2, stairwells: 2, floors: 6 },
  { magic: 3, greatTowers: 2 }, { magic: 3, greatTowers: 1, floors: 6, towerRise: 3 }, { magic: 3, greatTowers: 2, symmetry: 'halfTurn', pathsToTopRoom: 2 },
  { greatArches: 2, greatTowers: 2, stairwells: 1, roomSizes: 'grand', floors: 6 }, { greatArches: 1, greatTowers: 1, stairwells: 1, roomSizes: 'large', floors: 5, magic: 3 },
];
const CASTLES = REQUESTS.map((request, seed) => ({ request, seed, plan: createFloorPlan(request, seed) }));
type Castle = (typeof CASTLES)[number];

function every(check: (plan: FloorPlan, castle: Castle) => void, castles: Castle[] = CASTLES) {
  expect(castles.length).toBeGreaterThan(1);
  for (const castle of castles) {
    try {
      check(castle.plan, castle);
    } catch (error) {
      (error as Error).message = `${JSON.stringify(castle.request)}, seed ${castle.seed}: ${(error as Error).message}`;
      throw error;
    }
  }
}
const asking = (property: keyof RecipeRequest) => CASTLES.filter(({ request }) => request[property]);
/** A cell's place in steps along the way in through the gate, and across it. */
const placeOf = (cell: string) => {
  const [u, v] = cell.split(':')[1].split(',').map(Number);
  return [(u + v) / 2, (v - u) / 2] as const;
};
const cellAt = (a: number, b: number) => `${(a - b) % 2 === 0 ? 'main' : 'gap'}:${a - b},${a + b}`;
const stepsApart = (one: string, other: string) => Math.abs(placeOf(one)[0] - placeOf(other)[0]) + Math.abs(placeOf(one)[1] - placeOf(other)[1]);
const solidIn = (plan: FloorPlan) => new Set(plan.floors.flatMap(({ floor, solid }) => solid.map((cell) => spotKey({ floor, cell }))));

describe('a castle that asks for nothing grand', () => {
  it('has none of it', () => {
    for (const symmetry of ['none', 'mirror', 'halfTurn'] as const) {
      const plan = createFloorPlan({ symmetry, pathsToTopRoom: 4 }, 2);
      expect([plan.arches, plan.towers, plan.stairwells, plan.scales]).toEqual([[], [], [], []]);
      expect(plan.floors).toHaveLength(4);
      // The only air is in the upper storeys of its halls.
      expect(new Set(plan.air.map(({ kind }) => kind))).toEqual(new Set(['overRoom']));
    }
  });
});

describe('open space inside the castle', () => {
  it('is listed once for each cell of each floor, and nothing is built in it but the room it belongs to', () => {
    every((plan) => {
      const keys = plan.air.map(spotKey);
      expect(new Set(keys).size).toBe(keys.length);
      const [rooms, solid] = [roomAt(plan), solidIn(plan)];
      for (const { kind, ...spot } of plan.air) {
        const room = rooms.get(spotKey(spot));
        expect(solid.has(spotKey(spot))).toBe(false);
        if (kind === 'overRoom') expect(room!.floor).toBeLessThan(spot.floor);
        else if (kind === 'stairwell') expect(room!.kind).toBe('stairwell');
        else expect(room).toBeUndefined();
      }
    });
  });

  it('includes every upper storey of every hall', () => {
    every((plan) => {
      const over = new Set(plan.air.filter(({ kind }) => kind === 'overRoom').map(spotKey));
      const halls = plan.rooms.filter(({ kind, floorsHigh }) => floorsHigh > 1 && !['stairTower', 'straightStair'].includes(kind));
      expect(over).toEqual(new Set(halls.flatMap((room) => spotsOf(room).filter((key) => !key.startsWith(`${room.floor}/`)))));
    });
  });
});

describe('what holds the castle up', () => {
  it('is something sound under every room and corridor over the ground, unless it is a bridge, an arch or magic', () => {
    every((plan) => {
      const [rooms, solid] = [roomAt(plan), solidIn(plan)];
      const carried = new Set([
        ...plan.arches.flatMap(({ cells, floor }) => cells.map((cell) => spotKey({ floor, cell }))),
        ...plan.towers.filter(({ standsOn }) => standsOn).flatMap(({ cells, from }) => cells.map((cell) => spotKey({ floor: from, cell }))),
        ...plan.stairwells.filter(({ isMagic }) => isMagic).flatMap(({ cells, from, to }) => cells.flatMap((cell) => Array.from({ length: to - from + 1 }, (_, i) => spotKey({ floor: from + i, cell })))),
      ]);
      const unheld = [...rooms].filter(([key, room]) => {
        const [floor, cell] = key.split('/');
        const below = spotKey({ floor: Number(floor) - 1, cell });
        // A junction in the middle of a bridge is a corridor of one cell, and part of the bridge.
        const isBridge = room.kind === 'bridge' || (room.kind === 'corridor' && room.place !== null && room.cells.length === 1);
        const isHeld = solid.has(below) || (rooms.has(below) && rooms.get(below)!.kind !== 'courtyard');
        return Number(floor) > 1 && !isBridge && !carried.has(key) && !isHeld;
      });
      expect(unheld.map(([key, { id }]) => `${id} at ${key}`)).toEqual([]);
    });
  });
});

describe('great arches', () => {
  const spans = (plan: FloorPlan) => plan.arches.filter(({ over }) => over !== 'hall');

  it('are as many as the recipe asks for, or enough more to be symmetric', () => {
    every((plan, { request }) => {
      expect(spans(plan).length).toBeGreaterThanOrEqual(request.greatArches!);
      const copies = { none: 1, mirror: 2, halfTurn: 2 }[(request.symmetry ?? 'none') as 'none'];
      expect(spans(plan)).toHaveLength(Math.ceil(request.greatArches! / copies) * copies);
    }, asking('greatArches'));
  });

  it('carry at least two rooms over at least a floor of open space, on a block of cells that is whole', () => {
    every((plan) => {
      const [rooms, under] = [roomAt(plan), new Set(plan.air.filter(({ kind }) => kind === 'underArch').map(spotKey))];
      for (const { cells, floor, rooms: names, length } of spans(plan)) {
        expect(floor).toBeGreaterThanOrEqual(3);
        expect(new Set(names).size).toBeGreaterThanOrEqual(2);
        for (const cell of cells) {
          expect(names).toContain(rooms.get(spotKey({ floor, cell }))!.id);
          expect(under.has(spotKey({ floor: floor - 1, cell }))).toBe(true);
        }
        const places = cells.map(placeOf);
        const sides = [0, 1].map((axis) => Math.max(...places.map((place) => place[axis])) - Math.min(...places.map((place) => place[axis])) + 1);
        expect(sides[0] * sides[1]).toBe(cells.length);
        expect(sides).toContain(length);
        expect(Math.min(...sides)).toBeGreaterThanOrEqual(2);
      }
    }, asking('greatArches'));
  });

  it('end on something built from the ground up, on both sides', () => {
    every((plan) => {
      const [rooms, solid] = [roomAt(plan), solidIn(plan)];
      const isBuilt = (floor: number, cell: string) => solid.has(spotKey({ floor, cell })) || (rooms.has(spotKey({ floor, cell })) && !rooms.get(spotKey({ floor, cell }))!.openToSky);
      for (const { cells, floor, length } of spans(plan)) {
        const places = cells.map(placeOf);
        const [low, high] = [0, 1].map((axis) => places.map((place) => place[axis])).map((all) => [Math.min(...all), Math.max(...all)]).reduce((ends, [least, most]) => [[...ends[0], least], [...ends[1], most]], [[], []] as number[][]);
        const held = [0, 1].some((along) => {
          if (high[along] - low[along] + 1 !== length) return false;
          const across = 1 - along;
          return [low[along] - 1, high[along] + 1].every((end) => Array.from({ length: high[across] - low[across] + 1 }, (_, i) => low[across] + i).every((aside) => {
            const cell = along === 0 ? cellAt(end, aside) : cellAt(aside, end);
            return Array.from({ length: floor - 1 }, (_, i) => i + 1).every((on) => isBuilt(on, cell));
          }));
        });
        expect(held).toBe(true);
      }
    }, asking('greatArches'));
  });

  it('are no longer than three cells between piers without magic, with a pier at each side of every joint', () => {
    let joints = 0;
    every((plan) => {
      for (const { length, bays, piers, floor, isMagic, over } of plan.arches) {
        expect(isMagic).toBe(false);
        expect(length / bays).toBeLessThanOrEqual(3);
        if (over !== 'hall') {
          expect(piers.length).toBeGreaterThanOrEqual(2 * (bays - 1));
          joints += bays - 1;
        } else if (length > 3) {
          expect(piers.length).toBeGreaterThan(0);
        }
        for (const pier of piers) {
          expect(pier.to).toBe(floor);
          expect(pier.from).toBeLessThan(floor);
        }
      }
    }, CASTLES.filter(({ request }) => !request.magic));
    expect(joints).toBeGreaterThan(5);
  });

  it('need no piers by magic, and then reach further', () => {
    every((plan) => {
      expect(spans(plan).every(({ isMagic, bays, piers }) => isMagic && bays === 1 && piers.length === 0)).toBe(true);
      expect(Math.max(...spans(plan).map(({ length }) => length))).toBeGreaterThan(3);
    }, asking('greatArches').filter(({ request }) => request.magic === 1));
  });
});

describe('great towers', () => {
  it('are as many as asked for, of several cells each, over the rest of the castle by no more than the recipe says', () => {
    every((plan, { request }) => {
      const main = plan.towers.filter(({ standsOn }) => !standsOn);
      const copies = { none: 1, halfTurn: 2, quarterTurn: 4 }[(request.symmetry ?? 'none') as 'none'];
      expect(main).toHaveLength(Math.ceil(request.greatTowers! / copies) * copies);
      const rise = request.towerRise ?? 2;
      for (const { cells, from, to } of main) {
        expect(cells.length).toBeGreaterThanOrEqual(4);
        expect(from).toBe(1);
        expect(to).toBeGreaterThan(plan.recipe.floors);
        expect(to).toBeLessThanOrEqual(plan.recipe.floors + rise);
      }
      expect(plan.crown.floor).toBe(plan.recipe.floors);
      expect(plan.floors.length).toBeGreaterThan(plan.recipe.floors);
    }, asking('greatTowers'));
  });

  it('have a room to walk to on every storey, and no route through them', () => {
    every((plan) => {
      const [rooms, found] = [roomAt(plan), walkable(walks(plan), spotKey(plan.gate))];
      const routes = new Set(plan.routes.flat().map(spotKey));
      for (const { cells, from, to } of plan.towers) {
        for (let floor = from; floor <= to; floor++) {
          const spots = cells.map((cell) => spotKey({ floor, cell }));
          expect(spots.some((key) => rooms.has(key) && found.has(key))).toBe(true);
          expect(spots.filter((key) => routes.has(key))).toEqual([]);
        }
      }
    }, asking('greatTowers'));
  });

  it('have solid turrets a storey higher on their corners', () => {
    let turrets = 0;
    every((plan) => {
      const solid = solidIn(plan);
      for (const tower of plan.towers) {
        for (const cell of tower.turrets) expect(tower.cells.includes(cell) && solid.has(spotKey({ floor: tower.to + 1, cell }))).toBe(true);
        turrets += tower.turrets.length;
      }
    }, asking('greatTowers'));
    expect(turrets).toBeGreaterThan(8);
  });

  it('stand on each other only by magic, on a stem of four cells with open air round it', () => {
    every((plan, { request }) => {
      const upper = plan.towers.filter(({ standsOn }) => standsOn);
      expect(upper.length).toBe((request.magic ?? 0) >= 3 ? plan.towers.length / 2 : 0);
      const air = new Set(plan.air.filter(({ kind }) => kind === 'underTower').map(spotKey));
      for (const { cells, from, to, stem, standsOn } of upper) {
        const lower = plan.towers.find(({ id }) => id === standsOn)!;
        expect([from, to]).toEqual([lower.to + 2, lower.to + 3]);
        expect([cells.length, stem.length]).toEqual([9, 4]);
        expect(stem.every((cell) => cells.includes(cell) && lower.cells.includes(cell))).toBe(true);
        expect(cells.filter((cell) => air.has(spotKey({ floor: from - 1, cell })))).toHaveLength(5);
      }
    }, asking('greatTowers'));
  });
});

describe('open stairwells', () => {
  it('are paths’ own ways up: on the floors between its ends, such a path has one place, the landing', () => {
    every((plan, { seed }) => {
      const { stairwells = [], paths, places } = createTopology(plan.recipe, seed);
      expect(stairwells.length).toBeGreaterThan(0);
      const floors = new Map(places.map(({ id, floor }) => [id, floor]));
      for (const { path, from, to } of stairwells) {
        expect(to - from).toBeGreaterThanOrEqual(2);
        for (let floor = from + 1; floor < to; floor++) expect(paths[path].filter((id) => floors.get(id) === floor)).toHaveLength(1);
      }
    }, asking('stairwells'));
  });

  it('are three cells by three, at least three floors high, and as many as asked for', () => {
    every((plan, { request }) => {
      expect(plan.stairwells.length).toBeGreaterThanOrEqual(request.stairwells!);
      for (const { cells, from, to, landings } of plan.stairwells) {
        expect(new Set(cells).size).toBe(9);
        const places = cells.map(placeOf);
        for (const axis of [0, 1]) expect(Math.max(...places.map((place) => place[axis])) - Math.min(...places.map((place) => place[axis]))).toBe(2);
        expect(to - from).toBeGreaterThanOrEqual(2);
        expect(landings).toHaveLength(to - from + 1);
        // Landings are at opposite corners by turns.
        landings.slice(1).forEach((landing, i) => expect(stepsApart(landing, landings[i])).toBe(4));
      }
    }, asking('stairwells'));
  });

  it('have a flight from each landing to the next, over the three cells between, and air up the middle', () => {
    every((plan) => {
      const air = new Set(plan.air.filter(({ kind }) => kind === 'stairwell').map(spotKey));
      for (const { cells, from, to, landings } of plan.stairwells) {
        for (let floor = from; floor < to; floor++) {
          const flights = plan.stairs.filter(({ kind, bottom }) => kind === 'flight' && bottom.floor === floor && bottom.cell === landings[floor - from]);
          expect(flights).toHaveLength(1);
          const [{ top, over }] = flights;
          expect(top).toEqual({ floor: floor + 1, cell: landings[floor + 1 - from] });
          const way = [landings[floor - from], ...over!, top.cell];
          expect(way).toHaveLength(5);
          way.slice(1).forEach((cell, i) => expect(stepsApart(cell, way[i])).toBe(1));
          expect(way.every((cell) => cells.includes(cell))).toBe(true);
        }
        const middle = cells.find((cell) => cells.every((other) => stepsApart(cell, other) <= 2))!;
        for (let floor = from + 1; floor <= to; floor++) expect(air.has(spotKey({ floor, cell: middle }))).toBe(true);
      }
    }, asking('stairwells'));
  });

  it('are climbed by a route from end to end', () => {
    every((plan) => {
      for (const { from, to, landings } of plan.stairwells) {
        const wanted = Array.from({ length: to - from + 1 }, (_, i) => spotKey({ floor: from + i, cell: landings[i] }));
        expect(plan.routes.some((route) => wanted.every((key) => route.map(spotKey).includes(key)))).toBe(true);
      }
    }, asking('stairwells'));
  });

  it('stand in the open only by magic', () => {
    every((plan, { request }) => {
      if ((request.magic ?? 0) < 2) expect(plan.stairwells.some(({ isMagic }) => isMagic)).toBe(false);
    }, asking('stairwells'));
    expect(asking('stairwells').some(({ plan }) => plan.stairwells.some(({ isMagic }) => isMagic))).toBe(true);
  });
});

describe('room sizes', () => {
  /** How many cells the castle's own rooms have, and the tallest hall, for each setting. */
  const measure = (roomSizes: 'usual' | 'large' | 'grand') => [1, 2, 3, 4, 5].map((seed) => {
    const plan = createFloorPlan({ roomSizes, floors: 6 }, seed);
    const own = plan.rooms.filter(({ kind }) => ['chamber', 'greatHall'].includes(kind));
    return { mean: own.reduce((sum, { cells }) => sum + cells.length, 0) / own.length, count: own.length, own };
  });
  const [usual, large, grand] = [measure('usual'), measure('large'), measure('grand')];

  it('make rooms fewer and larger, step by step', () => {
    const mean = (all: typeof usual, of: 'mean' | 'count') => all.reduce((sum, one) => sum + one[of], 0) / all.length;
    expect(mean(large, 'mean')).toBeGreaterThan(1.15 * mean(usual, 'mean'));
    expect(mean(grand, 'mean')).toBeGreaterThan(1.05 * mean(large, 'mean'));
    expect(mean(large, 'count')).toBeLessThan(mean(usual, 'count'));
    expect(mean(grand, 'count')).toBeLessThan(mean(large, 'count'));
  });

  it('bring halls three or four floors high, of fifteen cells or more', () => {
    for (const { own } of grand) expect(own.some(({ floorsHigh, cells }) => floorsHigh >= 3 && cells.length >= 9)).toBe(true);
    expect(grand.some(({ own }) => own.some(({ floorsHigh, cells }) => floorsHigh >= 3 && cells.length >= 15))).toBe(true);
    expect(Math.max(...usual.flatMap(({ own }) => own.map(({ floorsHigh }) => floorsHigh)))).toBe(2);
  });

  it('bring rooms that are not rectangles', () => {
    const isOdd = (cells: readonly string[]) => {
      const places = cells.map(placeOf);
      const [deep, wide] = [0, 1].map((axis) => Math.max(...places.map((place) => place[axis])) - Math.min(...places.map((place) => place[axis])) + 1);
      return deep * wide > cells.length;
    };
    const odd = (all: typeof usual) => all.flatMap(({ own }) => own).filter(({ cells }) => cells.length >= 5 && isOdd(cells)).length;
    // The usual castle has none but the cross under its top room, once on each floor at most.
    expect(odd(usual)).toBeLessThanOrEqual(5 * 5);
    expect(odd(large)).toBeGreaterThan(50);
    expect(odd(grand)).toBeGreaterThan(50);
  });
});

describe('one shape at several scales', () => {
  it('has every turret on something: rooms or stone right under it', () => {
    // Castles whose turrets hung in the air where the rooms under them could not be reached.
    for (const [scales, floors, seed] of [[3, 4, 9], [2, 5, 58], [3, 7, 111]]) {
      const plan = createFloorPlan({ scales, floors, curtainWall: 'octagonal', roomSizes: 'grand', pathsToTopRoom: 2 }, seed);
      const filled = new Set([...solidIn(plan), ...plan.rooms.flatMap(spotsOf)]);
      for (const cell of plan.scales.slice(1).flatMap(({ corners }) => corners)) {
        const top = Math.max(...plan.floors.filter(({ solid }) => solid.includes(cell)).map(({ floor }) => floor));
        expect(top).toBeGreaterThan(floors);
        for (let floor = 1; floor < top; floor++) expect(filled.has(spotKey({ floor, cell }))).toBe(true);
      }
    }
  });

  it('is an octagon of cells 12, then 5, then 2 cells out, smaller each time by about 1 + √2', () => {
    every((plan, { request }) => {
      const sizes = plan.scales.map(({ what, size }) => `${what} ${size}`);
      expect(new Set(sizes)).toEqual(new Set(['wall 12', 'keep 5', 'tower 2'].slice(0, request.scales)));
      // Counted by hand: a square of 25, 11 or 5 cells, less a stepped triangle at each corner.
      const cells = { 12: 625 - 4 * 28, 5: 121 - 4 * 6, 2: 25 - 4 * 1 };
      for (const shape of plan.scales) {
        expect(shape.cells).toHaveLength(cells[shape.size as 12 | 5 | 2]);
        // It is really there: a cell of every one of them holds something, but for the open courts.
        expect(new Set(shape.corners).size).toBe(8);
        const reach = shape.corners.map((cell) => {
          const [u, v] = cell.split(':')[1].split(',').map(Number);
          const H = (1 + Math.SQRT2) / 2;
          return Math.hypot(u * H - shape.centre[0], v * H - shape.centre[1]) / shape.size;
        });
        // Its corners stand all alike: 1.08 to 1.12 times as far out as its straight sides, and √5 ⁄ 2 for the smallest.
        for (const one of reach) expect(one / (1 + Math.SQRT1_2)).toBeCloseTo({ 12: 13 / 12, 5: Math.sqrt(29) / 5, 2: Math.sqrt(5) / 2 }[shape.size as 12]!, 9);
      }
    }, asking('scales').filter(({ request }) => request.curtainWall === 'octagonal'));
    for (const [large, small] of [[12, 5], [5, 2]]) expect(Math.abs(large / small / (1 + Math.SQRT2) - 1)).toBeLessThan(0.04);
  });

  it('has at each scale a body of its own height, with an octagon turret over each of its eight corners', () => {
    every((plan) => {
      const shapes = new Map(completeCells(plan.floors[0].cuts).map(({ id, shape }) => [id, shape]));
      const [rooms, solid] = [roomAt(plan), solidIn(plan)];
      const top = (cell: string) => Math.max(0, ...plan.floors.map(({ floor }) => floor).filter((floor) => solid.has(spotKey({ floor, cell })) || (rooms.has(spotKey({ floor, cell })) && !rooms.get(spotKey({ floor, cell }))!.openToSky)));
      for (const { what, corners, cells } of plan.scales) {
        expect(corners.map((cell) => shapes.get(cell))).toEqual(Array(8).fill('octagon'));
        if (what === 'wall') {
          // The wall's towers are roofed rooms where the walk between them is open.
          for (const corner of corners) expect(top(corner)).toBeGreaterThan(1);
          continue;
        }
        const body = what === 'keep' ? plan.recipe.floors : plan.towers.find((tower) => tower.cells.includes(cells[0]))!.to;
        expect(corners.map(top)).toEqual(Array(8).fill(body + 1));
        // Nothing else of it is higher than the body, but a great tower that stands close.
        expect(cells.filter((cell) => !corners.includes(cell) && top(cell) > body)).toEqual([]);
      }
    }, asking('scales'));
  });
});

describe('a grand castle is still a castle', () => {
  it('has every room within reach of the gate', () => {
    every((plan) => {
      const found = walkable(walks(plan), spotKey(plan.gate));
      // Nobody stands in an open stairwell's storeys but on its landings and flights.
      const unreached = plan.rooms.filter((room) => room.kind !== 'stairwell' && !room.cells.some((cell) => found.has(spotKey({ floor: room.floor, cell }))));
      expect(unreached.map(({ id }) => id)).toEqual([]);
    });
  });

  it('gives every cell of a floor to one thing only, all of it inside the footprint', () => {
    every((plan) => {
      const taken = [...plan.rooms.flatMap(spotsOf), ...solidIn(plan)];
      expect(new Set(taken).size).toBe(taken.length);
      const cells = new Map(completeCells(plan.floors[0].cuts).map((cell) => [cell.id, cell]));
      const used = [...new Set(taken.map((key) => key.split('/')[1]))];
      expect(Math.max(...used.flatMap((cell) => cells.get(cell)!.outline.map(([x, y]) => Math.hypot(x, y))))).toBeLessThanOrEqual(24);
    });
  });

  it('has exactly the separate routes asked for, sharing nothing between the halls', () => {
    every((plan) => {
      const rooms = roomAt(plan);
      const isEnd = (key: string) => ['gateHall', 'topRoom'].includes(rooms.get(key)!.kind);
      expect(countSeparatePaths(gather(walks(plan), (key) => (isEnd(key) ? rooms.get(key)!.kind : key)), 'gateHall', 'topRoom')).toBe(plan.recipe.pathsToTopRoom);
      const between = plan.routes.flatMap((route) => route.map(spotKey).filter((key) => !isEnd(key)));
      expect(new Set(between).size).toBe(between.length);
    });
  });

  it('has a crossing wherever one can be, and a court', () => {
    every((plan) => {
      if (canCross(plan.recipe)) expect(findCrossings(plan).length).toBeGreaterThan(0);
      expect(plan.rooms.some(({ kind }) => kind === 'courtyard')).toBe(true);
    });
  });

  it('is symmetric where the recipe says so, its grand things too', () => {
    const images = { mirror: (u: number, v: number) => [v, u], halfTurn: (u: number, v: number) => [-u, -v], quarterTurn: (u: number, v: number) => [-v, u] };
    every((plan) => {
      const image = images[plan.recipe.symmetry as keyof typeof images];
      const move = (cell: string) => cell.replace(/(-?\d+),(-?\d+)/, (_, u, v) => image(Number(u), Number(v)).map((n) => n + 0).join(','));
      const groups = (of: (cell: string) => string) => [
        ...plan.arches.filter(({ over }) => over !== 'hall').map(({ cells, floor }) => `arch ${floor} ${cells.map(of).sort().join(' ')}`),
        ...plan.towers.map(({ cells, to }) => `tower ${to} ${cells.map(of).sort().join(' ')}`),
        ...plan.stairwells.map(({ cells, from, to }) => `stairwell ${from} ${to} ${cells.map(of).sort().join(' ')}`),
        ...(plan.recipe.symmetryDegree === 'full' ? plan.rooms.map(({ kind, floor, cells }) => `${kind} ${floor} ${cells.map(of).sort().join(' ')}`) : []),
      ].sort();
      expect(groups(move)).toEqual(groups((cell) => cell));
    }, asking('symmetry'));
  });

  it('is the same again from the same recipe and seed', () => {
    every((plan, { request, seed }) => expect(createFloorPlan(request, seed)).toEqual(plan), CASTLES.filter((_, i) => i % 5 === 0));
  });

  it('is refused in good time, saying what to ask less of, when there is no space', () => {
    expect(() => createFloorPlan({ greatTowers: 8, greatArches: 8, floors: 4, pathsToTopRoom: 8 }, 1, { searches: 400 })).toThrow(
      'No floor plan was found for this recipe with seed 1. Try another seed, or fewer paths or other destination rooms, or fewer great towers, stairwells, arches or times to go down.');
  });
});
