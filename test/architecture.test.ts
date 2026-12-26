import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { arcadeOpening, archedWall, cellWalls, doorway, type ArchShape } from '../src/architecture/arches';
import { battlements, crenels, wallWalk } from '../src/architecture/battlements';
import { highBridge } from '../src/architecture/bridges';
import { buttress, flyingButtress } from '../src/architecture/buttresses';
import { cathedral, cathedralPlan } from '../src/architecture/cathedral';
import { gallery } from '../src/architecture/galleries';
import { FLOOR_HEIGHT } from '../src/architecture/measures';
import type { Part } from '../src/architecture/parts';
import { insetOutline, sidesOf } from '../src/architecture/plan';
import { SKETCHES } from '../src/architecture/sketches';
import { broachSpire, octagonInSquare, octagonalSpire, pinnacles } from '../src/architecture/spires';
import { spiralStair, spiralSteps, straightStair } from '../src/architecture/stairs';
import { ribVault, vaultMeasures } from '../src/architecture/vaults';
import { completeCells, makeCutMap, type Cut, type Point } from '../src/grid/grid';

// Expected numbers are worked out by hand from docs/GENERATOR.md and docs/ARCHITECTURE.md, never read from the code.
const H = 1.2071067811865475; // (1 + √2) / 2
const LONG = 1.7071067811865475; // 1 + 1/√2
const DIGITS = 5; // geometry is held in 32-bit numbers
const ORIGIN: Point = [0, 0];

const OCTAGON: Point[] = [[H, -0.5], [H, 0.5], [0.5, H], [-0.5, H], [-H, 0.5], [-H, -0.5], [-0.5, -H], [0.5, -H]];
const SQUARE: Point[] = [[H, 0], [0, H], [-H, 0], [0, -H]];
// Ed's half octagon: octagon on the right, tilted square on the left.
const HALF_OCTAGON: Point[] = [[H, -0.5], [H, 0.5], [0.5, H], [0, H], [-H, 0], [0, -H], [0.5, -H]];
const CONVEX = { octagon: OCTAGON, 'tilted square': SQUARE, 'half octagon': HALF_OCTAGON };

type Vertex = [x: number, y: number, z: number];
function vertices(geometry: THREE.BufferGeometry): Vertex[] {
  const position = geometry.getAttribute('position');
  expect(position.count).toBeGreaterThan(0);
  return Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i), position.getZ(i)]);
}
const all = (parts: readonly Part[]) => {
  expect(parts.length).toBeGreaterThan(0);
  return parts.flatMap(({ geometry }) => vertices(geometry));
};
const range = (values: number[]) => [values.reduce((a, b) => Math.min(a, b)), values.reduce((a, b) => Math.max(a, b))];

/** How far the furthest vertex stands outside a convex, anticlockwise outline. Negative when all are inside. */
function furthestOut(outline: readonly Point[], points: Vertex[]): number {
  return range(points.flatMap(([x, y]) => outline.map(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length];
    return -((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay);
  })))[1];
}

/** The volume inside a closed geometry: positive only when its faces are turned outwards. */
function volume(geometry: THREE.BufferGeometry): number {
  const v = vertices(geometry.index ? geometry.toNonIndexed() : geometry);
  let sum = 0;
  for (let i = 0; i < v.length; i += 3) {
    const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] = [v[i], v[i + 1], v[i + 2]];
    sum += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return sum / 6;
}

describe('arches span the edges they stand on', () => {
  /** A wall's corners along its foot, apart from its two ends: the sides of its opening. */
  const footOfOpening = (length: number, shape: ArchShape, make: typeof arcadeOpening | typeof doorway) => {
    const wall = archedWall([0, 0], [length, 0], { base: 0, height: 2, openings: [make(length, shape)] });
    const xs = vertices(wall.geometry).filter(([, , z]) => z === 0).map(([x]) => x);
    expect(range(xs)[0]).toBeCloseTo(0, DIGITS);
    expect(range(xs)[1]).toBeCloseTo(length, DIGITS);
    return range(xs.filter((x) => x > 1e-6 && x < length - 1e-6));
  };

  it.each(['round', 'pointed'] as const)('a %s arcade leaves half a pier of 0.17 at each end', (shape) => {
    const [a, b] = footOfOpening(1, shape, arcadeOpening);
    expect(a).toBeCloseTo(0.17, DIGITS);
    expect(b).toBeCloseTo(0.83, DIGITS);
    const [c, d] = footOfOpening(LONG, shape, arcadeOpening);
    expect(c).toBeCloseTo(0.17, DIGITS);
    expect(d).toBeCloseTo(1.5371067811865475, DIGITS);
  });

  it.each(['round', 'pointed'] as const)('a %s doorway is 0.6 wide on an edge of 1, and 1 wide on the longer edge', (shape) => {
    const [a, b] = footOfOpening(1, shape, doorway);
    expect(a).toBeCloseTo(0.2, DIGITS);
    expect(b).toBeCloseTo(0.8, DIGITS);
    const [c, d] = footOfOpening(LONG, shape, doorway);
    expect(c).toBeCloseTo(0.35355339, DIGITS);
    expect(d).toBeCloseTo(1.35355339, DIGITS);
  });

  it('a round doorway is half as high as it is wide above its springing, and a pointed one √3/2 as high', () => {
    expect(doorway(1, 'round').rise).toBeCloseTo(0.3, DIGITS);
    expect(doorway(1, 'pointed').rise).toBeCloseTo(0.5196152, DIGITS);
    expect(doorway(LONG, 'round').rise).toBeCloseTo(0.5, DIGITS);
    expect(doorway(LONG, 'pointed').rise).toBeCloseTo(0.8660254, DIGITS);
  });
});

describe('walls meet at the corners of a cell', () => {
  it('solid walls round an octagon fill the ring just inside its outline, with faces outwards', () => {
    // 8 edges × 0.12, less the overlap at 8 corners (0.12² × tan 22.5°), × 2 high.
    const total = cellWalls(OCTAGON, 0, 2, () => []).reduce((sum, { geometry }) => sum + volume(geometry), 0);
    expect(total).toBeCloseTo(1.8245652, DIGITS);
  });

  it('solid walls round a tilted square do too', () => {
    // 4 × 1.7071068 × 0.12, less 4 × 0.12², × 2 high.
    const total = cellWalls(SQUARE, 0, 2, () => []).reduce((sum, { geometry }) => sum + volume(geometry), 0);
    expect(total).toBeCloseTo(1.5236225, DIGITS);
  });
});

describe('vaults', () => {
  const measures = (outline: Point[], top: number) => vaultMeasures(insetOutline(outline, 0.12), ORIGIN, top);

  it('over a tilted square rises as far as its diagonal half rib is long: 1.0374', () => {
    const { springing, crown } = measures(SQUARE, 2);
    expect(crown).toBeCloseTo(1.9, DIGITS);
    expect(springing).toBeCloseTo(0.8625988, DIGITS);
  });

  it('over an octagon rises 1.1767', () => {
    expect(measures(OCTAGON, 2).springing).toBeCloseTo(0.723324, DIGITS);
  });

  it('over the half octagon takes its shortest rib, at the tilted square’s point', () => {
    expect(measures(HALF_OCTAGON, 2).springing).toBeCloseTo(0.8625988, DIGITS);
  });

  it('keeps its shape in a taller room and stands on taller shafts', () => {
    const { springing, crown } = measures(SQUARE, 6);
    expect(crown).toBeCloseTo(5.9, DIGITS);
    expect(springing).toBeCloseTo(4.8625988, DIGITS);
  });

  it.each(Object.entries(CONVEX))('over a %s stays between the floor and the storey above', (_, outline) => {
    const [low, high] = range(all(ribVault(insetOutline(outline, 0.12), ORIGIN, { base: 0, top: 2 })).map(([, , z]) => z));
    expect(low).toBeCloseTo(0, DIGITS);
    expect(high).toBeCloseTo(1.9, DIGITS);
  });
});

describe('stairs climb exactly one floor', () => {
  it('the floor height is the proposed 2', () => expect(FLOOR_HEIGHT).toBe(2));

  it('the spiral stair: 21 steps and a landing, 22 equal risers', () => {
    const { steps, landing } = spiralSteps(OCTAGON, ORIGIN, 6);
    const tops = [0, ...steps.map(({ top }) => top), landing.top];
    expect(tops).toHaveLength(23);
    expect(landing.top).toBe(2);
    for (let i = 1; i < tops.length; i++) expect(tops[i] - tops[i - 1]).toBeCloseTo(0.0909090909, 9);
  });

  it('the spiral stair fills the ring between newel and walls once, without a gap or overlap', () => {
    const area = (outline: readonly Point[]) => outline.reduce((sum, [x, y], i) => {
      const [p, q] = outline[(i + 1) % outline.length];
      return sum + x * q - y * p;
    }, 0) / 2;
    const { steps, landing } = spiralSteps(OCTAGON, ORIGIN, 6);
    const total = [...steps, landing].reduce((sum, { outline }) => sum + Math.abs(area(outline)), 0);
    // The inner octagon, 8 × 1.0871068² × tan 22.5° = 3.9161443, less the newel, drawn with 2 sides to each of 21 steps
    // (7.5° each) and 2 to the landing (22.5° each): 0.13² / 2 × (42 sin 7.5° + 2 sin 22.5°) = 0.0527906.
    expect(total).toBeCloseTo(3.8633537, 5);
  });

  it('the straight stair: 20 risers of 0.1 over two tilted squares', () => {
    const run = 3.414213562373095;
    const points = all(straightStair([0, 0], [run, 0], 0));
    expect(range(points.map(([x]) => x))[0]).toBeCloseTo(0, DIGITS);
    expect(range(points.map(([x]) => x))[1]).toBeCloseTo(run, DIGITS);
    expect(range(points.map(([, , z]) => z))).toEqual([0, 2]);
    // The highest point at the middle of the run, where the two squares meet, is half a floor up.
    const middle = points.filter(([x]) => Math.abs(x - run / 2) < 1e-5).map(([, , z]) => z);
    expect(range(middle)[1]).toBeCloseTo(1.1, DIGITS);
    expect(range(middle)[0]).toBeCloseTo(1, DIGITS);
  });
});

describe('battlements divide each edge evenly', () => {
  const expectCrenels = (edge: number, expected: [number, number][]) => {
    const actual = crenels(edge);
    expect(actual).toHaveLength(expected.length);
    expected.forEach(([start, end], i) => {
      expect(actual[i][0]).toBeCloseTo(start, 6);
      expect(actual[i][1]).toBeCloseTo(end, 6);
    });
  };
  it('an edge of 1: two crenels of 0.2 and merlons of 0.3', () => expectCrenels(1, [[0.15, 0.35], [0.65, 0.85]]));
  it('an edge of 1.707: three crenels of 0.2276 and merlons of 0.3414', () => {
    expectCrenels(LONG, [[0.1707107, 0.3983249], [0.7397463, 0.9673605], [1.3087819, 1.5363961]]);
  });
  it('a half octagon’s edge of 0.5: one crenel', () => expectCrenels(0.5, [[0.15, 0.35]]));
});

describe('spires', () => {
  it('a broach spire’s octagon has eight edges of 0.4142 of its square’s side', () => {
    const octagon = octagonInSquare([[0, 0], [1, 0], [1, 1], [0, 1]]);
    expect(octagon).toHaveLength(8);
    octagon.forEach(([x, y], i) => {
      const [p, q] = octagon[(i + 1) % 8];
      expect(Math.hypot(p - x, q - y)).toBeCloseTo(0.4142135623730951, 9);
    });
  });
  it('both reach the height asked for', () => {
    expect(range(all(octagonalSpire(OCTAGON, ORIGIN, 4, 6)).map(([, , z]) => z))).toEqual([4, 10]);
    expect(range(all(broachSpire(SQUARE, ORIGIN, 4, 6)).map(([, , z]) => z))).toEqual([4, 10]);
  });
});

describe('each feature stays inside its cell’s outline', () => {
  const features: [string, Point[], () => Part[]][] = [
    ...Object.entries(CONVEX).flatMap(([name, outline]): [string, Point[], () => Part[]][] => [
      [`arcades round a ${name}`, outline, () => cellWalls(outline, 0, 2, (_, length) => (length < 0.8 ? [] : [arcadeOpening(length, 'pointed')]))],
      [`a vault over a ${name}`, outline, () => ribVault(insetOutline(outline, 0.12), ORIGIN, { base: 0, top: 2 })],
      [`battlements round a ${name}`, outline, () => battlements(outline, 2)],
    ]),
    ['a wall-walk on an octagon', OCTAGON, () => [wallWalk(OCTAGON, 2)]],
    ['a spiral stair', OCTAGON, () => spiralStair(OCTAGON, ORIGIN, 6, 0)],
    ['a gallery', SQUARE, () => gallery(SQUARE, 0, () => true)],
    ['an octagonal spire', OCTAGON, () => octagonalSpire(OCTAGON, ORIGIN, 0, 6)],
    ['a broach spire', SQUARE, () => broachSpire(SQUARE, ORIGIN, 0, 5)],
    ['pinnacles on an octagon', OCTAGON, () => pinnacles(OCTAGON, 0, 1)],
    ['pinnacles on a tilted square', SQUARE, () => pinnacles(SQUARE, 0, 1)],
  ];
  it.each(features)('%s', (_, outline, make) => {
    expect(furthestOut(outline, all(make()))).toBeLessThan(1e-6);
  });

  it('a straight stair stays within its two tilted squares', () => {
    const two: Point[] = [[0, 0], [2 * LONG, 0], [2 * LONG, LONG], [0, LONG]];
    expect(furthestOut(two, all(straightStair([0, 0], [2 * LONG, 0], 0)))).toBeLessThan(1e-6);
  });
});

describe('the features that reach over an edge say how far', () => {
  // A wall along the x axis with its cell above; the buttress stands out below.
  it('a plain buttress: 0.45 beyond the wall, 0.13 to each side', () => {
    const points = all([buttress([0, 0], [0, -1], 0, 3)]);
    expect(range(points.map(([, y]) => y))[0]).toBeCloseTo(-0.45, DIGITS);
    expect(range(points.map(([, y]) => y))[1]).toBeCloseTo(0, DIGITS);
    expect(range(points.map(([x]) => x))[1]).toBeCloseTo(0.13, DIGITS);
  });
  it('a flying buttress: across the aisle’s 1.707 and 0.4 more, clear above the aisle’s eaves', () => {
    const points = all(flyingButtress([0, 0], [0, -1], LONG, 0, 2, 3.7));
    expect(range(points.map(([, y]) => y))[0]).toBeCloseTo(-2.1071068, DIGITS);
    expect(range(points.map(([, y]) => y))[1]).toBeCloseTo(0, DIGITS);
    expect(range(points.filter(([, y]) => y > -LONG + 1e-5).map(([, , z]) => z))[0]).toBeGreaterThan(2);
  });
  it('a high bridge: from one tower’s face to the next, one edge wide', () => {
    const points = all(highBridge([H, -0.5], [5 * H, -0.5], 1, 6));
    const [[west, east], [south, north]] = [range(points.map(([x]) => x)), range(points.map(([, y]) => y))];
    expect(west).toBeCloseTo(1.2071068, DIGITS);
    expect(east).toBeCloseTo(6.0355339, DIGITS);
    expect(south).toBeCloseTo(-0.5, DIGITS);
    expect(north).toBeCloseTo(0.5, DIGITS);
    // The deck at 6, less 0.3 of stone and an arch half its span of 4.8284 high.
    expect(range(points.map(([, , z]) => z))[0]).toBeCloseTo(3.2857864, DIGITS);
  });
});

describe('rooms that join cells', () => {
  const cellsOf = (cutOf: (u: number, v: number) => Cut) =>
    completeCells(makeCutMap({ u0: -3, v0: -3, columns: 8, rows: 8 }, cutOf));

  it('a side is open only where the neighbour is in the same room', () => {
    const room = cellsOf(() => 'octagon').filter(({ id }) => ['main:0,0', 'main:2,0', 'gap:1,1'].includes(id));
    const { outline, neighbours } = sidesOf(room.find(({ id }) => id === 'main:0,0')!, room);
    expect(outline).toHaveLength(8);
    expect(neighbours.filter((id) => id === undefined)).toHaveLength(6);
    expect(neighbours).toContain('main:2,0');
    expect(neighbours).toContain('gap:1,1');
  });

  it('a side is divided where its neighbour changes', () => {
    const inCrossing = (n: number) => n === 0 || n === -1;
    const cells = cellsOf((u, v) => (inCrossing(u) && inCrossing(v) ? 'octagon' : 'even'));
    const { outline, neighbours } = sidesOf(cells.find(({ id }) => id === 'main:0,0')!, cells);
    // Four diagonal edges each face one cell; the other four are each shared by two.
    expect(outline).toHaveLength(12);
    expect([...neighbours].sort()).toEqual([
      'gap:-1,-1', 'gap:-1,-1', 'gap:-1,-1', 'gap:-1,1', 'gap:-1,1', 'gap:-1,1',
      'gap:1,-1', 'gap:1,-1', 'gap:1,-1', 'gap:1,1', 'gap:1,1', 'gap:1,1',
    ]);
  });
});

describe('the cathedral', () => {
  const { cells } = cathedralPlan();
  it('has its rooms', () => {
    const count: Record<string, number> = {};
    for (const { role } of cells) count[role] = (count[role] ?? 0) + 1;
    expect(count).toEqual({ nave: 4, aisle: 8, westTower: 2, transept: 4, choir: 1, crossing: 1, apse: 1 });
  });
  it('has an octagon for its crossing, and three quarters of one for its apse', () => {
    const cellOf = (role: string) => cells.find((each) => each.role === role)!.cell;
    expect(cellOf('crossing').shape).toBe('octagon');
    const { outline, shape } = cellOf('apse');
    expect(shape).toBe('joining');
    const lengths = outline.map(([x, y], i) => Math.hypot(outline[(i + 1) % outline.length][0] - x, outline[(i + 1) % outline.length][1] - y)).sort();
    [0.5, 0.5, 1, 1, 1, 1, 1, LONG].forEach((expected, i) => expect(lengths[i]).toBeCloseTo(expected, 9));
    expect(lengths).toHaveLength(8);
  });
});

describe('every sketch on the page', () => {
  it.each(SKETCHES.map((sketch) => [sketch.id, sketch] as const))('%s builds sound geometry', (_, sketch) => {
    const { cells, parts } = sketch.build();
    expect(cells.length).toBeGreaterThan(0);
    expect(all(parts).flat().every(Number.isFinite)).toBe(true);
    // Vault webs are single surfaces; everything else is a closed solid with its faces outwards.
    for (const { geometry, tone } of parts) if (tone !== 'web') expect(volume(geometry)).toBeGreaterThan(0);
  });
  it('includes the cathedral', () => expect(all(cathedral()).length).toBeGreaterThan(1000));
});
