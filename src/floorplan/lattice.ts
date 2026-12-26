import type { Motion } from '../symmetry/symmetry';
import { H, makeCutMap, squarePieces, type Cut, type CutMap, type Point } from '../grid/grid';

/**
 * The sketch grid's cells as a plain square lattice.
 *
 * Main and gap cells together sit on a chessboard turned by 45°. Number them (a, b), with a running up and to the
 * right in plan and b up and to the left; the cell's corner numbers are then u = a − b, v = a + b. Two cells next to
 * each other along a or b share exactly one grid square, and that square's cut is the edge between them. So a floor
 * plan can be laid out on squares, and any cell can become an octagon tower by changing the four cuts around it, as
 * long as no octagon is next to another.
 */
export interface Lattice {
  /** Cells run from -reach to reach both ways. */
  readonly reach: number;
  readonly count: number;
  at(a: number, b: number): number;
  a(cell: number): number;
  b(cell: number): number;
  /** The four cells sharing a grid square with this one: +a, +b, -a, -b; -1 off the lattice. */
  readonly neighbours: readonly (readonly number[])[];
  /** The same in one row, four to a cell, for searches that go over them a great many times. */
  readonly besides: Int32Array;
  /** Its image in the line b = 0. */
  mirror(cell: number): number;
}

export const DIRECTIONS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

export function makeLattice(reach: number): Lattice {
  const size = 2 * reach + 1;
  const at = (a: number, b: number) => (Math.abs(a) > reach || Math.abs(b) > reach ? -1 : (a + reach) * size + b + reach);
  const count = size * size;
  // Asked for so often that it is looked up. The first of each is for -1, off the lattice: one beyond its edge both ways.
  const as = Int32Array.from({ length: count + 1 }, (_, i) => Math.floor((i - 1) / size) - reach);
  const bs = Int32Array.from({ length: count + 1 }, (_, i) => ((i - 1) % size) - reach);
  const a = (cell: number) => as[cell + 1];
  const b = (cell: number) => bs[cell + 1];
  const neighbours = Array.from({ length: count }, (_, cell) => DIRECTIONS.map(([da, db]) => at(a(cell) + da, b(cell) + db)));
  return { reach, count, at, a, b, neighbours, besides: Int32Array.from(neighbours.flat()), mirror: (cell) => at(a(cell), -b(cell)) };
}

/** Where a motion takes each cell. */
export function imagesOf({ count, at, a, b }: Lattice, { aa, ab, ba, bb }: Motion): Int32Array {
  return Int32Array.from({ length: count }, (_, cell) => at(aa * a(cell) + ab * b(cell), ba * a(cell) + bb * b(cell)));
}

const corner = (lattice: Lattice, cell: number): Point => [lattice.a(cell) - lattice.b(cell), lattice.a(cell) + lattice.b(cell)];

/** The cell's name in `src/grid/`. */
export function cellId(lattice: Lattice, cell: number): string {
  const [u, v] = corner(lattice, cell);
  return `${u % 2 === 0 ? 'main' : 'gap'}:${u},${v}`;
}

/** The cell's middle, in plan. */
export function centreOf(lattice: Lattice, cell: number): Point {
  const [u, v] = corner(lattice, cell);
  return [u * H, v * H];
}

/** The grid square two neighbouring cells share. */
function sharedSquare(lattice: Lattice, one: number, other: number): Point {
  const [[u, v], [s, t]] = [corner(lattice, one), corner(lattice, other)];
  return [Math.min(u, s), Math.min(v, t)];
}

/** Even cuts everywhere, except round the cells that are to be octagons. The region covers a disc of this radius. */
export function cutsFor(lattice: Lattice, octagons: ReadonlySet<number>, radius: number): CutMap {
  const cuts = new Map<string, Cut>();
  for (const cell of octagons) {
    const [u, v] = corner(lattice, cell);
    const cut = u % 2 === 0 ? 'octagon' : 'offset';
    for (const [du, dv] of [[0, 0], [-1, 0], [-1, -1], [0, -1]]) cuts.set(`${u + du},${v + dv}`, cut);
  }
  const reach = Math.ceil(radius / H) + 1;
  return makeCutMap({ u0: -reach, v0: -reach, columns: 2 * reach, rows: 2 * reach }, (u, v) => cuts.get(`${u},${v}`) ?? 'even');
}

/**
 * The edge two cells share, or null if they share none long enough for a way through. Neighbours share the cut of
 * their grid square. Two octagons diagonally next to each other share one of their upright or level sides.
 */
export function sharedEdge(lattice: Lattice, octagons: ReadonlySet<number>, one: number, other: number): [Point, Point] | null {
  const [da, db] = [lattice.a(other) - lattice.a(one), lattice.b(other) - lattice.b(one)];
  if (Math.abs(da) + Math.abs(db) === 1) {
    const [u, v] = sharedSquare(lattice, one, other);
    const hasOctagon = [one, other].find((cell) => octagons.has(cell));
    const cut: Cut = hasOctagon === undefined ? 'even' : corner(lattice, hasOctagon)[0] % 2 === 0 ? 'octagon' : 'offset';
    // The triangular piece starts at its cell's centre, so its other two corners are the ends of the cut.
    const triangle = Object.values(squarePieces(u, v, cut)).find((piece) => piece.length === 3)!;
    return [triangle[1], triangle[2]];
  }
  if (Math.abs(da) === 1 && Math.abs(db) === 1 && octagons.has(one) && octagons.has(other)) {
    const [[x, y], [s, t]] = [centreOf(lattice, one), centreOf(lattice, other)];
    const [mx, my] = [(x + s) / 2, (y + t) / 2];
    return Math.abs(x - s) < 1e-9 ? [[mx - 0.5, my], [mx + 0.5, my]] : [[mx, my - 0.5], [mx, my + 0.5]];
  }
  return null;
}
