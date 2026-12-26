import { describe, expect, it } from 'vitest';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { siteEdge } from '../src/floorplan/siteEdge';
import type { CurtainWall } from '../src/recipe/recipe';
import type { Heightfield } from '../src/terrain/heightfield';
import { generateTerrain } from '../src/terrain/terrain';
import { spotKey, walkable, walks } from './helpers/floorPlans';

const H = (1 + Math.SQRT2) / 2;
const SEEDS = [1, 2, 3, 4, 5, 6];

/** Every cell that has something on it, as its place along the gate's way in and across it: whole numbers of steps. */
function cellsOf(plan: FloorPlan): { a: number; b: number; cell: string }[] {
  const used = new Set([...plan.rooms.flatMap(({ cells }) => cells), ...plan.floors.flatMap(({ solid }) => solid)]);
  return [...used].map((cell) => {
    const [u, v] = cell.split(':')[1].split(',').map(Number);
    return { cell, a: (u + v) / 2, b: (v - u) / 2 };
  });
}
const plans = (curtainWall: CurtainWall) => SEEDS.map((seed) => createFloorPlan({ curtainWall }, seed));

describe('the shapes of the curtain wall', () => {
  it('square: a filled rectangle, not far from square', () => {
    for (const plan of plans('square')) {
      const cells = cellsOf(plan);
      const [deep, wide] = [Math.max(...cells.map(({ a }) => Math.abs(a))), Math.max(...cells.map(({ b }) => Math.abs(b)))];
      expect(Math.abs(deep - wide)).toBeLessThanOrEqual(2);
      expect(cells).toHaveLength((2 * deep + 1) * (2 * wide + 1));
    }
  });

  it('octagonal: four straight sides and four slanting ones, all alike', () => {
    for (const plan of plans('octagonal')) {
      const cells = cellsOf(plan);
      const deep = Math.max(...cells.map(({ a }) => Math.abs(a)));
      const slant = Math.max(...cells.map(({ a, b }) => Math.abs(a) + Math.abs(b)));
      expect(Math.max(...cells.map(({ b }) => Math.abs(b)))).toBe(deep);
      // Each corner loses at least three rows, and the straight sides are still at least 9 cells long.
      expect(2 * deep - slant).toBeGreaterThanOrEqual(3);
      expect(slant - deep).toBeGreaterThanOrEqual(4);
      const corner = 2 * deep - slant;
      expect(cells).toHaveLength((2 * deep + 1) ** 2 - 2 * corner * (corner + 1));
    }
  });

  it.each([
    // The cells out to a straight side, and to a slanting one counted along both ways: of the largest octagons that
    // fit, the one whose sides are most alike. Straight sides are 2 × (sum − deep) cells of 1.707, slanting ones 2 × deep − sum steps of 2.414.
    [22, 11, 16], // 17.07 and 14.49, against 13.66 and 16.90 for 11 and 15
    [24, 12, 17], // 17.07 and 16.90
    [28, 14, 20], // 20.49 and 19.31, against 17.07 and 21.73 for 14 and 19
    [32, 16, 23], // 23.90 and 21.73, against 27.31 and 19.31 for 16 and 24
  ])('eightfold, in a footprint of radius %i: %i cells out, and %i slantwise', (radius, deep, sum) => {
    for (const seed of [1, 2, 3, 4]) {
      const cells = cellsOf(createFloorPlan({ symmetry: 'eightfold', symmetryDegree: 'outline', pathsToTopRoom: 1, curtainWall: 'octagonal' }, seed, { radius }));
      expect(Math.max(...cells.map(({ a }) => Math.abs(a)))).toBe(deep);
      expect(Math.max(...cells.map(({ a, b }) => Math.abs(a) + Math.abs(b)))).toBe(sum);
    }
  });

  it('irregular: neither, different for each seed, and never thinner than three cells', () => {
    const shapes = new Set<string>();
    for (const plan of plans('irregular')) {
      const cells = cellsOf(plan);
      const has = new Set(cells.map(({ a, b }) => `${a},${b}`));
      shapes.add([...has].sort().join(' '));
      const isFilled = (a: number, b: number) => [0, 1, 2].every((i) => [0, 1, 2].every((j) => has.has(`${a + i},${b + j}`)));
      for (const { a, b } of cells) expect([0, 1, 2].some((i) => [0, 1, 2].some((j) => isFilled(a - i, b - j)))).toBe(true);
      // Its corners are not all alike, as an octagon's or a square's are.
      const reach = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => Math.max(...cells.map(({ a, b }) => a * x + b * y)));
      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => Math.max(...cells.map(({ a, b }) => a * x + b * y)));
      expect(new Set(reach).size + new Set(sides).size).toBeGreaterThan(2);
    }
    expect(shapes.size).toBe(6);
  });

  it('irregular: follows the edge of the site that it is given', () => {
    // A site that reaches 60 all round, but only 25 on the side where the plan's x is highest.
    const edge = Array.from({ length: 72 }, (_, i) => (i <= 6 || i >= 66 ? 25 : 60));
    for (const seed of SEEDS) {
      const cells = cellsOf(createFloorPlan({ curtainWall: 'irregular' }, seed, { edge })).map(({ a, b }) => [(a - b) * H, (a + b) * H]);
      const level = cells.filter(([, y]) => Math.abs(y) < 5).map(([x]) => x);
      const [right, left] = [Math.max(...level), Math.max(...level.map((x) => -x))];
      expect(right).toBeLessThan(17);
      expect(left).toBeGreaterThan(20);
    }
  });

  it('concentric: a solid ring inside another, with open ground all the way between but for the gate hall', () => {
    for (const plan of plans('concentric')) {
      const solid = new Set(plan.floors[0].solid);
      const cells = cellsOf(plan);
      const at = new Map(cells.map(({ a, b, cell }) => [`${a},${b}`, cell]));
      const kinds = new Map(plan.rooms.filter(({ floor }) => floor === 1).flatMap(({ kind, cells: own }) => own.map((cell) => [cell, kind])));
      // Straight in from the back, and from either side: wall, two cells of court or what leans on the wall, wall again.
      for (const [x, y] of [[1, 0], [0, 1], [0, -1]]) {
        const deep = Math.max(...cells.filter(({ a, b }) => (x === 0 ? a === 0 : b === 0)).map(({ a, b }) => a * x + b * y));
        const along = [0, 1, 2, 3].map((step) => at.get(`${(deep - step) * x},${(deep - step) * y}`)!);
        expect([solid.has(along[0]), solid.has(along[3])]).toEqual([true, true]);
        expect(kinds.get(along[2])).toBe('courtyard');
        expect(solid.has(along[1])).toBe(false);
      }
      // One court runs nearly all the way round, so it is a long one.
      const courts = plan.rooms.filter(({ kind }) => kind === 'courtyard').map(({ cells: own }) => own.length);
      expect(Math.max(...courts)).toBeGreaterThan(70);
    }
  });

  it('are different castles from the same recipe otherwise, each with every room in reach', () => {
    for (const shape of ['octagonal', 'irregular', 'concentric'] as const) {
      for (const plan of plans(shape)) {
        const found = walkable(walks(plan), spotKey(plan.gate));
        expect(plan.rooms.filter((room) => !room.cells.some((cell) => found.has(spotKey({ floor: room.floor, cell }))))).toEqual([]);
        expect(plan.rooms.some(({ kind }) => kind === 'wallWalk')).toBe(true);
      }
    }
  });
});

describe('the edge of a site', () => {
  /** Flat ground at height 10, that falls away beyond x = 20 only. */
  const field: Heightfield = { size: 201, spacing: 1, heights: Float32Array.from({ length: 201 * 201 }, (_, i) => ((i % 201) - 100 > 20 ? 0 : 10)) };
  const site = { x: 0, y: 0, radius: 24, height: 10, relief: 0 };

  it('is where the ground falls away, and no further than 60 where it does not', () => {
    const edge = siteEdge({ field, site });
    expect(edge).toHaveLength(72);
    expect(edge[0]).toBeGreaterThanOrEqual(19);
    expect(edge[0]).toBeLessThanOrEqual(21);
    // At 60° the drop is twice as far away.
    expect(Math.abs(edge[12] - 40)).toBeLessThanOrEqual(2);
    expect([edge[18], edge[36], edge[54]]).toEqual([60, 60, 60]);
  });

  it('turns with the castle', () => {
    expect(siteEdge({ field, site }, -Math.PI / 2)[18]).toBe(siteEdge({ field, site })[0]);
  });

  it.each(['crag', 'coast'] as const)('gives a castle on a real %s a wall inside it', (siteKind) => {
    const edge = siteEdge(generateTerrain({ seed: 3, siteKind }));
    expect(new Set(edge).size).toBeGreaterThan(5);
    const plan = createFloorPlan({ siteKind, curtainWall: 'irregular' }, 3, { edge });
    const outside = cellsOf(plan).filter(({ a, b }) => {
      const [x, y] = [(a - b) * H, (a + b) * H];
      return Math.hypot(x, y) >= edge[Math.round((((Math.atan2(y, x) / (2 * Math.PI)) + 1) % 1) * 72) % 72];
    });
    expect(outside).toEqual([]);
  });
});
