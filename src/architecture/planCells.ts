// The cells of a whole plan, each with its sides and what is across them. The floor plan's walkways and the castle's
// dressing both read these.
import { completeCells, cutAt, H, type Cell, type CutMap, type Point } from '../grid/grid';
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

/** The cell over a place in plan, if the grid reaches that far. */
export function cellAt(cuts: CutMap, cells: ReadonlyMap<string, unknown>, x: number, y: number): string | undefined {
  const [u, v] = [Math.floor(x / H), Math.floor(y / H)];
  const cut = cutAt(cuts, u, v);
  if (!cut) return undefined;
  // The square's two cells are centred on the corners whose numbers are both even, or both odd.
  const corners = (u - v) % 2 === 0 ? [[u, v], [u + 1, v + 1]] : [[u + 1, v], [u, v + 1]];
  const [main, gap] = corners[0][0] % 2 === 0 ? corners : [corners[1], corners[0]];
  // How far from the main cell's centre the cut is, along the square's sides taken together.
  const reach = { even: H, octagon: H + 0.5, offset: Math.SQRT1_2 }[cut];
  const isMain = Math.abs(x - main[0] * H) + Math.abs(y - main[1] * H) <= reach;
  const id = isMain ? `main:${main[0]},${main[1]}` : `gap:${gap[0]},${gap[1]}`;
  return cells.has(id) ? id : undefined;
}
