// Floors of large square flagstones, as some chambers and destination rooms have (`floorOf.ts`): every one of a size, and
// all in one lattice through the whole castle, turned an eighth as its long walls are. A trap floor is played on these very
// stones (src/minigames/trap/). Plain data, in plan coordinates.
import type { Point } from '../grid/grid';
import { metres } from '../scale';
import { hash01 } from '../materials/noise';
import type { MeshMaker, Place } from './meshData';

/** A stone, with half a joint on every side; and that half, as a share of it: a joint is 3.5 cm wide. */
export const SLAB = metres(2 / 3);
const HALF = metres(0.035 / 2) / SLAB;
const DIAGONAL = Math.SQRT1_2;

/** The lattice's own ways in plan: along its columns, and along its rows. */
export const SLAB_WAYS: readonly [Point, Point] = [[DIAGONAL, DIAGONAL], [-DIAGONAL, DIAGONAL]];
/** Where a stone's middle is, by its column and row; and the column and row at a place. */
export const slabMiddle = (column: number, row: number): Point => { const [p, q] = [(column + 0.5) * SLAB, (row + 0.5) * SLAB]; return [(p - q) * DIAGONAL, (p + q) * DIAGONAL]; };
export const slabAt = ([x, y]: Point): readonly [column: number, row: number] => [Math.floor(((x + y) * DIAGONAL) / SLAB), Math.floor(((y - x) * DIAGONAL) / SLAB)];

/** A stone's corners between its joints, as shares of its square. */
const CORNERS = [[HALF, HALF], [1 - HALF, HALF], [1 - HALF, 1 - HALF], [HALF, 1 - HALF]] as const;

/** What is left of a convex face on the left of a line from one place to another. */
function leftOf(face: readonly Point[], [ax, ay]: Point, [bx, by]: Point): Point[] {
  const side = ([x, y]: Point) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  const sides = face.map(side);
  if (sides.every((one) => one >= -1e-9)) return face as Point[];
  return face.flatMap((p, i): Point[] => {
    const q = face[(i + 1) % face.length];
    const [s, t] = [sides[i], sides[(i + 1) % face.length]];
    const cut: Point[] = (s < -1e-9 && t > 1e-9) || (s > 1e-9 && t < -1e-9) ? [[p[0] + ((q[0] - p[0]) * s) / (s - t), p[1] + ((q[1] - p[1]) * s) / (s - t)]] : [];
    return s >= -1e-9 ? [p, ...cut] : cut;
  });
}
const areaOf = (face: readonly Point[]) => face.reduce((sum, [x, y], i) => { const [u, v] = face[(i + 1) % face.length]; return sum + (x * v - u * y) / 2; }, 0);

/** The outline as convex pieces: itself, or where it turns inwards the triangles from its middle to each of its sides. */
function convex(centre: Point, outline: readonly Point[]): (readonly Point[])[] {
  const isConvex = outline.every(([x, y], i) => { const [[a, b], [c, d]] = [outline[(i + 1) % outline.length], outline[(i + 2) % outline.length]]; return (a - x) * (d - b) - (b - y) * (c - a) >= -1e-9; });
  return isConvex ? [outline] : outline.map((p, i) => [centre, p, outline[(i + 1) % outline.length]]);
}

/** The faces of the stones over an outline that can all be seen from `centre`, anticlockwise: each stone's own, cut where the outline ends. */
export function slabsOver(centre: Point, outline: readonly Point[]): { column: number; row: number; face: Point[] }[] {
  const at = outline.map(slabAt);
  const [columns, rows] = [at.map(([column]) => column), at.map(([, row]) => row)];
  const pieces = convex(centre, outline);
  const found: { column: number; row: number; face: Point[] }[] = [];
  for (let column = Math.min(...columns); column <= Math.max(...columns); column++) for (let row = Math.min(...rows); row <= Math.max(...rows); row++) {
    const whole = CORNERS.map(([a, b]): Point => { const [p, q] = [(column + a) * SLAB, (row + b) * SLAB]; return [(p - q) * DIAGONAL, (p + q) * DIAGONAL]; });
    const faces = pieces.map((piece) => piece.reduce<Point[]>((left, p, i) => (left.length ? leftOf(left, p, piece[(i + 1) % piece.length]) : left), whole)).filter((face) => face.length > 2 && areaOf(face) > 1e-6);
    // All of it is there: one face will do.
    if (faces.length > 1 && faces.reduce((sum, face) => sum + areaOf(face), 0) > areaOf(whole) - 1e-6) found.push({ column, row, face: whole });
    else for (const face of faces) found.push({ column, row, face });
  }
  return found;
}

/**
 * Under them, whole from wall to wall, lies what shows in their joints: so near under that what stands on them stands level,
 * that nobody sees under a wall along a joint, and that no foot finds a crack; and far enough that it never shows through
 * them, down a long room or corridor, for want of a difference in depth.
 */
export const BED = metres(0.003);

/** Lays them in a cell, their tops at `height`. */
export function laySlabs(maker: MeshMaker, centre: Point, outline: readonly Point[], height: number): void {
  maker.level('Wrought iron', centre, outline, height - BED);
  for (const { column, row, face } of slabsOver(centre, outline)) {
    // Each from its own part of the picture, so that each has a tone of its own.
    const [u, v] = [hash01(column * 131 + row, 7) * 9, hash01(column * 131 + row, 8) * 9];
    maker.picture('Carved stone', face.map(([x, y]): Place => [x, y, height]), (i) => [(face[i][0] + face[i][1]) * DIAGONAL + u, (face[i][1] - face[i][0]) * DIAGONAL + v]);
  }
}
