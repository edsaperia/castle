import { describe, expect, it } from 'vitest';
import { readRecipe, type RecipeRequest } from '../src/recipe/recipe';
import { inTurn, isMirror, MOTIONS, undoes, type Symmetry } from '../src/symmetry/symmetry';
import { createTopology } from '../src/topology/createTopology';
import { countSeparatePaths, reachable } from './helpers/separatePaths';

/** The kinds of symmetry about the castle's middle, with how many ways each moves the castle, and how many are mirrors. */
const KINDS: [Symmetry, number, number][] = [
  ['axisMirror', 2, 1], ['halfTurn', 2, 0], ['quarterTurn', 4, 0], ['twoMirrors', 4, 2], ['fourMirrors', 8, 4], ['eightfold', 4, 0],
];

describe('the motions of each symmetry', () => {
  it.each([['none', 1, 0], ['mirror', 2, 1], ...KINDS] as [Symmetry, number, number][])('%s has %i, of which %i are mirrors', (symmetry, count, mirrors) => {
    expect(MOTIONS[symmetry]).toHaveLength(count);
    expect(MOTIONS[symmetry].filter(isMirror)).toHaveLength(mirrors);
    // Any two done in turn are another, and each can be undone.
    const all = MOTIONS[symmetry].map((_, i) => i);
    for (const one of all) {
      expect(all.map((other) => inTurn(symmetry, one, other)).sort()).toEqual(all);
      expect(inTurn(symmetry, one, undoes(symmetry, one))).toBe(0);
    }
  });
});

/** Every recipe of a kind over a spread of sizes, where it can be made. */
const castles = KINDS.flatMap(([symmetry, size]) => [2, 3, 4, 7, 12].flatMap((floors) => [2, 4, 6, 8].flatMap((pathsToTopRoom) =>
  [0, 1, 2, 3, 4, 5, 6, 7, 24].flatMap((otherDestinationRooms) => {
    const request: RecipeRequest = { symmetry, curtainWall: symmetry === 'eightfold' ? 'octagonal' : 'square', floors, pathsToTopRoom, otherDestinationRooms };
    return readRecipe(request).ok ? [1, 2, 3].map((seed) => ({ request, size, seed, topology: createTopology(request, seed) })) : [];
  }))));

function everyCastle(check: (castle: (typeof castles)[number]) => void) {
  expect(castles.length).toBeGreaterThan(1000);
  for (const castle of castles) {
    try {
      check(castle);
    } catch (error) {
      (error as Error).message = `${JSON.stringify(castle.request)}, seed ${castle.seed}: ${(error as Error).message}`;
      throw error;
    }
  }
}

describe('a topology that is symmetric about its middle', () => {
  it('has the floors, rooms and paths the recipe asks for', () => {
    everyCastle(({ request, topology }) => {
      expect(topology.paths).toHaveLength(request.pathsToTopRoom!);
      expect(topology.places.filter(({ kind }) => kind === 'destinationRoom')).toHaveLength(request.otherDestinationRooms!);
      expect(new Set(topology.places.map(({ id }) => id)).size).toBe(topology.places.length);
      const floors = new Map(topology.places.map(({ id, floor }) => [id, floor]));
      for (const path of topology.paths) {
        expect([path[0], path.at(-1)]).toEqual(['entrance', 'top-room']);
        expect(new Set(path.map((id) => floors.get(id))).size).toBe(request.floors);
      }
    });
  });

  it('is carried onto itself by every motion', () => {
    everyCastle(({ size, topology }) => {
      expect(topology.round!.images).toHaveLength(size);
      const kinds = new Map(topology.places.map(({ id, kind, floor }) => [id, `${kind} ${floor}`]));
      const names = (of: (id: string) => string) => topology.connections.map(({ from, to, kind }) => `${kind} ${[of(from), of(to)].sort().join(' ')}`).sort();
      const paths = (of: (id: string) => string) => topology.paths.map((path) => path.map(of).join(' ')).sort();
      const own = [names((id) => id).join('\n'), paths((id) => id).join('\n')];
      for (const image of topology.round!.images) {
        expect(new Set(Object.values(image)).size).toBe(topology.places.length);
        expect(topology.places.filter(({ id }) => kinds.get(image[id]) !== kinds.get(id))).toEqual([]);
        expect(names((id) => image[id]).join('\n')).toBe(own[0]);
        expect(paths((id) => image[id]).join('\n')).toBe(own[1]);
      }
    });
  });

  it('has exactly the separate paths asked for, and reaches every place', () => {
    everyCastle(({ request, topology }) => {
      const edges = topology.connections.map(({ from, to }) => [from, to] as const);
      expect(countSeparatePaths(edges, 'entrance', 'top-room')).toBe(request.pathsToTopRoom);
    });
    for (const { topology } of castles.filter((_, i) => i % 7 === 0)) {
      expect(reachable(topology.connections.map(({ from, to }) => [from, to] as const), 'entrance').size).toBe(topology.places.length);
    }
  });

  it('is repeated from one sector, whose images are the whole castle', () => {
    everyCastle(({ topology }) => {
      const all = topology.round!.sector.flatMap((id) => topology.round!.images.map((image) => image[id]));
      expect(new Set(all).size).toBe(topology.places.length);
      const sector = new Set(topology.round!.sector);
      for (const id of topology.round!.sector) expect(topology.round!.images.every((image) => image[id] === id || !sector.has(image[id]))).toBe(true);
    });
  });
});
