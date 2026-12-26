import type { CastleRecipe } from '../recipe/recipe';
import { createRng } from '../rng';
import { SOLID, type Building } from './building';
import type { Point } from '../grid/grid';
import { centreOf, type Lattice } from './lattice';

/**
 * A castle on a `river` or a `gorge` site has a **channel**: a band of cells right across it, level with its front gate
 * and through its middle, where there is no ground. What is built over it stands on arches and piers.
 */
export interface ChannelPlan {
  kind: 'river' | 'gorge';
  /** The lowest floor with anything on it over the channel: over a river the ground floor is left open to the water. */
  lowest: 1 | 2;
  /** Whether the keep stands on a great bridge over the channel, or on the bank across from the gate. */
  keepOnBridge: boolean;
}

/** The channel takes the rows of cells this far to each side of the castle's middle: five in all. */
export const CHANNEL_REACH = 2;
/** No arch over the channel is longer than this, in cells. */
export const LONGEST_SPAN = 3;
/** How often the keep stands on the bridge, where either is possible. */
export const KEEP_ON_BRIDGE = 0.5;

/** The channel a castle has, if its site has one. Which way it is crossed goes by the seed alone, not by the attempt. */
export function channelFor({ siteKind, scales }: Pick<CastleRecipe, 'siteKind' | 'scales'>, seed: number, isRound: boolean): ChannelPlan | null {
  if (siteKind !== 'river' && siteKind !== 'gorge') return null;
  // A castle laid out round its middle has its keep there, and so has one whose keep is a large eight-sided one.
  const isMiddle = isRound || scales > 1;
  return { kind: siteKind, lowest: siteKind === 'river' ? 2 : 1, keepOnBridge: isMiddle || createRng(seed ^ 0x6b1d6e)() < KEEP_ON_BRIDGE };
}

/** The way the channel runs in every plan: across the way in through the gate, which is the diagonal x = y. */
export const CHANNEL_ANGLE = (3 * Math.PI) / 4;

export const isInChannel = (lattice: Lattice, cell: number) => Math.abs(lattice.a(cell)) <= CHANNEL_REACH;

/** The cells over the channel that carry the castle: not where there is only a corridor's own narrow bridge, or nothing. */
export function carriedCells(building: Building, lowest: number): number[] {
  const { owner, lattice, rooms } = building;
  return Array.from({ length: lattice.count }, (_, cell) => cell).filter((cell) => {
    if (!building.channel[cell]) return false;
    const isBuilt = (floor: number) => owner[floor][cell] === SOLID || (owner[floor][cell] >= 0 && rooms[owner[floor][cell]].kind !== 'bridge');
    // What was a narrow bridge may have been built over since.
    return isBuilt(lowest) || (owner[lowest][cell] >= 0 && isBuilt(lowest + 1));
  });
}

/** Cells joined side by side, in groups. */
export function joined(lattice: Lattice, cells: readonly number[]): number[][] {
  const left = new Set(cells);
  return cells.flatMap((first) => {
    if (!left.delete(first)) return [];
    const group = [first];
    for (const cell of group) for (const n of lattice.neighbours[cell]) if (left.delete(n)) group.push(n);
    return [group];
  });
}

/**
 * Where piers stand in the channel under a group of cells. Along each side of the group, and in rows between, there is
 * one at every end that does not lie on a bank, and more between so that no arch is too long. What goes all the way
 * across needs one row only, in midstream.
 */
export function piersInChannel(lattice: Lattice, cells: readonly number[]): Point[] {
  const group = new Set(cells);
  const reach = CHANNEL_REACH;
  const bs = cells.map(lattice.b);
  const [first, last] = [Math.min(...bs), Math.max(...bs)];
  /** Which rows of a column are carried, as text, to tell where that changes. */
  const profile = (b: number) => Array.from({ length: 2 * reach + 1 }, (_, i) => (group.has(lattice.at(i - reach, b)) ? '1' : '0')).join('');
  const at = (a: number, b: number): Point => {
    const [[x, y], [s, t], [p, q]] = [centreOf(lattice, lattice.at(0, 0)), centreOf(lattice, lattice.at(1, 0)), centreOf(lattice, lattice.at(0, 1))];
    return [x + (s - x) * a + (p - x) * b, y + (t - y) * a + (q - y) * b];
  };
  const piers = new Map<string, Point>();
  /** The piers on a line across the channel, for the rows carried beside it. Rows are cells, and piers stand between cells or in the middle of one. */
  const row = (rows: string, line: number) => {
    for (const { 0: run, index } of rows.matchAll(/1+/g)) {
      const [from, to] = [index - reach - 0.5, index - reach - 0.5 + run.length];
      const spans = Math.ceil((to - from) / LONGEST_SPAN);
      for (let i = 0; i <= spans; i++) {
        const a = from + ((to - from) * i) / spans;
        if (Math.abs(a) < reach + 0.5) piers.set(`${a.toFixed(2)} ${line.toFixed(2)}`, at(a, line));
      }
    }
  };
  const either = (one: string, other: string) => [...one].map((carried, i) => (carried === '1' || other[i] === '1' ? '1' : '0')).join('');
  for (let start = first; start <= last;) {
    let end = start;
    while (end < last && profile(end + 1) === profile(start)) end++;
    const bays = Math.ceil((end - start + 1) / LONGEST_SPAN);
    for (let i = 1; i < bays; i++) row(profile(start), start - 0.5 + ((end - start + 1) * i) / bays);
    row(either(profile(start - 1), profile(start)), start - 0.5);
    if (end === last) row(profile(end), end + 0.5);
    start = end + 1;
  }
  return [...piers.values()];
}
