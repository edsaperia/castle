import { describe, expect, it } from 'vitest';
import { DEMO_RECIPE } from '../src/castle/createCastle';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
import { isWayThrough, type FloorPlan, type Room } from '../src/floorplan/floorPlan';
import { completeCells } from '../src/grid/grid';
import type { RecipeRequest } from '../src/recipe/recipe';
import { gather, roomAt, spotKey, walks } from './helpers/floorPlans';
import { countSeparatePaths } from './helpers/separatePaths';

const REQUESTS: RecipeRequest[] = [
  DEMO_RECIPE, DEMO_RECIPE, DEMO_RECIPE, { roomSizes: 'large' }, { roomSizes: 'grand' }, { roomSizes: 'large', floors: 6, symmetry: 'mirror', pathsToTopRoom: 4 },
  { roomSizes: 'large', floors: 5, symmetry: 'mirror', pathsToTopRoom: 3 }, { roomSizes: 'large', floors: 5, symmetry: 'halfTurn', pathsToTopRoom: 4 }, { roomSizes: 'grand', floors: 5, symmetry: 'twoMirrors', pathsToTopRoom: 4 },
  { roomSizes: 'large', floors: 5, symmetry: 'halfTurn', pathsToTopRoom: 4, symmetryDegree: 'nearly' }, { roomSizes: 'large', floors: 5, symmetry: 'mirror', symmetryDegree: 'core', pathsToTopRoom: 2 },
  { roomSizes: 'large', floors: 6, siteKind: 'river' }, { roomSizes: 'large', floors: 6, curtainWall: 'octagonal', greatTowers: 2 },
];
/** Castles that came out wrong while this was being made: a bay on the mirror line, and a castle that had to be filled twice. */
const AWKWARD: [RecipeRequest, number][] = [
  [{ roomSizes: 'grand', floors: 5, pathsToTopRoom: 4, otherDestinationRooms: 2, symmetry: 'mirror', curtainWall: 'octagonal', greatTowers: 1, descents: 1, greatArches: 2, siteKind: 'gorge' }, 867],
  [{ roomSizes: 'grand', floors: 4, pathsToTopRoom: 3, otherDestinationRooms: 0, curtainWall: 'octagonal', greatTowers: 1 }, 75],
  [{ roomSizes: 'grand', floors: 5, pathsToTopRoom: 2, otherDestinationRooms: 4, curtainWall: 'octagonal', stairwells: 1, descents: 1 }, 76],
];
const CASTLES = [...REQUESTS.map((request, i) => [request, 100 + i] as const), ...AWKWARD].map(([request, seed]) => ({ request, seed, plan: createFloorPlan(request, seed) }));

function every(check: (plan: FloorPlan) => void, castles = CASTLES) {
  expect(castles.length).toBeGreaterThan(1);
  for (const { request, seed, plan } of castles) {
    try {
      check(plan);
    } catch (error) {
      (error as Error).message = `${JSON.stringify(request)}, seed ${seed}: ${(error as Error).message}`;
      throw error;
    }
  }
}

/** The floor of each cell, in square metres: a unit is 2 m. */
function areas(plan: FloorPlan): Map<string, number> {
  return new Map(completeCells(plan.floors[0].cuts).map(({ id, outline }) => [id, 4 * Math.abs(outline.reduce((sum, [x, y], i) => {
    const [s, t] = outline[(i + 1) % outline.length];
    return sum + (x * t - s * y) / 2;
  }, 0))]));
}

describe('a castle with large or grand rooms', () => {
  it('leaves a closet only where there is nothing for it to join: no low chamber or destination room beside it, or, for one on arches, none on them', () => {
    every((plan) => {
      const rooms = roomAt(plan);
      const arched = new Set(plan.arches.filter(({ over }) => over !== 'hall').flatMap(({ cells }) => cells));
      for (const { id, kind, floor, cells } of plan.rooms) {
        // The core of a castle with free wings is filled first, and does not change with them.
        // Nor can a destination room on a mirror line take in what lies to one side of it.
        if ((kind !== 'chamber' && (kind !== 'destinationRoom' || plan.recipe.symmetry !== 'none')) || cells.length > 2 || cells.some((cell) => plan.core.includes(cell))) continue;
        for (const cell of cells) {
          const [u, v] = cell.split(':')[1].split(',').map(Number);
          for (const [x, y] of [[u + 1, v + 1], [u + 1, v - 1], [u - 1, v + 1], [u - 1, v - 1]]) {
            const beside = `${x % 2 === 0 ? 'main' : 'gap'}:${x},${y}`;
            const other = rooms.get(spotKey({ floor, cell: beside }));
            // Nor can one take in a room that a route goes through, or one between such a room and its own image join both.
            if (!other || other.id === id || (isWayThrough(other) && (kind === 'destinationRoom' || plan.recipe.symmetry !== 'none')) || (arched.has(cell) && !arched.has(beside))) continue;
            expect(other.floorsHigh === 1 && (other.kind === 'chamber' || (other.kind === 'destinationRoom' && kind === 'chamber'))).toBe(false);
          }
        }
      }
    });
  });

  it('has few closets: at most 8 in any castle, where symmetry repeats each or many halls are tall, and 2 on average without symmetry', () => {
    const closetsOf = (plan: FloorPlan) => plan.rooms.filter(({ kind, cells }) => kind === 'chamber' && cells.length <= 2).length;
    every((plan) => {
      expect(plan.rooms.filter(({ kind }) => kind === 'chamber').length).toBeGreaterThan(20);
      expect(closetsOf(plan)).toBeLessThanOrEqual(8);
    });
    const plain = CASTLES.filter(({ plan }) => plan.recipe.symmetry === 'none');
    expect(plain.length).toBeGreaterThan(8);
    expect(plain.reduce((sum, { plan }) => sum + closetsOf(plan), 0) / plain.length).toBeLessThanOrEqual(2);
  });

  it('has chambers of 45 m² or more on average', () => {
    every((plan) => {
      const area = areas(plan);
      const sizes = plan.rooms.filter(({ kind }) => kind === 'chamber').map(({ cells }) => cells.reduce((sum, cell) => sum + area.get(cell)!, 0));
      expect(sizes.reduce((sum, size) => sum + size, 0) / sizes.length).toBeGreaterThan(45);
    });
  });

  it('has every room in one piece, with each way inside it noted once', () => {
    every((plan) => {
      const rooms = roomAt(plan);
      const inside = new Map<Room, [string, string][]>();
      const seen = new Set<string>();
      for (const { floor, between: [one, other] } of plan.openings) {
        const key = `${floor} ${[one, other].sort().join(' ')}`;
        expect(seen.has(key)).toBe(false);
        seen.add(key);
        const room = rooms.get(spotKey({ floor, cell: one }))!;
        if (room === rooms.get(spotKey({ floor, cell: other }))) inside.set(room, [...(inside.get(room) ?? []), [one, other]]);
      }
      for (const room of plan.rooms.filter(({ kind }) => kind !== 'stairwell')) {
        const reached = new Set([room.cells[0]]);
        for (const here of reached) for (const pair of inside.get(room) ?? []) if (pair.includes(here)) pair.forEach((cell) => reached.add(cell));
        expect(reached.size).toBe(room.cells.length);
      }
    });
  });

  it('gives a bay to one corridor only, so that there are still just the separate routes asked for', () => {
    let withBays = 0;
    every((plan) => {
      const rooms = roomAt(plan);
      const end = (kind: string) => plan.rooms.find((room) => room.kind === kind)!.id;
      expect(countSeparatePaths(gather(walks(plan), (key) => rooms.get(key)!.id), end('gateHall'), end('topRoom'))).toBe(plan.recipe.pathsToTopRoom);
      const walked = new Set(plan.routes.flat().map(spotKey));
      if (plan.rooms.some(({ kind, floor, cells }) => kind === 'corridor' && cells.some((cell) => walked.has(spotKey({ floor, cell }))) && cells.some((cell) => !walked.has(spotKey({ floor, cell }))))) withBays++;
    });
    // Some corridors do have a bay: a cell of theirs that no route goes through, with one way in or more, all from the same
    // corridor. Not in every castle, since rooms that routes go through have most of the space beside corridors.
    expect(withBays).toBeGreaterThan(CASTLES.length / 2);
  });
});
