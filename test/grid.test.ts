import { describe, expect, it } from 'vitest';
import {
  completeCells, cutAt, makeCutMap, squarePieces,
  type Cell, type Cut, type Family, type Point, type Region,
} from '../src/grid/grid';
import { patternCuts } from '../src/grid/patterns';
import { createRng } from '../src/rng';

// Every expected number here is worked out by hand from docs/GENERATOR.md, never by the code under test.
const HALF_WIDTH = 1.2071067811865475; // (1 + √2) / 2
const TILTED_EDGE = 1.7071067811865475; // 1 + 1/√2
const SQUARE_AREA = 1.4571067811865475; // HALF_WIDTH² = (3 + 2√2) / 4
const DIGITS = 9;

const PATCH: Region = { u0: -4, v0: -4, columns: 8, rows: 8 };
// Corners strictly inside the patch run from -3 to 3: 3 × 3 are both even (-2, 0, 2), 4 × 4 both odd (-3, -1, 1, 3).
const COMPLETE = { main: 9, gap: 16 };

const cellsOf = (cutOf: (u: number, v: number) => Cut, region = PATCH) => completeCells(makeCutMap(region, cutOf));
const family = (cells: Cell[], name: Family) => cells.filter((cell) => cell.family === name);

function edges(outline: readonly Point[]): [Point, Point][] {
  return outline.map((p, i) => [p, outline[(i + 1) % outline.length]]);
}
const length = ([a, b]: [Point, Point]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Positive when the outline runs anticlockwise. */
const area = (outline: readonly Point[]) => edges(outline).reduce((sum, [a, b]) => sum + a[0] * b[1] - b[0] * a[1], 0) / 2;

/** Checks a regular polygon: its edge lengths, and every corner turning left by the same angle. */
function expectRegular(cell: Cell, edgeCount: number, edgeLength: number) {
  const sides = edges(cell.outline);
  expect(sides, cell.id).toHaveLength(edgeCount);
  sides.forEach((side, i) => {
    expect(length(side)).toBeCloseTo(edgeLength, DIGITS);
    const next = sides[(i + 1) % sides.length];
    const [ax, ay] = [side[1][0] - side[0][0], side[1][1] - side[0][1]];
    const [bx, by] = [next[1][0] - next[0][0], next[1][1] - next[0][1]];
    expect(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)).toBeCloseTo((2 * Math.PI) / edgeCount, DIGITS);
  });
  const mean = (axis: 0 | 1) => cell.outline.reduce((sum, p) => sum + p[axis], 0) / cell.outline.length;
  expect(mean(0)).toBeCloseTo(cell.u * HALF_WIDTH, DIGITS);
  expect(mean(1)).toBeCloseTo(cell.v * HALF_WIDTH, DIGITS);
}

/** Checks an outline's vertices in order, wherever it starts. */
function expectOutline(cell: Cell, expected: Point[]) {
  expect(cell.outline).toHaveLength(expected.length);
  const near = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-9;
  const start = cell.outline.findIndex((p) => near(p, expected[0]));
  expect(start, `${cell.id} has a vertex at ${expected[0]}`).toBeGreaterThanOrEqual(0);
  expected.forEach((p, i) => {
    const actual = cell.outline[(start + i) % cell.outline.length];
    expect(near(actual, p), `vertex ${i}: ${actual} should be ${p}`).toBe(true);
  });
}

describe('pure tilings', () => {
  it('all octagon cuts: octagons on main cells, diamonds on gap cells', () => {
    const cells = cellsOf(() => 'octagon');
    expect(family(cells, 'main')).toHaveLength(COMPLETE.main);
    expect(family(cells, 'gap')).toHaveLength(COMPLETE.gap);
    for (const cell of family(cells, 'main')) {
      expect(cell.shape).toBe('octagon');
      expectRegular(cell, 8, 1);
    }
    for (const cell of family(cells, 'gap')) {
      expect(cell.shape).toBe('diamond');
      expectRegular(cell, 4, 1);
    }
  });

  it('all offset octagon cuts: the same with main and gap swapped', () => {
    const cells = cellsOf(() => 'offset');
    expect(family(cells, 'main')).toHaveLength(COMPLETE.main);
    expect(family(cells, 'gap')).toHaveLength(COMPLETE.gap);
    for (const cell of family(cells, 'main')) {
      expect(cell.shape).toBe('diamond');
      expectRegular(cell, 4, 1);
    }
    for (const cell of family(cells, 'gap')) {
      expect(cell.shape).toBe('octagon');
      expectRegular(cell, 8, 1);
    }
  });

  it('all even cuts: tilted squares everywhere', () => {
    const cells = cellsOf(() => 'even');
    expect(cells).toHaveLength(COMPLETE.main + COMPLETE.gap);
    for (const cell of cells) {
      expect(cell.shape).toBe('tiltedSquare');
      expectRegular(cell, 4, TILTED_EDGE);
      // It stands on its point: the first corner is straight out along an axis.
      expectOutline(cell, [
        [(cell.u + 1) * HALF_WIDTH, cell.v * HALF_WIDTH],
        [cell.u * HALF_WIDTH, (cell.v + 1) * HALF_WIDTH],
        [(cell.u - 1) * HALF_WIDTH, cell.v * HALF_WIDTH],
        [cell.u * HALF_WIDTH, (cell.v - 1) * HALF_WIDTH],
      ]);
    }
  });
});

describe('joining cells', () => {
  const halfAndHalf = cellsOf((u) => (u < 0 ? 'even' : 'octagon'));
  const cellAt = (cells: Cell[], id: string) => {
    const cell = cells.find((each) => each.id === id);
    if (!cell) throw new Error(`no complete cell ${id}`);
    return cell;
  };

  it("makes Ed's half octagon where even cuts meet octagon cuts", () => {
    const cell = cellAt(halfAndHalf, 'main:0,0');
    expect(cell.shape).toBe('joining');
    // Right: half an octagon. Left: half a tilted square, coming to a point.
    expectOutline(cell, [
      [1.2071067811865475, -0.5],
      [1.2071067811865475, 0.5],
      [0.5, 1.2071067811865475],
      [0, 1.2071067811865475],
      [-1.2071067811865475, 0],
      [0, -1.2071067811865475],
      [0.5, -1.2071067811865475],
    ]);
  });

  it('steps in along the axis where a diamond quarter meets a larger one', () => {
    // Cuts change at u = 1, through the gap cell at (1, 1): diamond quarters on its left, tilted square on its right.
    const cell = cellAt(cellsOf((u) => (u < 1 ? 'octagon' : 'even')), 'gap:1,1');
    expect(cell.shape).toBe('joining');
    const c = 1.2071067811865475; // the centre, on both axes
    expectOutline(cell, [
      [2.414213562373095, c],
      [c, 2.414213562373095],
      [c, 1.914213562373095], // 1/√2 above the centre
      [0.5, c], // 1/√2 to its left
      [c, 0.5], // 1/√2 below it
      [c, 0],
    ]);
  });

  it('leaves the cells on either side pure', () => {
    expect(cellAt(halfAndHalf, 'main:2,0').shape).toBe('octagon');
    expect(cellAt(halfAndHalf, 'gap:1,1').shape).toBe('diamond');
    expect(cellAt(halfAndHalf, 'gap:-1,1').shape).toBe('tiltedSquare');
    expect(cellAt(halfAndHalf, 'main:-2,0').shape).toBe('tiltedSquare');
  });
});

describe('any mixture of cuts tiles', () => {
  const map = patternCuts('random', 20261226, { u0: -7, v0: -6, columns: 14, rows: 12 });
  const cells = completeCells(map);
  // An even cut halves the square. The other two leave the diamond quarter, half of a square of side 1/√2: area 1/4.
  const MAIN_AREA: Record<Cut, number> = {
    even: SQUARE_AREA / 2,
    octagon: SQUARE_AREA - 0.25,
    offset: 0.25,
  };

  it('uses all three cuts', () => {
    expect(new Set(map.cuts)).toEqual(new Set(['even', 'octagon', 'offset']));
    expect(map.cuts).toHaveLength(168);
  });

  it("each grid square's two pieces fill it", () => {
    for (let v = -6; v < 6; v++) {
      for (let u = -7; u < 7; u++) {
        const cut = cutAt(map, u, v)!;
        const { main, gap } = squarePieces(u, v, cut);
        expect(area(main)).toBeCloseTo(MAIN_AREA[cut], DIGITS);
        expect(area(main) + area(gap)).toBeCloseTo(SQUARE_AREA, DIGITS);
        for (const [x, y] of [...main, ...gap]) {
          expect(x).toBeGreaterThan(u * HALF_WIDTH - 1e-9);
          expect(x).toBeLessThan((u + 1) * HALF_WIDTH + 1e-9);
          expect(y).toBeGreaterThan(v * HALF_WIDTH - 1e-9);
          expect(y).toBeLessThan((v + 1) * HALF_WIDTH + 1e-9);
        }
      }
    }
  });

  it("each cell's one outline has the area of its four quarters", () => {
    for (const cell of cells) {
      const quarters = [[0, 0], [-1, 0], [-1, -1], [0, -1]].map(([du, dv]) => {
        const main = MAIN_AREA[cutAt(map, cell.u + du, cell.v + dv)!];
        return cell.family === 'main' ? main : SQUARE_AREA - main;
      });
      expect(area(cell.outline), cell.id).toBeCloseTo(quarters.reduce((a, b) => a + b), DIGITS);
    }
  });

  it('every edge inside the region is shared by exactly two cells', () => {
    // One cell's straight edge can run along two neighbours, so edges are first divided wherever any cell has a corner.
    const corners = cells.flatMap((cell) => cell.outline);
    const key = ([x, y]: Point) => `${Math.round(x * 1e6)},${Math.round(y * 1e6)}`;
    const uses = new Map<string, { directions: string[]; middle: Point }>();
    for (const cell of cells) {
      for (const [a, b] of edges(cell.outline)) {
        const size = length([a, b]);
        const along = corners
          .map((p): [number, Point] => [((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / size, p])
          .filter(([t, p]) => t > 1e-9 && t < size - 1e-9
            && Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / size < 1e-9)
          .sort(([s], [t]) => s - t)
          .map(([, p]) => p);
        const stops = [a, ...along, b].filter((p, i, all) => i === 0 || key(p) !== key(all[i - 1]));
        for (let i = 1; i < stops.length; i++) {
          const [from, to] = [key(stops[i - 1]), key(stops[i])];
          const name = [from, to].sort().join(' ');
          const middle: Point = [(stops[i - 1][0] + stops[i][0]) / 2, (stops[i - 1][1] + stops[i][1]) / 2];
          const use = uses.get(name) ?? { directions: [], middle };
          use.directions.push(from);
          uses.set(name, use);
        }
      }
    }
    // No cell reaches further than one grid square from its centre, so deeper than that inside the region both cells are complete.
    const inside = [...uses.values()].filter(({ middle: [x, y] }) =>
      Math.abs(x) < 6 * HALF_WIDTH - 1e-6 && Math.abs(y) < 5 * HALF_WIDTH - 1e-6);
    expect(inside.length).toBeGreaterThan(200);
    for (const { directions, middle } of inside) {
      expect(directions, `edge at ${middle}`).toHaveLength(2);
      // Two cells on opposite sides of an edge run along it in opposite directions.
      expect(directions[0], `edge at ${middle}`).not.toBe(directions[1]);
    }
  });
});

describe('the page patterns', () => {
  const count = (cells: Cell[]) => {
    const shapes = { octagon: 0, diamond: 0, tiltedSquare: 0, joining: 0 };
    for (const cell of cells) shapes[cell.shape]++;
    return shapes;
  };

  it('the island is octagons and diamonds, ringed by joining cells, then tilted squares', () => {
    // Complete main cells are 5 × 5 (-4 to 4): 3 × 3 octagons, and the 16 round them join.
    // Complete gap cells are 6 × 6 (-5 to 5): 4 × 4 diamonds, and the 20 round them are tilted squares.
    expect(count(completeCells(patternCuts('island', 1)))).toEqual({ octagon: 9, joining: 16, diamond: 16, tiltedSquare: 20 });
  });

  it('random is fixed by its seed', () => {
    expect(patternCuts('random', 5)).toEqual(patternCuts('random', 5));
    expect(patternCuts('random', 5)).not.toEqual(patternCuts('random', 6));
  });
});
