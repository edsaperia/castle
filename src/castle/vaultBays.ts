// How the wide vaults of great arches and of high halls are divided into bays, and how high they spring.
import type { FloorPlan, GreatArch, Room } from '../floorplan/floorPlan';
import { LONGEST_BAY } from '../floorplan/grand';
import { H, type Point } from '../grid/grid';
import { HALF_BAND, type Rows } from './greatVaults';
import { FLOOR } from './measures';
import { isBuilt, type Storeys } from './storeys';

/** Whether a hall is vaulted wide, from pier to pier, with no columns between: the high halls of a castle with large rooms. */
export const isWideHall = ({ recipe }: FloorPlan, { kind, floorsHigh, cells }: Room): boolean =>
  recipe.roomSizes !== 'usual' && kind === 'greatHall' && floorsHigh > 1 && cells.length >= 9;

/** The two ways that rows of cells run, and how many cells along each some cells reach, with places counted in cells from the plan's middle. */
export function rowsOf(storeys: Storeys, cells: readonly string[]): { rows: Rows; as: [number, number]; bs: [number, number] } {
  const step = Math.SQRT2 * H;
  const [as, bs] = [[], []] as [number[], number[]];
  for (const id of cells) {
    const [x, y] = storeys.cells.get(id)!.centre;
    as.push((x + y) / (2 * H));
    bs.push((y - x) / (2 * H));
  }
  const span = (all: number[]): [number, number] => [(Math.round(Math.min(...all)) - 0.5) * step, (Math.round(Math.max(...all)) + 0.5) * step];
  return { rows: { origin: [0, 0], a: [Math.SQRT1_2, Math.SQRT1_2], b: [-Math.SQRT1_2, Math.SQRT1_2] }, as: span(as), bs: span(bs) };
}

/** A block's bays: the lines they lie between, both ways. These are the lines that the plan's piers are on. */
export function divide([a0, a1]: readonly [number, number], [b0, b1]: readonly [number, number], countA: number, countB: number) {
  const step = Math.SQRT2 * H;
  const lines = (from: number, to: number, bays: number) => Array.from({ length: bays + 1 }, (_, i) => from + Math.round((i * (to - from)) / step / bays) * step);
  const [linesA, linesB] = [lines(a0, a1, countA), lines(b0, b1, countB)];
  const bays = linesA.slice(1).flatMap((a, i) => linesB.slice(1).map((b, j) => ({
    a: [linesA[i], a] as const, b: [linesB[j], b] as const, isEnd: [i === 0, i === linesA.length - 2, j === 0, j === linesB.length - 2] as const,
  })));
  const widest = Math.max(...bays.map(({ a, b }) => Math.max(a[1] - a[0], b[1] - b[0]))) / 2 - HALF_BAND;
  return { linesA, linesB, bays, widest };
}

/** How many bays some length is divided into: by magic, one. */
export const baysIn = ([from, to]: readonly [number, number], isMagic: boolean) => (isMagic ? 1 : Math.ceil((to - from) / (Math.SQRT2 * H) / LONGEST_BAY - 1e-6));

/** The same for the vault of a wide hall, which its walls carry, and piers where it is wide both ways. */
export function shapeOfHall(plan: FloorPlan, storeys: Storeys, { id, cells, floor, floorsHigh }: Room) {
  const { rows, as, bs } = rowsOf(storeys, cells);
  const isMagic = plan.recipe.magic > 0;
  const { linesA, linesB, bays, widest } = divide(as, bs, baysIn(as, isMagic), baysIn(bs, isMagic));
  const top = (floor + floorsHigh - 1) * FLOOR - 0.1;
  const own = new Set(cells);
  const step = Math.SQRT2 * H;
  const at = (a: number, b: number): Point => [rows.a[0] * a + rows.b[0] * b, rows.a[1] * a + rows.b[1] * b];
  const piers = linesA.slice(1, -1).flatMap((a) => linesB.slice(1, -1).flatMap((b): Point[] => (
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].every(([s, t]) => own.has(storeys.cellAt(...at(a + (s * step) / 2, b + (t * step) / 2)) ?? '')) ? [at(a, b)] : [])));
  // Over a gallery in its top storey it springs higher, to leave space for heads close to the walls.
  const hasGallery = plan.walkways.some((one) => one.kind === 'gallery' && one.over === id && one.floor === floor + floorsHigh - 1);
  return { rows, bays, widest, top, springing: top - Math.min(hasGallery ? 0.8 : 1.25, widest * 1.1), piers };
}

/** How a great arch's vaults are divided into bays, where they stand and how high they spring. */
export function shapeOfArch(storeys: Storeys, { cells, floor, length, bays: count, isMagic }: GreatArch) {
  const { rows, as, bs } = rowsOf(storeys, cells);
  const step = Math.SQRT2 * H;
  // It runs from one built end to the other.
  const isAlongA = Math.round((as[1] - as[0]) / step) === length && [as[0] - step / 2, as[1] + step / 2].every((s) => {
    const t = bs[0] + step / 2;
    return isBuilt(storeys.at(floor - 1, storeys.cellAt(rows.a[0] * s + rows.b[0] * t, rows.a[1] * s + rows.b[1] * t)));
  });
  const { linesA, linesB, bays, widest } = divide(as, bs, isAlongA ? count : baysIn(as, isMagic), isAlongA ? baysIn(bs, isMagic) : count);
  // The lowest storey that is open under all of it.
  let low = floor - 1;
  while (low > 1 && cells.every((id) => !isBuilt(storeys.at(low - 1, id)))) low--;
  const [ground, top] = [(low - 1) * FLOOR, (floor - 1) * FLOOR - 0.24];
  return { rows, bays, widest, linesA, linesB, isAlongA, top, springing: Math.max(ground + 1.2, top - widest * 1.1) };
}
