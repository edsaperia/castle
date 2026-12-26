import { describe, expect, it } from 'vitest';
import { canCross, createFloorPlan } from '../src/floorplan/createFloorPlan';
import { findCrossings } from '../src/floorplan/crossings';
import type { RecipeRequest } from '../src/recipe/recipe';
import { createTopology } from '../src/topology/createTopology';
import type { Topology } from '../src/topology/topology';
import { gather, roomAt, spotKey, walkable, walks } from './helpers/floorPlans';
import { countSeparatePaths } from './helpers/separatePaths';

/** Each recipe with the times each route may go down, from the fewest floors that allow it. */
const REQUESTS: RecipeRequest[] = [
  { descents: 1 }, { descents: 1, pathsToTopRoom: 1 }, { descents: 1, pathsToTopRoom: 2, floors: 5 }, { descents: 1, pathsToTopRoom: 5, floors: 6 },
  { descents: 2, floors: 5 }, { descents: 2, floors: 6, pathsToTopRoom: 1 }, { descents: 2, floors: 7, pathsToTopRoom: 2 }, { descents: 3, floors: 6, pathsToTopRoom: 2 },
  { descents: 3, floors: 8, pathsToTopRoom: 3 }, { descents: 3, floors: 12, pathsToTopRoom: 2 },
  { descents: 1, symmetry: 'mirror', pathsToTopRoom: 3 }, { descents: 2, symmetry: 'mirror', pathsToTopRoom: 2, floors: 6 }, { descents: 1, symmetry: 'axisMirror', pathsToTopRoom: 4 },
  { descents: 1, symmetry: 'halfTurn', pathsToTopRoom: 4 }, { descents: 2, symmetry: 'quarterTurn', pathsToTopRoom: 4, floors: 5 }, { descents: 1, symmetry: 'twoMirrors', pathsToTopRoom: 4, floors: 5 },
  { descents: 1, symmetry: 'halfTurn', symmetryDegree: 'routes', pathsToTopRoom: 2, floors: 5 }, { descents: 1, curtainWall: 'octagonal', floors: 5 },
  { descents: 1, stairwells: 1, floors: 6 }, { descents: 1, greatArches: 2, greatTowers: 1, roomSizes: 'large', floors: 5 },
];
const CASTLES = REQUESTS.map((request, seed) => ({ request, seed, topology: createTopology(request, seed), plan: createFloorPlan(request, seed) }));
type Castle = (typeof CASTLES)[number];

function every(check: (castle: Castle) => void, castles: Castle[] = CASTLES) {
  expect(castles.length).toBeGreaterThan(1);
  for (const castle of castles) {
    try {
      check(castle);
    } catch (error) {
      (error as Error).message = `${JSON.stringify(castle.request)}, seed ${castle.seed}: ${(error as Error).message}`;
      throw error;
    }
  }
}

/** The floor each step of a walk leaves, where it goes down. */
const dropsIn = (floors: number[]) => floors.flatMap((floor, i) => (i > 0 && floor < floors[i - 1] ? [floors[i - 1]] : []));
const floorsOf = ({ places, paths }: Topology) => {
  const floors = new Map(places.map(({ id, floor }) => [id, floor]));
  return paths.map((path) => path.map((id) => floors.get(id)!));
};

describe('a topology whose paths go down again', () => {
  const many = [1, 2, 3].flatMap((descents) => [4, 5, 6, 9, 12].filter((floors) => floors >= descents + 3).flatMap((floors) =>
    (['none', 'mirror', 'halfTurn', 'quarterTurn', 'twoMirrors'] as const).flatMap((symmetry) => [4, 8].flatMap((pathsToTopRoom) => [1, 2, 3].map((seed) => {
      const request: RecipeRequest = { descents, floors, symmetry, pathsToTopRoom };
      return { descents, floors, pathsToTopRoom, topology: createTopology(request, seed) };
    })))));

  it('has one that does it as often as asked, and none that does it more', () => {
    expect(many).toHaveLength(360);
    for (const { descents, topology } of many) expect(Math.max(...floorsOf(topology).map((floors) => dropsIn(floors).length))).toBe(descents);
  });

  it('goes down one floor at a time, from a different floor each time, never from the top or to the ground', () => {
    for (const { floors: count, topology } of many) {
      for (const floors of floorsOf(topology)) {
        for (const [i, floor] of floors.slice(1).entries()) expect(Math.abs(floor - floors[i])).toBeLessThanOrEqual(1);
        const from = dropsIn(floors);
        expect(new Set(from).size).toBe(from.length);
        for (const floor of from) expect(floor > 2 && floor < count).toBe(true);
      }
    }
  });

  it('has exactly the separate paths asked for, each a walk along its connections', () => {
    for (const { pathsToTopRoom, topology } of many) {
      const edges = topology.connections.map(({ from, to }) => [from, to] as const);
      expect(countSeparatePaths(edges, 'entrance', 'top-room')).toBe(pathsToTopRoom);
      const joined = new Set(edges.flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));
      for (const path of topology.paths) path.slice(1).forEach((id, i) => expect(joined.has(`${path[i]} ${id}`)).toBe(true));
      const floor = new Map(topology.places.map((place) => [place.id, place.floor]));
      for (const { from, to, kind } of topology.connections) expect(floor.get(to)! - floor.get(from)!).toBe(kind === 'climb' ? 1 : 0);
    }
  });

  it('goes down on no path that has an open stairwell', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const topology = createTopology({ descents: 2, stairwells: 2, floors: 6, pathsToTopRoom: 3 }, seed);
      const drops = floorsOf(topology).map((floors) => dropsIn(floors).length);
      expect(drops.slice().sort()).toEqual([0, 0, 2]);
      for (const { path } of topology.stairwells!) expect(drops[path]).toBe(0);
    }
  });
});

describe('a castle whose routes go down again', () => {
  it('has a route that does it as often as asked, by stairs, and none that does it more', () => {
    every(({ request, plan }) => {
      const stairs = new Set(plan.stairs.map(({ bottom, top }) => `${spotKey(top)} ${spotKey(bottom)}`));
      const drops = plan.routes.map((route) => route.flatMap((spot, i) => (i > 0 && spot.floor < route[i - 1].floor ? [`${spotKey(route[i - 1])} ${spotKey(spot)}`] : [])));
      expect(Math.max(...drops.map((of) => of.length))).toBe(request.descents);
      for (const drop of drops.flat()) expect(stairs.has(drop)).toBe(true);
    });
  });

  it('goes over the same floors as its topology says', () => {
    const turns = (floors: number[]) => floors.filter((floor, i) => floor !== floors[i - 1]);
    every(({ topology, plan }) => {
      expect(plan.routes.map((route) => turns(route.map(({ floor }) => floor)))).toEqual(floorsOf(topology).map(turns));
    });
  });

  it('still has exactly the separate routes asked for, which share nothing on the way, and every room can be reached', () => {
    every(({ plan }) => {
      const rooms = roomAt(plan);
      const isEnd = (key: string) => ['gateHall', 'topRoom'].includes(rooms.get(key)!.kind);
      const edges = walks(plan);
      expect(countSeparatePaths(gather(edges, (key) => (isEnd(key) ? rooms.get(key)!.kind : key)), 'gateHall', 'topRoom')).toBe(plan.recipe.pathsToTopRoom);
      const between = plan.routes.flatMap((route) => route.map(spotKey).filter((key) => !isEnd(key)));
      expect(new Set(between).size).toBe(between.length);
      const seen = walkable(edges, spotKey(plan.routes[0][0]));
      // Nobody stands in an open stairwell's storeys but on its landings and flights.
      expect(plan.rooms.filter(({ kind, floor, cells }) => kind !== 'stairwell' && !cells.some((cell) => seen.has(spotKey({ floor, cell }))))).toEqual([]);
    });
  });

  it('gives every place of the topology its room, and still has a crossing wherever one can be', () => {
    every(({ topology, plan }) => {
      const found = plan.rooms.flatMap(({ place, floor }) => (place ? [`${place} on ${floor}`] : [])).sort();
      expect(found).toEqual(topology.places.map(({ id, floor }) => `${id} on ${floor}`).sort());
      if (canCross(plan.recipe)) expect(findCrossings(plan).length).toBeGreaterThan(0);
    });
  });

  it('is symmetric where the recipe says so', () => {
    const images = {
      mirror: (u: number, v: number) => [v, u], axisMirror: (u: number, v: number) => [u, -v], halfTurn: (u: number, v: number) => [-u, -v],
      quarterTurn: (u: number, v: number) => [-v, u], twoMirrors: (u: number, v: number) => [-u, v],
    };
    every(({ plan }) => {
      const image = images[plan.recipe.symmetry as keyof typeof images];
      const move = (cell: string) => cell.replace(/(-?\d+),(-?\d+)/, (_, u, v) => image(Number(u), Number(v)).map((n) => n + 0).join(','));
      const walked = (of: (cell: string) => string) => plan.routes.map((route) => route.filter(({ floor }) => floor > 1 && floor < plan.recipe.floors).map(({ floor, cell }) => `${floor}/${of(cell)}`).join(' ')).sort();
      expect(walked(move)).toEqual(walked((cell) => cell));
    }, CASTLES.filter(({ request }) => request.symmetry));
  });

  it('is the same again from the same recipe and seed', () => {
    every(({ request, seed, plan }) => expect(createFloorPlan(request, seed)).toEqual(plan), CASTLES.filter((_, i) => i % 6 === 0));
  });

  it('never goes down by default', () => {
    for (const seed of [1, 2, 3, 4]) {
      for (const route of createFloorPlan({ floors: 6 }, seed).routes) expect(dropsIn(route.map(({ floor }) => floor))).toEqual([]);
    }
  });
});
