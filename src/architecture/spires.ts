// Spires: an octagonal one for an octagon, and a broach spire for a tilted square.
import type { Point } from '../grid/grid';
import { prism, pyramid, solid, type Part } from './parts';
import { along, direction, distance, edgesOf, insetOutline } from './plan';

/** Spires stand just inside the tower's outer face. */
export const SPIRE_INSET = 0.05;
export const PINNACLE_WIDTH = 0.18;

/** `inset` leaves a ledge round the foot, for pinnacles. */
export function octagonalSpire(octagon: readonly Point[], centre: Point, base: number, height: number, inset = SPIRE_INSET): Part[] {
  return [{ tone: 'roof', geometry: pyramid(insetOutline(octagon, inset), base, [...centre, base + height]) }];
}

/** A small spired pier in every corner of a tower's top. */
export function pinnacles(outline: readonly Point[], base: number, height: number): Part[] {
  const n = outline.length;
  return outline.flatMap((corner, i): Part[] => {
    const [p, q] = [outline[(i + 1) % n], outline[(i + n - 1) % n]].map((other): Point => {
      const d = direction(corner, other);
      return [d[0] * PINNACLE_WIDTH, d[1] * PINNACLE_WIDTH];
    });
    const foot = ([[0, 0], [1, 0], [1, 1], [0, 1]] as const).map(([a, b]): Point =>
      [corner[0] + a * p[0] + b * q[0], corner[1] + a * p[1] + b * q[1]]);
    const shoulder = base + height * 0.4;
    return [
      { tone: 'dressing', geometry: prism(foot, base, shoulder) },
      { tone: 'roof', geometry: pyramid(foot, shoulder, [...along(foot[0], foot[2], 1 / 2), base + height]) },
    ];
  });
}

/** The octagon inside a square, its corners in order: two on each side of the square. Its edge is √2 - 1 of the square's. */
export function octagonInSquare(square: readonly Point[]): Point[] {
  const near = 1 - Math.SQRT1_2; // from a corner of the square to the nearest corner of the octagon, as a share of the side
  return edgesOf(square).flatMap(({ from, to }) => [along(from, to, near), along(from, to, 1 - near)]);
}

/**
 * An octagonal spire on a square tower. A broach, half a small pyramid, fills each corner of the square and dies into
 * the spire's face at `broachHeight`.
 */
export function broachSpire(square: readonly Point[], centre: Point, base: number, height: number, broachHeight = height * 0.36): Part[] {
  const foot = insetOutline(square, SPIRE_INSET);
  const octagon = octagonInSquare(foot);
  const apex = [...centre, base + height] as const;
  const broaches = foot.flatMap((corner, i) => {
    const [before, after] = [octagon[(2 * i + 7) % 8], octagon[2 * i]];
    const middle = along(before, after, 1 / 2);
    const tip = [...along(middle, centre, broachHeight / height), base + broachHeight] as const;
    return [[[...before, base], [...corner, base], tip], [[...corner, base], [...after, base], tip]] as const;
  });
  return [
    { tone: 'roof', geometry: pyramid(octagon, base, apex) },
    { tone: 'roof', geometry: solid(broaches) },
  ];
}

/** The width of an octagon or square across opposite edges, from its corners. */
export const acrossEdges = (outline: readonly Point[]) => {
  const half = outline.length / 2;
  return distance(along(outline[0], outline[1], 1 / 2), along(outline[half], outline[half + 1], 1 / 2));
};
