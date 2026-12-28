import { describe, expect, it } from 'vitest';
import { DEFAULT_RECIPE, type CastleRecipe, type Symmetry } from '../src/recipe/recipe';
import { createTopology } from '../src/topology/createTopology';
import type { Topology } from '../src/topology/topology';
import { countSeparatePaths, reachable, type Edges } from './helpers/separatePaths';
import { expectTime, slownessNow } from './helpers/pace';

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Every recipe the generator accepts: 11 floor counts × 25 room counts × 8 path counts × 2 symmetries. */
const RECIPES: CastleRecipe[] = range(2, 12).flatMap((floors) =>
  range(0, 24).flatMap((otherDestinationRooms) =>
    range(1, 8).flatMap((pathsToTopRoom) =>
      (['none', 'mirror'] satisfies Symmetry[]).map((symmetry) => ({ ...DEFAULT_RECIPE, floors, otherDestinationRooms, pathsToTopRoom, symmetry })),
    ),
  ),
);
const SEEDS = [1, 2, 3];

const isSmaller = (recipe: CastleRecipe) => recipe.floors <= 8 && recipe.otherDestinationRooms <= 12 && recipe.pathsToTopRoom <= 6;
const isLargest = (recipe: CastleRecipe) => recipe.floors === 12 || recipe.otherDestinationRooms === 24 || recipe.pathsToTopRoom === 8;

interface Castle {
  recipe: CastleRecipe;
  seed: number;
  topology: Topology;
}

const make = (recipes: CastleRecipe[], seeds: number[]): Castle[] =>
  recipes.flatMap((recipe) => seeds.map((seed) => ({ recipe, seed, topology: createTopology(recipe, seed) })));

/** Every accepted recipe is in exactly one group. Each group is tested on its own, so that no one test takes long. */
const GROUPS = [
  { name: 'up to 8 floors, 12 rooms and 6 paths', castles: make(RECIPES.filter(isSmaller), SEEDS) },
  { name: 'with 12 floors', castles: make(RECIPES.filter((recipe) => recipe.floors === 12), SEEDS) },
  { name: 'with 24 rooms or 8 paths on fewer floors', castles: make(RECIPES.filter((recipe) => isLargest(recipe) && recipe.floors < 12), SEEDS) },
  { name: 'of the sizes between', castles: make(RECIPES.filter((recipe) => !isSmaller(recipe) && !isLargest(recipe)), [1]) },
];

/** Runs a check on every castle given, and names the one that fails it. */
function everyCastle(castles: Castle[], check: (topology: Topology, recipe: CastleRecipe, seed: number) => void) {
  expect(castles.length).toBeGreaterThan(500);
  for (const { recipe, seed, topology } of castles) {
    try {
      check(topology, recipe, seed);
    } catch (error) {
      (error as Error).message = `${JSON.stringify(recipe)}, seed ${seed}: ${(error as Error).message}`;
      throw error;
    }
  }
}

const edgesOf = (topology: Topology): Edges => topology.connections.map(({ from, to }) => [from, to] as const);
const edgeNames = (edges: Edges) => edges.map(([a, b]) => [a, b].sort().join(' – ')).sort();
const only = (topology: Topology, kind: string) => {
  const found = topology.places.filter((place) => place.kind === kind);
  expect(found, kind).toHaveLength(1);
  return found[0];
};

describe('the castles tested', () => {
  it('cover every accepted recipe', () => {
    expect(RECIPES).toHaveLength(4400);
    // 1,092 recipes × 3 seeds, 400 × 3, 640 × 3 and 2,268 × 1.
    expect(GROUPS.map(({ castles }) => castles.length)).toEqual([3276, 1200, 1920, 2268]);
    expect(new Set(GROUPS.flatMap(({ castles }) => castles.map(({ recipe }) => recipe))).size).toBe(4400);
  });
});

describe.each(GROUPS)('a topology $name', ({ castles }) => {
  it('is one simple graph: unique ids, no doubled connection, none from a place to itself', () => {
    everyCastle(castles, (topology) => {
      const ids = topology.places.map((place) => place.id);
      expect(new Set(ids).size).toBe(ids.length);
      const names = edgeNames(edgesOf(topology));
      expect(new Set(names).size).toBe(names.length);
      // One expect per castle, not three per connection: the same checks, fast enough for CI's machines.
      const known = new Set(ids);
      const wrong = topology.connections.filter(({ from, to }) => from === to || !known.has(from) || !known.has(to));
      expect(wrong).toEqual([]);
    });
  });

  it('has the floors and the destination rooms that were asked for', () => {
    everyCastle(castles, (topology, recipe) => {
      expect(topology.floors).toBe(recipe.floors);
      expect([...new Set(topology.places.map((place) => place.floor))].sort((a, b) => a - b)).toEqual(range(1, recipe.floors));
      expect(topology.places.filter((place) => place.kind === 'destinationRoom')).toHaveLength(recipe.otherDestinationRooms);
    });
  });

  it('has the entrance on floor 1 and the top room on the top floor', () => {
    everyCastle(castles, (topology, recipe) => {
      expect(only(topology, 'entrance').floor).toBe(1);
      expect(only(topology, 'topRoom').floor).toBe(recipe.floors);
    });
  });

  it('climbs exactly one floor at a time, and stays on one floor otherwise', () => {
    everyCastle(castles, (topology) => {
      const floor = new Map(topology.places.map((place) => [place.id, place.floor]));
      const wrong = topology.connections.filter(({ from, to, kind }) => floor.get(to)! - floor.get(from)! !== (kind === 'climb' ? 1 : 0));
      expect(wrong).toEqual([]);
    });
  });

  it('lets every place be reached from the entrance', () => {
    everyCastle(castles, (topology) => {
      const found = reachable(edgesOf(topology), only(topology, 'entrance').id);
      expect([...found].sort()).toEqual(topology.places.map((place) => place.id).sort());
    });
  });

  it('has exactly as many separate paths to the top room as were asked for', () => {
    everyCastle(castles, (topology, recipe) => {
      const [entrance, topRoom] = [only(topology, 'entrance').id, only(topology, 'topRoom').id];
      expect(countSeparatePaths(edgesOf(topology), entrance, topRoom)).toBe(recipe.pathsToTopRoom);
    });
  });

  it('names those paths: each can be walked, and no two share a place on the way', () => {
    everyCastle(castles, (topology, recipe) => {
      const [entrance, topRoom] = [only(topology, 'entrance').id, only(topology, 'topRoom').id];
      const names = new Set(edgeNames(edgesOf(topology)));
      expect(topology.paths).toHaveLength(recipe.pathsToTopRoom);
      for (const path of topology.paths) {
        expect([path[0], path.at(-1)]).toEqual([entrance, topRoom]);
        // One expect per path, not one per step: the same check, fast enough for CI's machines.
        const missing = edgeNames(path.slice(1).map((id, i) => [path[i], id] as const)).filter((step) => !names.has(step));
        expect(missing).toEqual([]);
      }
      const between = topology.paths.flatMap((path) => path.slice(1, -1));
      expect(new Set(between).size).toBe(between.length);
    });
  });

  it('cannot have more paths than that: closing the last place on each one cuts the top room off', () => {
    everyCastle(castles, (topology, recipe) => {
      const lastPlaces = new Set(topology.paths.map((path) => path.at(-2)!));
      expect(lastPlaces.size).toBe(recipe.pathsToTopRoom);
      const found = reachable(edgesOf(topology), only(topology, 'entrance').id, lastPlaces);
      expect(found.has(only(topology, 'topRoom').id)).toBe(false);
    });
  });

  it('calls a place a junction only where paths meet or split, and a waypoint only where they do neither', () => {
    everyCastle(castles, (topology) => {
      const wrong = topology.places.filter(({ id, kind }) => {
        const count = topology.connections.filter(({ from, to }) => from === id || to === id).length;
        return (kind === 'junction' && count !== 3 && count !== 4) || (kind === 'waypoint' && count !== 2);
      });
      expect(wrong).toEqual([]);
    });
  });
});

describe('the seed', () => {
  it.each(GROUPS)('gives an identical topology for the same recipe and seed, $name', ({ castles }) => {
    everyCastle(castles, (topology, recipe, seed) => {
      // Compared as text, order and all: stricter than toEqual, and much faster.
      expect(JSON.stringify(createTopology(recipe, seed))).toBe(JSON.stringify(topology));
    });
  });

  it('gives the same topology wherever the castle stands', () => {
    expect(createTopology({ siteKind: 'crag' }, 1)).toEqual(createTopology({}, 1));
    expect(createTopology({ siteKind: 'coast' }, 1)).toEqual(createTopology({}, 1));
  });

  it('usually gives a different topology for a different seed', () => {
    const recipe = { floors: 4, otherDestinationRooms: 4, pathsToTopRoom: 3 };
    const different = new Set(range(1, 100).map((seed) => JSON.stringify(createTopology(recipe, seed))));
    expect(different.size).toBeGreaterThanOrEqual(95);
  });
});

describe.each(GROUPS)('mirror symmetry $name', ({ castles }) => {
  const mirrored = castles.filter(({ recipe }) => recipe.symmetry === 'mirror');

  it('has a pairing only when it is asked for', () => {
    everyCastle(castles, (topology, recipe) => expect(topology.mirror !== null).toBe(recipe.symmetry === 'mirror'));
  });

  it('pairs places two by two, or a place with itself, keeping each one’s kind and floor', () => {
    everyCastle(mirrored, (topology) => {
      const mirror = topology.mirror!;
      const byId = new Map(topology.places.map((place) => [place.id, place]));
      expect(Object.keys(mirror).sort()).toEqual([...byId.keys()].sort());
      const wrong = Object.entries(mirror).filter(([id, twin]) => {
        const [place, image] = [byId.get(id)!, byId.get(twin)];
        return mirror[twin] !== id || image?.kind !== place.kind || image.floor !== place.floor;
      });
      expect(wrong).toEqual([]);
    });
  });

  it('maps connections onto connections', () => {
    everyCastle(mirrored, (topology) => {
      const edges = edgesOf(topology);
      const reflected = edges.map(([a, b]) => [topology.mirror![a], topology.mirror![b]] as const);
      expect(edgeNames(reflected)).toEqual(edgeNames(edges));
    });
  });

  it('mirrors the first path onto the last, and puts the middle one of an odd number on the mirror line', () => {
    everyCastle(mirrored, (topology, recipe) => {
      const reflected = topology.paths.map((path) => path.map((id) => topology.mirror![id]));
      expect(reflected).toEqual([...topology.paths].reverse());
      const onTheLine = topology.paths.filter((path) => path.every((id) => topology.mirror![id] === id));
      expect(onTheLine).toHaveLength(recipe.pathsToTopRoom % 2);
    });
  });

  it('puts a destination room on the mirror line when their number is odd', () => {
    everyCastle(mirrored, (topology, recipe) => {
      const onTheLine = topology.places.filter(({ id, kind }) => kind === 'destinationRoom' && topology.mirror![id] === id);
      expect(onTheLine.length % 2).toBe(recipe.otherDestinationRooms % 2);
    });
  });
});

describe('small topologies written out by hand', () => {
  const entrance = { id: 'entrance', kind: 'entrance', floor: 1 };
  const waypoint = (n: number, floor: number) => ({ id: `waypoint-${n}`, kind: 'waypoint', floor });

  it('is a single stair, for the smallest castle', () => {
    for (const seed of SEEDS) {
      expect(createTopology({ floors: 2, otherDestinationRooms: 0, pathsToTopRoom: 1 }, seed)).toEqual({
        floors: 2,
        places: [entrance, waypoint(1, 1), waypoint(2, 2), { id: 'top-room', kind: 'topRoom', floor: 2 }],
        connections: [
          { from: 'entrance', to: 'waypoint-1', kind: 'level' },
          { from: 'waypoint-1', to: 'waypoint-2', kind: 'climb' },
          { from: 'waypoint-2', to: 'top-room', kind: 'level' },
        ],
        paths: [['entrance', 'waypoint-1', 'waypoint-2', 'top-room']],
        mirror: null,
      });
    }
  });

  it('has its one room on the mirror line, downstairs or upstairs, for a mirrored castle with one path and one room', () => {
    const room = (floor: number) => ({ id: 'room-1', kind: 'destinationRoom', floor });
    const whole = (downstairs: { id: string }, upstairs: { id: string }) => ({
      floors: 2,
      places: [entrance, downstairs, upstairs, { id: 'top-room', kind: 'topRoom', floor: 2 }],
      connections: [
        { from: 'entrance', to: downstairs.id, kind: 'level' },
        { from: downstairs.id, to: upstairs.id, kind: 'climb' },
        { from: upstairs.id, to: 'top-room', kind: 'level' },
      ],
      paths: [['entrance', downstairs.id, upstairs.id, 'top-room']],
      mirror: { entrance: 'entrance', 'room-1': 'room-1', 'waypoint-1': 'waypoint-1', 'top-room': 'top-room' },
    });
    const either = [whole(room(1), waypoint(1, 2)), whole(waypoint(1, 1), room(2))];
    const recipe = { floors: 2, otherDestinationRooms: 1, pathsToTopRoom: 1, symmetry: 'mirror' } as const;
    const made = range(1, 20).map((seed) => createTopology(recipe, seed));
    for (const topology of made) expect(either).toContainEqual(topology);
    for (const expected of either) expect(made).toContainEqual(expected);
  });
});

describe('the largest castle', () => {
  it.each(['none', 'mirror'] satisfies Symmetry[])('takes less than 2 ms to make, with symmetry %s [timed]', (symmetry) => {
    const recipe: CastleRecipe = { ...DEFAULT_RECIPE, floors: 12, otherDestinationRooms: 24, pathsToTopRoom: 8, symmetry };
    const before = slownessNow();
    const times = range(1, 101).map((seed) => {
      const start = performance.now();
      createTopology(recipe, seed);
      return performance.now() - start;
    });
    // The middle one of 101, so that a pause of the machine's own does not count.
    expectTime('a topology', 2, times.sort((a, b) => a - b)[50], (before + slownessNow()) / 2);
  });
});

describe('an impossible recipe', () => {
  it('makes no topology, and says why', () => {
    expect(() => createTopology({ floors: 1 }, 1)).toThrow('A castle needs at least 2 floors');
  });
});
