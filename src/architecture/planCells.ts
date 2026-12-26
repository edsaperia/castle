// The cells of a whole plan, each with its sides and what is across them. The floor plan's walkways and the castle's
// dressing both read these.
import { completeCells, H, type Cell, type CutMap, type Point } from '../grid/grid';
import { distance, sidesOf } from './plan';

/** One cell, with its sides divided wherever the cell across them changes. */
export interface PlanCell {
  readonly id: string;
  readonly cell: Cell;
  readonly centre: Point;
  readonly sides: readonly Side[];
}

export interface Side {
  readonly from: Point;
  readonly to: Point;
  readonly length: number;
  /** The cell across it, or undefined at the edge of the grid. */
  readonly beyond: string | undefined;
}

/** The cells of a plan, kept while the plan is: a castle's storeys are read several times as it is made. */
const madeCells = new WeakMap<CutMap, ReadonlyMap<string, PlanCell>>();

export function planCellsOf(cuts: CutMap): ReadonlyMap<string, PlanCell> {
  const before = madeCells.get(cuts);
  if (before) return before;
  const cells = completeCells(cuts);
  // Cells are looked up by their corner numbers, for only those near a cell can be beside it.
  const byCorner = new Map(cells.map((cell) => [`${cell.u},${cell.v}`, cell]));
  const made: ReadonlyMap<string, PlanCell> = new Map(cells.map((cell) => {
    const near = [-2, -1, 0, 1, 2].flatMap((du) => [-2, -1, 0, 1, 2].flatMap((dv) => byCorner.get(`${cell.u + du},${cell.v + dv}`) ?? []));
    const { outline, neighbours } = sidesOf(cell, near);
    const sides = outline.map((from, i): Side => {
      const to = outline[(i + 1) % outline.length];
      return { from, to, length: distance(from, to), beyond: neighbours[i] };
    });
    return [cell.id, { id: cell.id, cell, centre: [cell.u * H, cell.v * H] as const, sides }] as const;
  }));
  madeCells.set(cuts, made);
  return made;
}
