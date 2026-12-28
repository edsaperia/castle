// Dog's push on the castle's own cells (#94, ruled by Ed: "dog has to move stuff around in the castle so the rest of the
// crew can do stuff"). Plain data: a board of cells joined by arches wide enough for a thing; crates, which are only
// pushed, and sacks, which are only pulled; and what is to be made so: plates held down by crates, and cells cleared of
// everything, such as the passage that Mouse comes through next.
//
// Every position's distance from being done is found once, by searching backwards from every done one: so every start
// offered can be done, Undo can go back as far as one likes, and the moment a position can no longer be done is known.

/**
 * A board: its cells; the cells next to each that the dog walks to, through any way at all, and those that a thing can be
 * moved to, through ways a thing goes through; and the cell straight on beyond.
 */
export interface CellBoard {
  /** Each cell's id in the castle, and its middle in the drawing's coordinates. */
  readonly cells: readonly { readonly id: string; readonly x: number; readonly y: number; readonly z: number;
    /** Its outline, corner by corner, in the drawing's x and z, for its drawing. */
    readonly rim?: readonly (readonly [x: number, z: number])[];
    /** For each side of the outline, from its corner of the same number: a way a thing goes through, one only the dog goes through, or a wall. */
    readonly edges?: readonly ('wide' | 'narrow' | 'wall')[] }[];
  readonly walks: readonly (readonly number[])[];
  readonly next: readonly (readonly number[])[];
  /** From a cell through a cell it walks to, the cell straight on beyond that one walks to, or -1: keyed `from * SIZE + through`. */
  readonly beyond: ReadonlyMap<number, number>;
  /** Cells that must each hold a crate. */
  readonly plates: readonly number[];
  /** Cells that must hold nothing. */
  readonly clear: readonly number[];
  /** Where the dog goes on its way when done, which it must be able to walk to then, if anywhere. */
  readonly exit?: number;
}

export interface CellState {
  readonly dog: number;
  /** Sorted cells. */
  readonly crates: readonly number[];
  readonly sacks: readonly number[];
}

export type CellStep = 'walk' | 'push' | 'pull' | 'blocked';

/** At most so many cells on a board. */
export const SIZE = 64;
const sorted = (cells: readonly number[]) => [...cells].sort((a, b) => a - b);
export const keyOf = ({ dog, crates, sacks }: CellState): string => `${dog}|${crates.join(',')}|${sacks.join(',')}`;
const beyondOf = (board: CellBoard, from: number, through: number) => board.beyond.get(from * SIZE + through) ?? -1;
const isFree = (state: CellState, cell: number) => cell >= 0 && state.dog !== cell && !state.crates.includes(cell) && !state.sacks.includes(cell);

/**
 * The dog goes to a cell next to it, holding the sack there behind it if `holding`. Walking into a crate pushes it on,
 * straight, if the cell beyond is free; walking on from a sack it holds drags it after, into the cell the dog leaves, round
 * a corner too, as a sack is dragged. A sack is never pushed and a crate never pulled.
 */
export function stepCells(board: CellBoard, state: CellState, to: number, holding?: number): { state: CellState; what: CellStep } {
  const { dog } = state;
  if (!board.walks[dog].includes(to)) return { state, what: 'blocked' };
  // A sack comes after the dog only through a way it goes through.
  if (holding !== undefined && holding !== to && state.sacks.includes(holding) && board.next[dog].includes(holding)) {
    if (!isFree(state, to)) return { state, what: 'blocked' };
    return { state: { ...state, dog: to, sacks: sorted(state.sacks.map((one) => (one === holding ? dog : one))) }, what: 'pull' };
  }
  if (state.crates.includes(to)) {
    // On, straight, through a way it goes through.
    const on = beyondOf(board, dog, to);
    if (on < 0 || !board.next[to].includes(on) || !isFree(state, on)) return { state, what: 'blocked' };
    return { state: { ...state, dog: to, crates: sorted(state.crates.map((one) => (one === to ? on : one))) }, what: 'push' };
  }
  if (!isFree(state, to)) return { state, what: 'blocked' };
  return { state: { ...state, dog: to }, what: 'walk' };
}

export const isDone = (board: CellBoard, state: CellState): boolean =>
  board.plates.every((plate) => state.crates.includes(plate)) && board.clear.every((cell) => !state.crates.includes(cell) && !state.sacks.includes(cell))
  && (board.exit === undefined || canWalk(board, state, board.exit));

/** Whether the dog can walk to a cell without moving anything. */
export function canWalk(board: CellBoard, state: CellState, to: number): boolean {
  const reached = new Set([state.dog]);
  for (const cell of reached) {
    if (cell === to) return true;
    for (const next of board.walks[cell]) if (!reached.has(next) && isFree(state, next)) reached.add(next);
  }
  return false;
}

/**
 * While the dog cannot walk to its way on, the cells of the shortest way there as though nothing stood in it, from the cell
 * after its own: what stands on them is what is in the way. Undefined where it can walk there, or there is none.
 */
export function blockedWay(board: CellBoard, state: CellState): number[] | undefined {
  const { exit } = board;
  if (exit === undefined || canWalk(board, state, exit)) return undefined;
  const from = new Map<number, number>([[state.dog, -1]]);
  for (const cell of from.keys()) {
    if (cell === exit) break;
    for (const next of board.walks[cell]) if (!from.has(next)) from.set(next, cell);
  }
  if (!from.has(exit)) return undefined;
  const way: number[] = [];
  for (let cell = exit; cell !== state.dog; cell = from.get(cell)!) way.unshift(cell);
  return way;
}

/** Every state one move from a state: walks, pushes and pulls. */
function forward(board: CellBoard, state: CellState): CellState[] {
  const out: CellState[] = [];
  for (const to of board.walks[state.dog]) {
    const plain = stepCells(board, state, to);
    if (plain.what !== 'blocked') out.push(plain.state);
    for (const sack of state.sacks) {
      if (sack === to || !board.next[state.dog].includes(sack)) continue;
      const pulled = stepCells(board, state, to, sack);
      if (pulled.what === 'pull') out.push(pulled.state);
    }
  }
  return out;
}

/**
 * Every state one move before a state, played backwards: a push backwards is a pull of the crate, and a pull backwards a
 * push of the sack. The ways straight on are taken to go both ways, as they do between tilted squares.
 */
function backward(board: CellBoard, state: CellState): CellState[] {
  const out: CellState[] = [];
  const { dog } = state;
  for (const from of board.walks[dog]) {
    if (!isFree(state, from)) continue;
    // A walk, backwards.
    out.push({ ...state, dog: from });
    // A push that brought the dog here from `from`: the crate is straight on, beyond the dog, and was here.
    const crate = beyondOf(board, from, dog);
    if (crate >= 0 && board.next[dog].includes(crate) && state.crates.includes(crate)) out.push({ ...state, dog: from, crates: sorted(state.crates.map((one) => (one === crate ? dog : one))) });
  }
  // A pull that brought the dog here: the sack is where the dog was, next to it, and was in any cell next to that, through a
  // way it goes through, but this one.
  for (const sack of state.sacks) {
    if (!board.walks[dog].includes(sack)) continue;
    for (const was of board.next[sack]) {
      if (was === dog || !isFree(state, was)) continue;
      out.push({ ...state, dog: sack, sacks: sorted(state.sacks.map((one) => (one === sack ? was : one))) });
    }
  }
  return out;
}

/** Every way of laying `count` things on the cells, but those in `not`. */
function* layings(cells: number, count: number, not: ReadonlySet<number>, from = 0, laid: number[] = []): Generator<number[]> {
  if (laid.length === count) {
    yield laid;
    return;
  }
  for (let cell = from; cell < cells; cell++) if (!not.has(cell)) yield* layings(cells, count, not, cell + 1, [...laid, cell]);
}

/**
 * How many moves every state is from being done, by searching backwards from all the done ones with `crates` crates and
 * `sacks` sacks, as far as `most` moves. A state missing from it is further, or can't be done at all.
 */
export function distancesToDone(board: CellBoard, crates: number, sacks: number, most: number): Map<string, number> {
  const depth = new Map<string, number>();
  let edge: CellState[] = [];
  const cells = board.cells.length;
  const clear = new Set(board.clear);
  // Done: a crate on every plate, the rest anywhere off the cleared cells, and the dog in any free cell.
  for (const onPlates of layings(cells, Math.min(crates, board.plates.length), new Set([...clear, ...[...Array(cells).keys()].filter((cell) => !board.plates.includes(cell))]))) {
    for (const others of layings(cells, crates - onPlates.length, new Set([...clear, ...onPlates]))) {
      const crateCells = sorted([...onPlates, ...others]);
      for (const sackCells of layings(cells, sacks, new Set([...clear, ...crateCells]))) {
        for (let dog = 0; dog < cells; dog++) {
          const state = { dog, crates: crateCells, sacks: sorted(sackCells) };
          if (!isFree({ dog: -1, crates: crateCells, sacks: sackCells }, dog) || !isDone(board, state)) continue;
          const key = keyOf(state);
          if (depth.has(key)) continue;
          depth.set(key, 0);
          edge.push(state);
        }
      }
    }
  }
  for (let moves = 1; moves <= most && edge.length; moves++) {
    const nextEdge: CellState[] = [];
    for (const state of edge) {
      for (const before of backward(board, state)) {
        const key = keyOf(before);
        if (depth.has(key)) continue;
        depth.set(key, moves);
        nextEdge.push(before);
      }
    }
    edge = nextEdge;
  }
  return depth;
}

/** The best next step from a state, by the distances: the one that brings it nearest being done, or undefined if none does. */
export function bestStep(board: CellBoard, depth: ReadonlyMap<string, number>, state: CellState): CellState | undefined {
  const here = depth.get(keyOf(state));
  if (here === undefined || here === 0) return undefined;
  return forward(board, state).find((after) => depth.get(keyOf(after)) === here - 1);
}

/** Moves of things in the best way to be done from a state: pushes and pulls, not walks. */
export function thingMovesOf(board: CellBoard, depth: ReadonlyMap<string, number>, state: CellState): number | undefined {
  let [at, moves] = [state, 0];
  for (let guard = 0; guard < 200; guard++) {
    if (isDone(board, at)) return moves;
    const after = bestStep(board, depth, at);
    if (!after) return undefined;
    if (after.crates.join() !== at.crates.join() || after.sacks.join() !== at.sacks.join()) moves++;
    at = after;
  }
  return undefined;
}

export { forward as cellMovesFrom };
