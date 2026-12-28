// The trap floor as plain data: which stones are false, what is heard at each, and what can be worked out from that. A
// floor is only used if it can be crossed from what is heard alone, with never a guess. No drawing, no browser.
import { createRng, type Rng } from '../../rng';
import type { Round } from '../frame';
import { TRAP } from './measures';

/** Stones in rows, counted from the near left. One is crossed from the left, column 0, to the right. */
export interface Board { readonly wide: number; readonly high: number; /** Whether there is a stone there at all: a pillar may stand there. */ readonly open: Uint8Array; /** The rows that Mouse begins on and that the lever is at the end of, where they are not the middle ones. */ readonly rows?: { readonly start: number; readonly lever: number } }

export interface TrapFloor extends Board {
  readonly round: Round;
  readonly seed: number;
  readonly isFalse: Uint8Array;
  /** The stone that Mouse begins on. None beside it is false. */
  readonly start: number;
  /** The row that the lever is at the end of, beyond the last column. */
  readonly lever: number;
  /** How often something has to be worked out on the way. */
  readonly steps: number;
}

/** The stones round one, up to eight. */
export function beside({ wide, high, open }: Board, stone: number): number[] {
  const [column, row] = [stone % wide, Math.floor(stone / wide)];
  const found: number[] = [];
  for (let r = Math.max(0, row - 1); r <= Math.min(high - 1, row + 1); r++) for (let c = Math.max(0, column - 1); c <= Math.min(wide - 1, column + 1); c++) {
    const other = r * wide + c;
    if (other !== stone && open[other]) found.push(other);
  }
  return found;
}

/** What is heard at a stone: how many beside it are false. */
export const heardAt = (floor: TrapFloor, stone: number): number => beside(floor, stone).reduce((sum, other) => sum + floor.isFalse[other], 0);

/** The row nearest the middle that has a stone in a column. */
function middleRow({ wide, high, open }: Board, column: number): number | undefined {
  const off = (row: number) => Math.abs(row - (high - 1) / 2);
  return [...Array(high).keys()].filter((row) => open[row * wide + column]).sort((a, b) => off(a) - off(b))[0];
}

/** Within reach of the lever: at the end of its row, or of one beside it. */
export const isAcross = ({ wide, lever }: TrapFloor, stone: number): boolean => stone % wide === wide - 1 && Math.abs(Math.floor(stone / wide) - lever) <= 1;

/** The stones that are sound for certain once one is trodden on: itself, and where nothing is heard, all beside it, and so on. In the order they are come to, each with how many stones off it is. */
export function opensFrom(floor: TrapFloor, stone: number, isOpen: (stone: number) => boolean): { stone: number; after: number }[] {
  const seen = new Set([stone]);
  const found = [{ stone, after: 0 }];
  for (let i = 0; i < found.length; i++) {
    if (heardAt(floor, found[i].stone) > 0) continue;
    for (const other of beside(floor, found[i].stone)) {
      if (seen.has(other) || isOpen(other)) continue;
      seen.add(other);
      found.push({ stone: other, after: found[i].after + 1 });
    }
  }
  return found;
}

/** What can be worked out from the stones that have been heard: some that must be sound, some that must be false, and how hard a thought it took. */
export interface Worked { readonly sound: readonly number[]; readonly isFalse: readonly number[]; readonly thought: 1 | 2 }

/**
 * The next thing that can be worked out. `opened` are the stones heard, `known` those known to be false, by thought or by
 * falling. First from one number by itself; then, for a thought of 2, from two numbers with stones in common.
 */
export function workOut(floor: TrapFloor, opened: ReadonlySet<number>, known: ReadonlySet<number>, most: 1 | 2 = 2): Worked | undefined {
  /** For every number: the stones beside it not yet known, and how many of them are false. */
  const facts: { of: ReadonlySet<number>; count: number }[] = [];
  for (const stone of opened) {
    const round = beside(floor, stone);
    const unsure = round.filter((other) => !opened.has(other) && !known.has(other));
    if (!unsure.length) continue;
    const count = heardAt(floor, stone) - round.filter((other) => known.has(other)).length;
    if (count === 0) return { sound: unsure, isFalse: [], thought: 1 };
    if (count === unsure.length) return { sound: [], isFalse: unsure, thought: 1 };
    facts.push({ of: new Set(unsure), count });
  }
  if (most < 2) return undefined;
  for (const a of facts) for (const b of facts) {
    if (a === b) continue;
    const onlyA = [...a.of].filter((stone) => !b.of.has(stone));
    if (onlyA.length === a.of.size) continue;
    const onlyB = [...b.of].filter((stone) => !a.of.has(stone));
    // As many more are false round one as it has stones of its own, which may be none: then all of those are, and none of the other's own.
    if (onlyA.length + onlyB.length > 0 && a.count - b.count === onlyA.length) return { sound: onlyB, isFalse: onlyA, thought: 2 };
  }
  return undefined;
}

/** Crosses a floor by thinking alone. How often something had to be worked out, and the hardest thought; undefined if a guess would be needed. */
export function crossByThought(floor: TrapFloor, most: 1 | 2 = 2): { steps: number; hardest: 1 | 2; opened: ReadonlySet<number> } | undefined {
  const opened = new Set(opensFrom(floor, floor.start, () => false).map(({ stone }) => stone));
  const known = new Set<number>();
  let [steps, hardest]: [number, 1 | 2] = [0, 1];
  while (![...opened].some((stone) => isAcross(floor, stone))) {
    const next = workOut(floor, opened, known, most);
    if (!next) return undefined;
    steps++;
    if (next.thought === 2) hardest = 2;
    for (const stone of next.isFalse) known.add(stone);
    for (const stone of next.sound) if (!opened.has(stone)) for (const { stone: other } of opensFrom(floor, stone, (one) => opened.has(one))) opened.add(other);
  }
  return { steps, hardest, opened };
}

/** One floor laid at random. */
function lay(board: Board, round: Round, seed: number, start: number, lever: number, rng: Rng): TrapFloor {
  const isFalse = new Uint8Array(board.open.length);
  const quiet = new Set([start, ...beside(board, start)]);
  const free = [...board.open.keys()].filter((stone) => board.open[stone] && !quiet.has(stone));
  for (let left = Math.round(free.length * TRAP[round].share); left > 0 && free.length; left--) isFalse[free.splice(Math.floor(rng() * free.length), 1)[0]] = 1;
  return { ...board, round, seed, isFalse, start, lever, steps: 0 };
}

/** The floor for a round and a seed: one that can be crossed by thinking, with as much to work out as the round asks, or as near to that as was found. */
export function layFloor(board: Board, round: Round, seed: number): TrapFloor | undefined {
  const rng = createRng((seed * 7331 + round * 97) ^ 0x7a9);
  const { thought, steps: [least, most] } = TRAP[round];
  const [first, last] = board.rows ? [board.rows.start, board.rows.lever] : [middleRow(board, 0), middleRow(board, board.wide - 1)];
  if (first === undefined || last === undefined) return undefined;
  let best: { floor: TrapFloor; off: number } | undefined;
  for (let tries = 0; tries < 500; tries++) {
    const floor = lay(board, round, seed, first * board.wide, last, rng);
    const crossed = crossByThought(floor, thought);
    if (!crossed) continue;
    const off = Math.max(0, least - crossed.steps, crossed.steps - most) + (crossed.hardest < thought ? 2 : 0);
    if (!best || off < best.off) best = { floor: { ...floor, steps: crossed.steps }, off };
    if (off === 0) break;
  }
  return best?.floor;
}
