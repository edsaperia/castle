// The sketch grid (docs/GENERATOR.md, "The sketch grid"), as plain data. Nothing here knows how it is drawn.

/** Half the edge-to-edge width of an octagon with edge 1; the side of a grid square. */
export const H = (1 + Math.SQRT2) / 2;

/** How a grid square is split between its main cell and its gap cell. `offset` is the offset octagon cut. */
export type Cut = 'even' | 'octagon' | 'offset';
export type Family = 'main' | 'gap';
export type Shape = 'octagon' | 'diamond' | 'tiltedSquare' | 'joining';

/** A point in plan: x runs along u, y along v, in units of an octagon's edge. */
export type Point = readonly [x: number, y: number];

/** A rectangle of grid squares. A grid square is named by its lowest corner, so square (u, v) spans u..u+1, v..v+1. */
export interface Region {
  readonly u0: number;
  readonly v0: number;
  readonly columns: number;
  readonly rows: number;
}

/** A cut for every grid square of a region, row by row from (u0, v0), u running fastest. */
export interface CutMap extends Region {
  readonly cuts: readonly Cut[];
}

export interface Cell {
  /** The family and the centre's corner numbers, such as `main:0,0`. */
  readonly id: string;
  readonly family: Family;
  /** The centre, in corner numbers (whole). */
  readonly u: number;
  readonly v: number;
  readonly shape: Shape;
  /** The outline in plan, anticlockwise, without a repeated last point. Every vertex is a true corner. */
  readonly outline: readonly Point[];
}

/** The kind of quarter a cell has in one grid square. */
type QuarterKind = Exclude<Shape, 'joining'>;

const QUARTER_KINDS: Record<Family, Record<Cut, QuarterKind>> = {
  main: { even: 'tiltedSquare', octagon: 'octagon', offset: 'diamond' },
  gap: { even: 'tiltedSquare', octagon: 'diamond', offset: 'octagon' },
};

/**
 * Each quarter's outline after its centre, in the quadrant x ≥ 0, y ≥ 0 with the centre at the origin,
 * anticlockwise from the x axis to the y axis.
 */
const QUARTER_RIMS: Record<QuarterKind, readonly Point[]> = {
  tiltedSquare: [[H, 0], [0, H]],
  octagon: [[H, 0], [H, 1 / 2], [1 / 2, H], [0, H]],
  diamond: [[Math.SQRT1_2, 0], [0, Math.SQRT1_2]],
};

/** The four grid squares round a corner, anticlockwise from the one up and to the right, as offsets to their names. */
const SQUARES_ROUND_CORNER = [[0, 0], [-1, 0], [-1, -1], [0, -1]] as const;

const isEven = (n: number) => n % 2 === 0;

export function makeCutMap(region: Region, cutOf: (u: number, v: number) => Cut): CutMap {
  const cuts: Cut[] = [];
  for (let row = 0; row < region.rows; row++) {
    for (let column = 0; column < region.columns; column++) cuts.push(cutOf(region.u0 + column, region.v0 + row));
  }
  return { ...region, cuts };
}

/** The cut of grid square (u, v), or undefined outside the region. */
export function cutAt(map: CutMap, u: number, v: number): Cut | undefined {
  const column = u - map.u0;
  const row = v - map.v0;
  if (column < 0 || row < 0 || column >= map.columns || row >= map.rows) return undefined;
  return map.cuts[row * map.columns + column];
}

/** The rim of the quarter in the given quadrant (0 to 3, anticlockwise) of a cell centred at (u, v). */
function quarterRim(u: number, v: number, kind: QuarterKind, quadrant: number): Point[] {
  return QUARTER_RIMS[kind].map(([a, b]) => {
    const [x, y] = ([[a, b], [-b, a], [-a, -b], [b, -a]] as const)[quadrant];
    return [u * H + x, v * H + y];
  });
}

/** The two pieces a cut makes of grid square (u, v), each an anticlockwise polygon starting at its own cell's centre. */
export function squarePieces(u: number, v: number, cut: Cut): Record<Family, Point[]> {
  const piece = (family: Family): Point[] => {
    const quadrant = SQUARES_ROUND_CORNER.findIndex(([du, dv]) => familyAt(u - du, v - dv) === family);
    const [du, dv] = SQUARES_ROUND_CORNER[quadrant];
    const [cu, cv] = [u - du, v - dv];
    return [[cu * H, cv * H], ...quarterRim(cu, cv, QUARTER_KINDS[family][cut], quadrant)];
  };
  return { main: piece('main'), gap: piece('gap') };
}

/** Which family of cell is centred on corner (u, v), or undefined at an edge midpoint. */
function familyAt(u: number, v: number): Family | undefined {
  if (isEven(u) !== isEven(v)) return undefined;
  return isEven(u) ? 'main' : 'gap';
}

/** Drops repeated points, and points in the middle of a straight edge. */
function trueCorners(points: readonly Point[]): Point[] {
  const EPS = 1e-9;
  const distinct = points.filter((p, i) => {
    const before = points[(i + points.length - 1) % points.length];
    return Math.hypot(p[0] - before[0], p[1] - before[1]) > EPS;
  });
  return distinct.filter((p, i) => {
    const a = distinct[(i + distinct.length - 1) % distinct.length];
    const b = distinct[(i + 1) % distinct.length];
    return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > EPS;
  });
}

/**
 * The complete cells of a region: those whose four quarters are all inside it. Cells cut off by the region's border
 * are left out.
 */
export function completeCells(map: CutMap): Cell[] {
  const cells: Cell[] = [];
  for (let v = map.v0 + 1; v < map.v0 + map.rows; v++) {
    for (let u = map.u0 + 1; u < map.u0 + map.columns; u++) {
      const family = familyAt(u, v);
      if (!family) continue;
      const kinds = SQUARES_ROUND_CORNER.map(([du, dv]) => QUARTER_KINDS[family][cutAt(map, u + du, v + dv)!]);
      cells.push({
        id: `${family}:${u},${v}`,
        family,
        u,
        v,
        shape: kinds.every((kind) => kind === kinds[0]) ? kinds[0] : 'joining',
        outline: trueCorners(kinds.flatMap((kind, quadrant) => quarterRim(u, v, kind, quadrant))),
      });
    }
  }
  return cells;
}
