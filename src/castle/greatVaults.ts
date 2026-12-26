// The undersides of what is carried over open space: vaults between the piers of a great arch, and the stone that spreads
// out from the stem of a tower on a tower. Each is a height for every place in plan, made of flat facets, and each cell
// it carries takes its own share. So it fits whatever shape the cells have.
import { archHeight } from '../architecture/arches';
import type { Point } from '../grid/grid';
import { HALF_WALL } from './measures';
import type { MeshMaker, Place } from './meshData';

/** A flat piece of an underside, over a convex outline in plan (anticlockwise). Its height is a·x + b·y + c. */
export interface Facet { outline: readonly Point[]; plane: readonly [number, number, number] }

/** Half the breadth of the stone between two arches, which stands on the pier between them. */
export const HALF_BAND = 0.3;
const STOPS = [0, 0.3, 0.55, 0.75, 0.9, 1];
/** Vaults go on this far past the lines of their piers, for cells that reach out over them. */
const PAST = 0.6;

/** The plan's axes along rows of cells: a place `a` along the first and `b` along the second, in units. */
export interface Rows { origin: Point; a: Point; b: Point }
const placeIn = ({ origin, a, b }: Rows, s: number, t: number): Point => [origin[0] + a[0] * s + b[0] * t, origin[1] + a[1] * s + b[1] * t];

/** The plane through a height at one place that rises by `slope` along a direction. */
function planeOf([x, y]: Point, height: number, [dx, dy]: Point, slope: number): Facet['plane'] {
  return [dx * slope, dy * slope, height - (x * dx + y * dy) * slope];
}

const area = (outline: readonly Point[]) => outline.reduce((sum, [x, y], i) => {
  const [u, v] = outline[(i + 1) % outline.length];
  return sum + x * v - u * y;
}, 0) / 2;

/**
 * One bay of vault: arches on all four of its sides, meeting in creases from corner to corner. `linesA` and `linesB` are
 * the lines its piers stand on. `isEnd` says on which of its sides (low a, high a, low b, high b) nothing follows. `widest`
 * is half the widest arch of all the bays beside each other, which must curve alike to meet.
 */
export function vaultFacets(rows: Rows, [a0, a1]: readonly [number, number], [b0, b1]: readonly [number, number], isEnd: readonly [boolean, boolean, boolean, boolean], springing: number, top: number, widest = Math.max(a1 - a0, b1 - b0) / 2 - HALF_BAND): Facet[] {
  const [ma, mb] = [(a0 + a1) / 2, (b0 + b1) / 2];
  const [ha, hb] = [(a1 - a0) / 2, (b1 - b0) / 2];
  const [ra, rb] = [ha - HALF_BAND, hb - HALF_BAND];
  const rise = top - springing;
  // Both ways arch alike, as shares of their spans, so that they meet along the creases.
  const steep = Math.max(1, rise / widest);
  const heightAt = (t: number) => springing + (archHeight(1 - t, 1, steep) / archHeight(1, 1, steep)) * rise;
  const facets: Facet[] = [];
  const add = (outline: Point[], plane: Facet['plane']) => {
    if (Math.abs(area(outline)) < 1e-9) return;
    facets.push({ outline: area(outline) > 0 ? outline : outline.reverse(), plane });
  };
  for (const [sa, endA] of [[-1, isEnd[0]], [1, isEnd[1]]] as const) {
    for (const [sb, endB] of [[-1, isEnd[2]], [1, isEnd[3]]] as const) {
      const [ea, eb] = [ha + (endA ? PAST : 0), hb + (endB ? PAST : 0)];
      const at = (s: number, t: number) => placeIn(rows, ma + sa * s, mb + sb * t);
      STOPS.slice(1).forEach((far, i) => {
        const near = STOPS[i];
        const [low, high] = [heightAt(far), heightAt(near)];
        const wayA: Point = [rows.a[0] * sa, rows.a[1] * sa];
        const wayB: Point = [rows.b[0] * sb, rows.b[1] * sb];
        add([at(near * ra, near * rb), at(far * ra, far * rb), at(far * ra, eb), at(near * ra, eb)], planeOf(at(near * ra, 0), high, wayA, (low - high) / ((far - near) * ra)));
        add([at(near * ra, near * rb), at(far * ra, far * rb), at(ea, far * rb), at(ea, near * rb)], planeOf(at(0, near * rb), high, wayB, (low - high) / ((far - near) * rb)));
      });
      add([at(ra, rb), at(ea, rb), at(ea, eb), at(ra, eb)], [0, 0, springing]);
    }
  }
  return facets;
}

/** Stone that spreads from the foot of a square stem to `reach` beyond it, like a mushroom's. */
export function corbelFacets(rows: Rows, [a0, a1]: readonly [number, number], [b0, b1]: readonly [number, number], reach: number, foot: number, top: number): Facet[] {
  const facets: Facet[] = [];
  const outs = [...STOPS.map((t) => 1 - t).reverse(), 1.6];
  const heightAt = (k: number) => foot + archHeight(Math.min(1, k), 1, 1) * (top - foot);
  outs.slice(1).forEach((far, i) => {
    const near = outs[i];
    const ring = (k: number): Point[] => {
      const d = k * reach;
      return [placeIn(rows, a0 - d, b0 - d), placeIn(rows, a1 + d, b0 - d), placeIn(rows, a1 + d, b1 + d), placeIn(rows, a0 - d, b1 + d)];
    };
    const [inner, outer] = [ring(near), ring(far)];
    const ways: Point[] = [[-rows.b[0], -rows.b[1]], [rows.a[0], rows.a[1]], [rows.b[0], rows.b[1]], [-rows.a[0], -rows.a[1]]];
    inner.forEach((p, side) => {
      const next = (side + 1) % 4;
      const outline = [p, outer[side], outer[next], inner[next]];
      facets.push({
        outline: area(outline) > 0 ? outline : outline.reverse(),
        plane: planeOf(p, heightAt(near), ways[side], (heightAt(far) - heightAt(near)) / ((far - near) * reach)),
      });
    });
  });
  return facets;
}

/** The part of a convex outline that is inside another, both anticlockwise. */
function clip(outline: readonly Point[], by: readonly Point[]): Point[] {
  let left = outline.slice();
  by.forEach((p, i) => {
    if (left.length === 0) return;
    const q = by[(i + 1) % by.length];
    const inside = ([x, y]: Point) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
    left = left.flatMap((one, k) => {
      const other = left[(k + 1) % left.length];
      const [s, t] = [inside(one), inside(other)];
      const cut: Point[] = s * t < 0 && Math.min(Math.abs(s), Math.abs(t)) > 1e-9 ? [[one[0] + ((other[0] - one[0]) * s) / (s - t), one[1] + ((other[1] - one[1]) * s) / (s - t)]] : [];
      return s >= -1e-9 ? [one, ...cut] : cut;
    });
  });
  return left.length < 3 || area(left) < 1e-7 ? [] : left;
}

const heightOn = ({ plane: [a, b, c] }: Facet, [x, y]: Point) => a * x + b * y + c;

/** The underside of one cell, which can all be seen from its centre. */
export function undersideOf(maker: MeshMaker, facets: readonly Facet[], centre: Point, outline: readonly Point[]) {
  // Where the outline makes a convex shape whole, it is clipped whole, for fewer triangles.
  const isConvex = outline.every((q, i) => {
    const [p, r] = [outline[(i + outline.length - 1) % outline.length], outline[(i + 1) % outline.length]];
    return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]) >= -1e-9;
  });
  const pieces = isConvex ? [outline] : outline.map((p, i) => [centre, p, outline[(i + 1) % outline.length]]);
  for (const facet of facets) {
    for (const piece of pieces) {
      const own = clip(facet.outline, piece);
      if (own.length) maker.face('Carved stone', own.map((p): Place => [...p, heightOn(facet, p)]).reverse());
    }
  }
}

/**
 * The outer face over an underside, along one side of a cell that runs with the cell on its left: from the underside up
 * to `top`, standing `out` from the side, no lower than `low`. It goes on by `further` past its two ends, or
 * ends short of them if that is below 0, to meet the next face round a corner.
 */
export function faceOver(maker: MeshMaker, facets: readonly Facet[], from: Point, to: Point, low: number, top: number, out = HALF_WALL, further: readonly [number, number] = [0, 0]) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const d: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const at = (along: number, z: number, aside: number): Place => {
    const s = aside === 0 ? along : along < 1e-6 ? -further[0] : along > length - 1e-6 ? length + further[1] : Math.min(length + further[1], Math.max(-further[0], along));
    return [from[0] + d[0] * s + d[1] * aside, from[1] + d[1] * s - d[0] * aside, z];
  };
  for (const facet of facets) {
    // The stretch of the side under this facet. One that runs along two facets' shared edge takes the one inside.
    let [start, end] = [0, length];
    facet.outline.forEach((p, i) => {
      const q = facet.outline[(i + 1) % facet.outline.length];
      const inside = (s: number) => {
        const [x, y] = [from[0] + d[0] * s - d[1] * 1e-4, from[1] + d[1] * s + d[0] * 1e-4];
        return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
      };
      const [s, t] = [inside(0), inside(length)];
      if (s < 0 && t < 0) end = -1;
      else if (s < 0) start = Math.max(start, (length * s) / (s - t));
      else if (t < 0) end = Math.min(end, (length * s) / (s - t));
    });
    if (end - start < 1e-6) continue;
    const height = (s: number) => heightOn(facet, [from[0] + d[0] * s, from[1] + d[1] * s]);
    const [zs, ze] = [height(start), height(end)];
    // Where the line dips under `low`, only what is over it.
    const stops = (zs - low) * (ze - low) < 0 ? [start, start + ((end - start) * (low - zs)) / (ze - zs), end] : [start, end];
    stops.slice(1).forEach((t, i) => {
      const s = stops[i];
      const [p, q] = [Math.max(low, height(s)), Math.max(low, height(t))];
      if (Math.max(top - p, top - q) < 1e-6) return;
      maker.face('Ashlar wall', [at(s, p, out), at(t, q, out), at(t, top, out), at(s, top, out)]);
      if (out > 0 && height((s + t) / 2) >= low) maker.face('Carved stone', [at(s, p, 0), at(t, q, 0), at(t, q, out), at(s, p, out)]);
    });
  }
}

/** How high an underside is over a place in plan, or Infinity where it does not reach. */
export function heightOver(facets: readonly Facet[], [x, y]: Point): number {
  const over = facets.find(({ outline }) => outline.every((p, i) => {
    const q = outline[(i + 1) % outline.length];
    return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]) >= -1e-9;
  }));
  return over ? heightOn(over, [x, y]) : Infinity;
}
