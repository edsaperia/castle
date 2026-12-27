// What stands over a river or a gorge: vaults from the banks to piers in midstream, under everything that is built there.
import type { Channel, FloorPlan } from '../floorplan/floorPlan';
import { CHANNEL_REACH, LONGEST_SPAN } from '../floorplan/channel';
import { H, type Point } from '../grid/grid';
import { BANK, LARGE_RIVER } from '../terrain/channel';
import { HALF_BAND, vaultFacets, type Facet, type Rows } from './greatVaults';
import { FLOOR, FOOTING, OVER_ROOM } from './measures';
import type { Storeys } from './storeys';

/** Cells carried together, the vaults under them, and the piers those stand on in the channel. */
export interface Span { cells: readonly string[]; facets: readonly Facet[]; piers: readonly Point[]; springing: number }

/** The cells of the plan's rows, turned by 45° from its axes: `a` in through the gate and `b` across. */
export const ROWS: Rows = { origin: [0, 0], a: [Math.SQRT1_2, Math.SQRT1_2], b: [-Math.SQRT1_2, Math.SQRT1_2] };
/** From one row to the next. */
export const ROW = Math.SQRT2 * H;

/** How far below the castle's floors the water and the bed are. */
export const depthsOf = (kind: Channel['kind']) => ({ water: BANK[kind], bed: BANK[kind] + LARGE_RIVER.water });

/** How far what stands in a river or a gorge goes into its bed. */
export const BED_FOOTING = 1;

/** How far down what stands on the ground goes at a place: to the bed, in a channel. */
export function footAt(storeys: Storeys, at: Point): number {
  const { channel } = storeys.plan;
  return channel && storeys.isOverChannel(storeys.cellAt(at[0], at[1])) ? depthsOf(channel.kind).bed + BED_FOOTING : storeys.isOverRoom(at) ? OVER_ROOM : FOOTING;
}

/** The cells of a plan's channel, or none. */
export const channelCells = ({ channel }: FloorPlan): ReadonlySet<string> => new Set(channel?.cells);

/** Everything on the lowest floor over the channel. A corridor's narrow bridge has piers like the rest here, though the plan names none. */
export function spansOver(storeys: Storeys): Span[] {
  const { channel } = storeys.plan;
  if (!channel) return [];
  const { lowest, bridges } = channel;
  const carried = new Set(bridges.flatMap(({ cells }) => cells));
  const left = new Set(channel.cells.filter((id) => !carried.has(id) && storeys.at(lowest, id) !== undefined));
  const narrow = [...left].flatMap((first) => {
    if (!left.delete(first)) return [];
    const group = [first];
    for (const id of group) for (const { beyond } of storeys.cells.get(id)!.sides) if (beyond && left.delete(beyond)) group.push(beyond);
    return [group];
  });
  return [...bridges.flatMap(({ cells }) => spansOf(storeys, cells, lowest)), ...narrow.flatMap((cells) => spansOf(storeys, cells, lowest))];
}

function spansOf(storeys: Storeys, cells: readonly string[], lowest: number): Span[] {
  const rowOf = new Map(cells.map((id) => {
    const [x, y] = storeys.cells.get(id)!.centre;
    return [id, { a: Math.round((x + y) / (2 * H)), b: Math.round((y - x) / (2 * H)) }] as const;
  }));
  const bs = [...rowOf.values()].map(({ b }) => b);
  /** Which rows of a column are carried, as text. The plan's piers stand where this changes, and between. */
  const profile = (column: number) => Array.from({ length: 2 * CHANNEL_REACH + 1 }, (_, i) => ([...rowOf.values()].some(({ a, b }) => b === column && a === i - CHANNEL_REACH) ? '1' : '0')).join('');
  const spans: Span[] = [];
  const last = Math.max(...bs);
  for (let start = Math.min(...bs); start <= last;) {
    let end = start;
    const own = profile(start);
    while (end < last && profile(end + 1) === own) end++;
    for (const { 0: run, index } of own.matchAll(/1+/g)) {
      const lines = (from: number, length: number) => {
        const count = Math.ceil(length / LONGEST_SPAN);
        return Array.from({ length: count + 1 }, (_, i) => (from + (length * i) / count) * ROW);
      };
      const [linesA, linesB] = [lines(index - CHANNEL_REACH - 0.5, run.length), lines(start - 0.5, end - start + 1)];
      const widest = Math.max(linesA[1] - linesA[0], linesB[1] - linesB[0]) / 2 - HALF_BAND;
      const top = (lowest - 1) * FLOOR - 0.24;
      const springing = top - widest * 1.1;
      const bank = (CHANNEL_REACH + 0.5) * ROW - 1e-6;
      spans.push({
        springing,
        cells: cells.filter((id) => { const { a, b } = rowOf.get(id)!; return b >= start && b <= end && a + CHANNEL_REACH >= index && a + CHANNEL_REACH < index + run.length; }),
        facets: linesA.slice(1).flatMap((a, i) => linesB.slice(1).flatMap((b, j) => vaultFacets(ROWS, [linesA[i], a], [linesB[j], b],
          [i === 0, i === linesA.length - 2, j === 0, j === linesB.length - 2], springing, top))),
        piers: linesA.filter((a) => Math.abs(a) < bank).flatMap((a) => linesB.map((b): Point => [ROWS.a[0] * a + ROWS.b[0] * b, ROWS.a[1] * a + ROWS.b[1] * b])),
      });
    }
    start = end + 1;
  }
  return spans;
}
