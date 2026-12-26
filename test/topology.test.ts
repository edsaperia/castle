import { describe, expect, it } from 'vitest';
import type { CastleRecipe, Symmetry } from '../src/recipe/recipe';
import { createTopology } from '../src/topology/createTopology';
import type { Topology } from '../src/topology/topology';
import { countSeparatePaths, reachable, type Edges } from './helpers/separatePaths';

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Every recipe the generator accepts: 7 floor counts × 13 room counts × 6 path counts × 2 symmetries. */
const RECIPES: CastleRecipe[] = range(2, 8).flatMap((floors) =>
  range(0, 12).flatMap((otherDestinationRooms) =>
    range(1, 6).flatMap((pathsToTopRoom) =>
      (['none', 'mirror'] satisfies Symmetry[]).map((symmetry) => ({ floors, otherDestinationRooms, pathsToTopRoom, symmetry, siteKind: 'valley' as const })),
    ),
  ),
);
const SEEDS = [1, 2, 3];

const CASTLES = RECIPES.flatMap((recipe) => SEEDS.map((seed) => ({ recipe, seed, topology: createTopology(recipe, seed) })));

/** Runs a check on every recipe and seed, and names the castle that fails it. */
function everyCastle(check: (topology: Topology, recipe: CastleRecipe) => void, castles = CASTLES) {
  expect(castles.length).toBeGreaterThan(1000);
  for (const { recipe, seed, topology } of castles) {
    try {
      check(topology, recipe);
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

describe('a topology', () => {
  it('covers every accepted recipe', () => {
    expect(RECIPES).toHaveLength(1092);
    expect(CASTLES).toHaveLength(3276);
  });

  it('is one simple graph: unique ids, no doubled connection, none from a place to itself', () => {
    everyCastle((topology) => {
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
    everyCastle((topology, recipe) => {
      expect(topology.floors).toBe(recipe.floors);
      expect([...new Set(topology.places.map((place) => place.floor))].sort()).toEqual(range(1, recipe.floors));
      expect(topology.places.filter((place) => place.kind === 'destinationRoom')).toHaveLength(recipe.otherDestinationRooms);
    });
  });

  it('has the entrance on floor 1 and the top room on the top floor', () => {
    everyCastle((topology, recipe) => {
      expect(only(topology, 'entrance').floor).toBe(1);
      expect(only(topology, 'topRoom').floor).toBe(recipe.floors);
    });
  });

  it('climbs exactly one floor at a time, and stays on one floor otherwise', () => {
    everyCastle((topology) => {
      const floor = new Map(topology.places.map((place) => [place.id, place.floor]));
      for (const { from, to, kind } of topology.connections) {
        expect(floor.get(to)! - floor.get(from)!, `${from} to ${to}`).toBe(kind === 'climb' ? 1 : 0);
      }
    });
  });

  it('lets every place be reached from the entrance', () => {
    everyCastle((topology) => {
      const found = reachable(edgesOf(topology), only(topology, 'entrance').id);
      expect([...found].sort()).toEqual(topology.places.map((place) => place.id).sort());
    });
  });

  it('has exactly as many separate paths to the top room as were asked for', () => {
    everyCastle((topology, recipe) => {
      const [entrance, topRoom] = [only(topology, 'entrance').id, only(topology, 'topRoom').id];
      expect(countSeparatePaths(edgesOf(topology), entrance, topRoom)).toBe(recipe.pathsToTopRoom);
    });
  });

  it('names those paths: each can be walked, and no two share a place on the way', () => {
    everyCastle((topology, recipe) => {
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
    everyCastle((topology, recipe) => {
      const lastPlaces = new Set(topology.paths.map((path) => path.at(-2)!));
      expect(lastPlaces.size).toBe(recipe.pathsToTopRoom);
      const found = reachable(edgesOf(topology), only(topology, 'entrance').id, lastPlaces);
      expect(found.has(only(topology, 'topRoom').id)).toBe(false);
    });
  });

  it('calls a place a junction only where paths meet or split, and a waypoint only where they do neither', () => {
    everyCastle((topology) => {
      for (const { id, kind } of topology.places) {
        const count = topology.connections.filter(({ from, to }) => from === id || to === id).length;
        if (kind === 'junction') expect([3, 4], id).toContain(count);
        if (kind === 'waypoint') expect(count, id).toBe(2);
      }
    });
  });
});

describe('the seed', () => {
  it('gives an identical topology for the same recipe and seed', () => {
    everyCastle((topology, recipe) => {
      const seed = CASTLES.find((castle) => castle.topology === topology)!.seed;
      expect(createTopology(recipe, seed)).toEqual(topology);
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

describe('mirror symmetry', () => {
  const mirrored = CASTLES.filter(({ recipe }) => recipe.symmetry === 'mirror');

  it('has a pairing only when it is asked for', () => {
    everyCastle((topology, recipe) => expect(topology.mirror !== null).toBe(recipe.symmetry === 'mirror'));
  });

  it('pairs places two by two, or a place with itself, keeping each one’s kind and floor', () => {
    everyCastle((topology) => {
      const mirror = topology.mirror!;
      const byId = new Map(topology.places.map((place) => [place.id, place]));
      expect(Object.keys(mirror).sort()).toEqual([...byId.keys()].sort());
      for (const [id, twin] of Object.entries(mirror)) {
        expect(mirror[twin], id).toBe(id);
        const { kind, floor } = byId.get(id)!;
        expect(byId.get(twin)).toMatchObject({ kind, floor });
      }
    }, mirrored);
  });

  it('maps connections onto connections', () => {
    everyCastle((topology) => {
      const edges = edgesOf(topology);
      const reflected = edges.map(([a, b]) => [topology.mirror![a], topology.mirror![b]] as const);
      expect(edgeNames(reflected)).toEqual(edgeNames(edges));
    }, mirrored);
  });

  it('mirrors the first path onto the last, and puts the middle one of an odd number on the mirror line', () => {
    everyCastle((topology, recipe) => {
      const reflected = topology.paths.map((path) => path.map((id) => topology.mirror![id]));
      expect(reflected).toEqual([...topology.paths].reverse());
      const onTheLine = topology.paths.filter((path) => path.every((id) => topology.mirror![id] === id));
      expect(onTheLine).toHaveLength(recipe.pathsToTopRoom % 2);
    }, mirrored);
  });

  it('puts a destination room on the mirror line when their number is odd', () => {
    everyCastle((topology, recipe) => {
      const onTheLine = topology.places.filter(({ id, kind }) => kind === 'destinationRoom' && topology.mirror![id] === id);
      expect(onTheLine.length % 2).toBe(recipe.otherDestinationRooms % 2);
    }, mirrored);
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

describe('an impossible recipe', () => {
  it('makes no topology, and says why', () => {
    expect(() => createTopology({ floors: 1 }, 1)).toThrow('A castle needs at least 2 floors');
  });
});
