// Flat faces with holes cut in them, in plan.
import type { Point } from '../grid/grid';

/** Above 0 where a place is to the left of the way from one point to another. */
export const isLeft = ([ax, ay]: Point, [bx, by]: Point, x: number, y: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);

/** One corner of a face: x and y in plan first, and then whatever else changes evenly over the face. */
export type FaceCorner = readonly number[];

/** What is left of a flat convex face outside some convex outlines in plan, in convex pieces. */
export function cutOut(face: readonly FaceCorner[], holes: readonly (readonly Point[])[]): FaceCorner[][] {
  let left: FaceCorner[][] = [[...face]];
  for (const hole of holes) {
    left = left.flatMap((piece) => {
      const kept: FaceCorner[][] = [];
      let inside = piece;
      for (let i = 0; i < hole.length && inside.length > 2; i++) {
        const [p, q] = [hole[i], hole[(i + 1) % hole.length]];
        const [out, on]: FaceCorner[][] = [[], []];
        inside.forEach((a, k) => {
          const b = inside[(k + 1) % inside.length];
          const [s, t] = [isLeft(p, q, a[0], a[1]), isLeft(p, q, b[0], b[1])];
          (s >= 0 ? on : out).push(a);
          if (s === 0 && t < 0) out.push(a);
          if ((s > 0 && t < 0) || (s < 0 && t > 0)) {
            const cut = a.map((v, axis) => v + ((b[axis] - v) * s) / (s - t));
            on.push(cut);
            out.push(cut);
          }
        });
        // Holes that share an edge leave no thread of the face along it.
        if (out.length > 2 && hasSize(out)) kept.push(out);
        inside = on;
      }
      // Nothing of it was in the hole after all, and it stays in one piece.
      return inside.length > 2 && hasSize(inside) ? kept : [piece];
    });
  }
  return left;
}

/** Whether a piece has any size to speak of in plan: more than 0.2 square centimetres. */
function hasSize(piece: readonly FaceCorner[]): boolean {
  let twice = 0;
  piece.forEach((a, i) => { const b = piece[(i + 1) % piece.length]; twice += a[0] * b[1] - b[0] * a[1]; });
  return Math.abs(twice) > 1e-5;
}
