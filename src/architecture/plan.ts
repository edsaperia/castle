// Plan geometry the sketches share: a cell's edges, and its outline moved inwards.
import type { Point } from '../grid/grid';

export const along = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
export const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The unit direction from a to b. */
export function direction(a: Point, b: Point): Point {
  const size = distance(a, b);
  return [(b[0] - a[0]) / size, (b[1] - a[1]) / size];
}

/** A quarter turn anticlockwise. For the direction of an outline's edge, it points into the cell. */
export const leftOf = ([x, y]: Point): Point => [-y, x];

export interface Edge {
  readonly from: Point;
  readonly to: Point;
  readonly length: number;
}

/** The edges of an anticlockwise outline; edge i starts at corner i. */
export function edgesOf(outline: readonly Point[]): Edge[] {
  return outline.map((from, i) => {
    const to = outline[(i + 1) % outline.length];
    return { from, to, length: distance(from, to) };
  });
}

/** 1 / tan(half the inside angle) at corner i: how much a wall's inner face is shortened there, per unit of thickness. */
export function mitreAt(outline: readonly Point[], i: number): number {
  const n = outline.length;
  const before = direction(outline[(i + n - 1) % n], outline[i % n]);
  const after = direction(outline[i % n], outline[(i + 1) % n]);
  const turn = Math.atan2(before[0] * after[1] - before[1] * after[0], before[0] * after[0] + before[1] * after[1]);
  return Math.tan(turn / 2);
}

/** The outline with each edge moved inwards by its own amount. No two neighbouring edges may be in line. */
export function insetOutline(outline: readonly Point[], amount: number | readonly number[]): Point[] {
  const amounts = typeof amount === 'number' ? outline.map(() => amount) : amount;
  const n = outline.length;
  return outline.map((corner, i) => {
    const before = direction(outline[(i + n - 1) % n], corner);
    const after = direction(corner, outline[(i + 1) % n]);
    const cross = before[0] * after[1] - before[1] * after[0];
    // The point `amounts` inside both edge lines: corner + p * before + q * after.
    const p = -amounts[i] / cross;
    const q = amounts[(i + n - 1) % n] / cross;
    return [corner[0] + p * before[0] + q * after[0], corner[1] + p * before[1] + q * after[1]];
  });
}
