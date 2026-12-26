// Plan geometry the sketches share: a cell's edges, and its outline moved inwards.
import type { Cell, Point } from '../grid/grid';

export const along = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
export const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The unit direction from a to b. */
export function direction(a: Point, b: Point): Point {
  const size = distance(a, b);
  return [(b[0] - a[0]) / size, (b[1] - a[1]) / size];
}

/** Whether edge i of an outline faces the unit direction `out`, to within a few degrees. */
export function facesTowards(outline: readonly Point[], i: number, out: Point): boolean {
  const [x, y] = direction(outline[i], outline[(i + 1) % outline.length]);
  return y * out[0] - x * out[1] > 0.99;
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

/** The outline with each edge moved inwards by its own amount. Edges in line with each other need the same amount. */
export function insetOutline(outline: readonly Point[], amount: number | readonly number[]): Point[] {
  const amounts = typeof amount === 'number' ? outline.map(() => amount) : amount;
  const n = outline.length;
  return outline.map((corner, i) => {
    const before = direction(outline[(i + n - 1) % n], corner);
    const after = direction(corner, outline[(i + 1) % n]);
    const cross = before[0] * after[1] - before[1] * after[0];
    if (Math.abs(cross) < 1e-9) {
      const inward = leftOf(after);
      return [corner[0] + inward[0] * amounts[i], corner[1] + inward[1] * amounts[i]];
    }
    // The point `amounts` inside both edge lines: corner + p * before + q * after.
    const p = -amounts[i] / cross;
    const q = amounts[(i + n - 1) % n] / cross;
    return [corner[0] + p * before[0] + q * after[0], corner[1] + p * before[1] + q * after[1]];
  });
}

/** A cell's outline, divided wherever its neighbour changes, with the neighbour across each edge. */
export interface CellSides {
  readonly outline: readonly Point[];
  /** The id of the cell across edge i, or undefined where none of the given cells is. */
  readonly neighbours: readonly (string | undefined)[];
}

/**
 * The sides of a cell among others. Rooms can join several cells, so walls follow from this: a side whose neighbour is
 * in the same room is open, and any other side is the room's perimeter.
 */
export function sidesOf(cell: Cell, cells: readonly Cell[]): CellSides {
  const EPS = 1e-9;
  const others = cells.filter((other) => other.id !== cell.id);
  const outline: Point[] = [];
  const neighbours: (string | undefined)[] = [];
  for (const { from, to, length } of edgesOf(cell.outline)) {
    const d = direction(from, to);
    /** How far along this edge's line a point is, or undefined if it is off the line. */
    const onLine = ([x, y]: Point) => (Math.abs((x - from[0]) * d[1] - (y - from[1]) * d[0]) < EPS
      ? (x - from[0]) * d[0] + (y - from[1]) * d[1] : undefined);
    const shared = others.flatMap((other) => edgesOf(other.outline).flatMap((edge) => {
      const [end, start] = [onLine(edge.from), onLine(edge.to)];
      return start !== undefined && end !== undefined && Math.min(end, length) - Math.max(start, 0) > EPS
        ? [{ id: other.id, start, end }] : [];
    }));
    const stops = [0, length, ...shared.flatMap(({ start, end }) => [start, end]).filter((s) => s > EPS && s < length - EPS)]
      .sort((a, b) => a - b)
      .filter((s, i, all) => i === 0 || s - all[i - 1] > EPS);
    for (let i = 1; i < stops.length; i++) {
      const middle = (stops[i - 1] + stops[i]) / 2;
      outline.push(along(from, to, stops[i - 1] / length));
      neighbours.push(shared.find(({ start, end }) => start < middle && middle < end)?.id);
    }
  }
  return { outline, neighbours };
}
