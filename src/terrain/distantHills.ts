import type { Rng } from '../rng';
import type { Coast } from './coast';
import { positionOf, type Heightfield } from './heightfield';
import { createNoise, layered, ridged, smoothstep } from './noise';

/**
 * Hills all round the map, to be seen and never walked on, so that the land has no edge. They join the map's outermost
 * points exactly, and run out as square rings, further and further apart, to where the haze hides everything.
 */
export interface DistantHills {
  /** For each point in turn, its x, its y and its height. */
  points: Float32Array;
  /** Three points for each triangle, anticlockwise from above. */
  triangles: Uint32Array;
}

/** How far each ring lies beyond the map's edge. The first is the edge itself. */
const BEYOND = [0, 9, 22, 42, 70, 105, 150, 210, 290, 390, 520, 690, 900, 1150, 1450, 1800];
/** On the rings, one point for this many of the map's edge points. */
const COARSER = 4;

/** The column and row of every point on the map's edge, once round, anticlockwise from above. */
function edgePoints(size: number): [number, number][] {
  const last = size - 1;
  const side = Array.from({ length: last }, (_, k) => k);
  return [
    ...side.map((k): [number, number] => [k, 0]), ...side.map((k): [number, number] => [last, k]),
    ...side.map((k): [number, number] => [last - k, last]), ...side.map((k): [number, number] => [0, last - k]),
  ];
}

export function layOutDistantHills(field: Heightfield, rng: Rng, mountainHeight: number, coast?: Coast): DistantHills {
  const { size, heights } = field;
  const [rolling, ridges] = [createNoise(rng), createNoise(rng)];
  const half = positionOf(field, size - 1);
  const edge = edgePoints(size);
  const around = edge.length / COARSER;
  const points = new Float32Array((edge.length + around * (BEYOND.length - 1)) * 3);
  edge.forEach(([column, row], i) => {
    points.set([positionOf(field, column), positionOf(field, row), heights[row * size + column]], i * 3);
  });

  for (let ring = 1; ring < BEYOND.length; ring++) {
    const beyond = BEYOND[ring];
    const scale = (half + beyond) / half;
    // Higher further off, or the nearer ones would hide them.
    const highest = (45 + 75 * smoothstep(0, 1000, beyond)) * mountainHeight;
    const own = smoothstep(0, 110, beyond);
    for (let j = 0; j < around; j++) {
      const from = j * COARSER * 3;
      const [x, y] = [points[from] * scale, points[from + 1] * scale];
      let height = 16 + 24 * layered(rolling, x / 160, y / 160, 3) + highest * ridged(ridges, x / 300, y / 300, 4);
      if (coast) height = coast.letSeaIn(height * smoothstep(0, 160, -coast.offshore(x, y)) + 8, x, y);
      points.set([x, y, points[from + 2] * (1 - own) + height * own], (edge.length + (ring - 1) * around + j) * 3);
    }
  }

  const triangles: number[] = [];
  const onRing = (ring: number, j: number) => edge.length + (ring - 1) * around + (j % around);
  // From the map's edge to the first ring: every edge point is used, so no gap can open between map and hills.
  for (let j = 0; j < around; j++) {
    const [a, b] = [onRing(1, j), onRing(1, j + 1)];
    const fine = (k: number) => (j * COARSER + k) % edge.length;
    for (let k = 0; k < COARSER; k++) triangles.push(fine(k), k < COARSER / 2 ? a : b, fine(k + 1));
    triangles.push(fine(COARSER / 2), a, b);
  }
  for (let ring = 1; ring < BEYOND.length - 1; ring++) {
    for (let j = 0; j < around; j++) {
      const [a, b, c, d] = [onRing(ring, j), onRing(ring + 1, j), onRing(ring + 1, j + 1), onRing(ring, j + 1)];
      triangles.push(a, b, c, a, c, d);
    }
  }
  return { points, triangles: Uint32Array.from(triangles) };
}
