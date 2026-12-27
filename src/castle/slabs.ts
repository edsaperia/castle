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

/** What is left of a convex face on the left of a line from one place to another. */
function leftOf(face: readonly Point[], [ax, ay]: Point, [bx, by]: Point): Point[] {
  const side = ([x, y]: Point) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  return face.flatMap((p, i): Point[] => {
    const q = face[(i + 1) % face.length];
    const [s, t] = [side(p), side(q)];
    const cut: Point[] = (s < -1e-9 && t > 1e-9) || (s > 1e-9 && t < -1e-9) ? [[p[0] + ((q[0] - p[0]) * s) / (s - t), p[1] + ((q[1] - p[1]) * s) / (s - t)]] : [];
    return s >= -1e-9 ? [p, ...cut] : cut;
  });
}
/** Without the corners that a cut leaves on top of each other or in line, which would make triangles of no size: the player's movement stumbles at those. */
const tidy = (face: Point[]): Point[] => {
  const apart = face.filter(([x, y], i) => { const [u, v] = face[(i + 1) % face.length]; return Math.hypot(x - u, y - v) > 1e-5; });
  return apart.filter(([x, y], i) => { const [[a, b], [c, d]] = [apart[(i + apart.length - 1) % apart.length], apart[(i + 1) % apart.length]]; return Math.abs((x - a) * (d - b) - (y - b) * (c - a)) > 1e-7; });
};
const areaOf = (face: readonly Point[]) => face.reduce((sum, [x, y], i) => { const [u, v] = face[(i + 1) % face.length]; return sum + (x * v - u * y) / 2; }, 0);

/** What of a rectangle on the lattice, so many stones along its columns and its rows, is over an outline that can all be seen from `centre`: anticlockwise faces. */
function over(centre: Point, outline: readonly Point[], [left, right]: readonly [number, number], [low, high]: readonly [number, number]): Point[][] {
  const whole = ([[left, low], [right, low], [right, high], [left, high]] as const).map(([p, q]): Point => [(p - q) * SLAB * DIAGONAL, (p + q) * SLAB * DIAGONAL]);
  // By the triangles from the middle to each side, for the outline may turn inwards.
  const faces = outline.map((p, i) => [centre, p, outline[(i + 1) % outline.length]] as const)
    .map((corner) => tidy(corner.reduce<Point[]>((left, p, i) => (left.length ? leftOf(left, p, corner[(i + 1) % 3]) : left), whole))).filter((face) => face.length > 2 && areaOf(face) > 1e-6);
  // All of it is there: one face will do.
  return faces.reduce((sum, face) => sum + areaOf(face), 0) > areaOf(whole) - 1e-6 ? [whole] : faces;
}

/** The faces of the stones over such an outline, each cut where the outline ends. */
export function slabsOver(centre: Point, outline: readonly Point[]): { column: number; row: number; face: Point[] }[] {
  const at = outline.map(slabAt);
  const [columns, rows] = [at.map(([column]) => column), at.map(([, row]) => row)];
  const found: { column: number; row: number; face: Point[] }[] = [];
  for (let column = Math.min(...columns); column <= Math.max(...columns); column++) for (let row = Math.min(...rows); row <= Math.max(...rows); row++) {
    for (const face of over(centre, outline, [column + HALF, column + 1 - HALF], [row + HALF, row + 1 - HALF])) found.push({ column, row, face });
  }
  return found;
}

/** Under them, whole from wall to wall, lies what shows in their joints: so near under that what stands on them stands level, that nobody sees under a wall along a joint, and that no foot finds a crack. */
const BED = metres(0.0008);

/** Lays them in a cell, their tops at `height`. */
export function laySlabs(maker: MeshMaker, centre: Point, outline: readonly Point[], height: number): void {
  maker.level('Wrought iron', centre, outline, height - BED);
  for (const { column, row, face } of slabsOver(centre, outline)) {
    // Each from its own part of the picture, so that each has a tone of its own.
    const [u, v] = [hash01(column * 131 + row, 7) * 9, hash01(column * 131 + row, 8) * 9];
    maker.picture('Carved stone', face.map(([x, y]): Place => [x, y, height]), (i) => [(face[i][0] + face[i][1]) * DIAGONAL + u, (face[i][1] - face[i][0]) * DIAGONAL + v]);
  }
}
