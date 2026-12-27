// Dog's push (docs/PUSH.md), as plain numbers: a floor of squares, crates on it, plates to hold down, and the dog. The dog
// walks a square at a time; walking into a crate pushes it a square, if the square beyond is floor; stepping back from the
// crate it holds pulls it after, if there is room behind. A pull, like a push, moves one crate one square. No drawing here.

/** A floor of squares in rows. Columns go right and rows go away from the camera. */
export interface Board {
  readonly width: number;
  readonly height: number;
  /** For each square, 1 if it can be walked on. */
  readonly open: Uint8Array;
  /** The squares with plates. As many crates as plates. */
  readonly plates: readonly number[];
}

/** Where the dog is, and the crates, sorted. Squares are numbered row by row: `row * width + column`. */
export interface PushState {
  readonly dog: number;
  readonly crates: readonly number[];
}

/** Away from the camera, right, near and left. */
export type Way = 0 | 1 | 2 | 3;
export const WAYS: readonly Way[] = [0, 1, 2, 3];
export const AHEAD: readonly (readonly [column: number, row: number])[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export const backOf = (way: Way): Way => ((way + 2) % 4) as Way;

/** The square a way leads to from another, or -1 off the board. */
export function next({ width, height }: Pick<Board, 'width' | 'height'>, square: number, way: Way): number {
  const [column, row] = [square % width + AHEAD[way][0], Math.floor(square / width) + AHEAD[way][1]];
  return column < 0 || row < 0 || column >= width || row >= height ? -1 : row * width + column;
}

const sorted = (squares: readonly number[]) => [...squares].sort((a, b) => a - b);

export type StepKind = 'walk' | 'push' | 'pull' | 'blocked';

/**
 * One step of the dog. With `holding`, a step straight back from a crate pulls it after the dog. Any other step is a walk
 * or a push, and holding lets go.
 */
export function step(board: Board, state: PushState, way: Way, holding: boolean): { state: PushState; what: StepKind; crate?: { from: number; to: number } } {
  const free = (square: number) => square >= 0 && board.open[square] === 1 && !state.crates.includes(square);
  const ahead = next(board, state.dog, way);
  if (ahead < 0 || !board.open[ahead]) return { state, what: 'blocked' };
  if (state.crates.includes(ahead)) {
    const beyond = next(board, ahead, way);
    if (!free(beyond)) return { state, what: 'blocked' };
    return { state: { dog: ahead, crates: sorted(state.crates.map((one) => (one === ahead ? beyond : one))) }, what: 'push', crate: { from: ahead, to: beyond } };
  }
  const behind = next(board, state.dog, backOf(way));
  if (holding && behind >= 0 && state.crates.includes(behind)) {
    return { state: { dog: ahead, crates: sorted(state.crates.map((one) => (one === behind ? state.dog : one))) }, what: 'pull', crate: { from: behind, to: state.dog } };
  }
  return { state: { ...state, dog: ahead }, what: 'walk' };
}

export const isSolved = (board: Board, crates: readonly number[]): boolean => board.plates.every((plate) => crates.includes(plate));

/** Working space for the searches, which make a great many states: whether a square has a crate, and a stack. */
let occupied = new Uint8Array(0);
let stack = new Int32Array(0);
function makeRoom(size: number) {
  if (occupied.length < size) [occupied, stack] = [new Uint8Array(size), new Int32Array(size)];
}

/** The squares the dog can walk to without moving a crate, and the lowest of them, which names where it is for a search. */
export function reach(board: Board, crates: readonly number[], from: number): { seen: Uint8Array; lowest: number } {
  const { open, width, height } = board;
  makeRoom(open.length);
  for (const crate of crates) occupied[crate] = 1;
  const seen = new Uint8Array(open.length);
  let top = 0;
  stack[top++] = from;
  seen[from] = 1;
  let lowest = from;
  while (top) {
    const square = stack[--top];
    if (square < lowest) lowest = square;
    const [column, row] = [square % width, (square / width) | 0];
    // Away, right, near and left, unrolled.
    if (row + 1 < height) visit(square + width);
    if (column + 1 < width) visit(square + 1);
    if (row > 0) visit(square - width);
    if (column > 0) visit(square - 1);
  }
  for (const crate of crates) occupied[crate] = 0;
  return { seen, lowest };

  function visit(to: number) {
    if (!seen[to] && open[to] && !occupied[to]) {
      seen[to] = 1;
      stack[top++] = to;
    }
  }
}

/** One move of a crate: which crate, which way, and whether it was pushed or pulled. */
export interface Move { readonly crate: number; readonly way: Way; readonly kind: 'push' | 'pull' }

/** A state as one number, for searches: each crate and where the dog can get to, in 7 bits each. */
const keyOf = (crates: readonly number[], lowest: number): number => crates.reduce((key, crate) => key * 128 + crate, lowest);

/**
 * Every move of a crate the dog can make from where it can walk to, and where that leaves it. `pulls` and `pushes` say
 * which kinds are allowed: the moves played backwards are the same two kinds turned round.
 */
export function movesFrom(board: Board, crates: readonly number[], seen: Uint8Array): { move: Move; crates: number[]; dog: number }[] {
  makeRoom(board.open.length);
  for (const crate of crates) occupied[crate] = 1;
  const free = (square: number) => square >= 0 && board.open[square] === 1 && !occupied[square];
  const found: { move: Move; crates: number[]; dog: number }[] = [];
  const moved = (from: number, to: number) => {
    const own = crates.slice();
    own[own.indexOf(from)] = to;
    // Few crates: kept in order by insertion.
    for (let i = 1; i < own.length; i++) for (let j = i; j > 0 && own[j - 1] > own[j]; j--) [own[j - 1], own[j]] = [own[j], own[j - 1]];
    return own;
  };
  for (const crate of crates) {
    for (const way of WAYS) {
      const behind = next(board, crate, backOf(way));
      const ahead = next(board, crate, way);
      // Pushed: the dog behind it, the square ahead free.
      if (behind >= 0 && seen[behind] && free(ahead)) found.push({ move: { crate, way, kind: 'push' }, crates: moved(crate, ahead), dog: crate });
      // Pulled: the dog ahead of it, and the square beyond the dog free to step back into.
      const beyond = ahead >= 0 ? next(board, ahead, way) : -1;
      if (ahead >= 0 && seen[ahead] && free(beyond)) found.push({ move: { crate, way, kind: 'pull' }, crates: moved(crate, ahead), dog: beyond });
    }
  }
  for (const crate of crates) occupied[crate] = 0;
  return found;
}

/** The fewest moves of crates that hold every plate down, from a state, or undefined if they never can. */
export function solve(board: Board, start: PushState, most = 60): Move[] | undefined {
  if (isSolved(board, start.crates)) return [];
  const first = reach(board, start.crates, start.dog);
  const came = new Map<number, { from: number; move: Move } | null>([[keyOf(start.crates, first.lowest), null]]);
  let layer = [{ crates: start.crates, dog: start.dog, seen: first.seen, key: keyOf(start.crates, first.lowest) }];
  for (let depth = 0; depth < most && layer.length; depth++) {
    const after: typeof layer = [];
    for (const { crates, seen, key } of layer) {
      for (const { move, crates: moved, dog } of movesFrom(board, crates, seen)) {
        const own = reach(board, moved, dog);
        const nextKey = keyOf(moved, own.lowest);
        if (came.has(nextKey)) continue;
        came.set(nextKey, { from: key, move });
        if (isSolved(board, moved)) {
          const moves: Move[] = [];
          for (let at = came.get(nextKey); at; at = came.get(at.from)) moves.unshift(at.move);
          return moves;
        }
        after.push({ crates: moved, dog, seen: own.seen, key: nextKey });
      }
    }
    layer = after;
  }
  return undefined;
}

/** A board drawn by hand, the far row first: `#` stone, `.` floor, `_` a plate, `C` a crate, `B` a crate on a plate, `D` the dog. */
export function boardOf(rows: readonly string[]): { board: Board; state: PushState } {
  const height = rows.length;
  const width = Math.max(...rows.map((row) => row.length));
  const open = new Uint8Array(width * height);
  const plates: number[] = [];
  const crates: number[] = [];
  let dog = -1;
  rows.forEach((line, i) => {
    const row = height - 1 - i;
    [...line].forEach((mark, column) => {
      const square = row * width + column;
      if (mark !== '#' && mark !== ' ') open[square] = 1;
      if (mark === '_' || mark === 'B') plates.push(square);
      if (mark === 'C' || mark === 'B') crates.push(square);
      if (mark === 'D') dog = square;
    });
  });
  return { board: { width, height, open, plates: sorted(plates) }, state: { dog, crates: sorted(crates) } };
}

/** A puzzle: the floor and its plates, where the dog and the crates begin, and how hard it is. */
export interface Puzzle {
  readonly board: Board;
  readonly start: PushState;
  /** Moves of crates in the best solution. */
  readonly best: number;
  /** First moves that lead no nearer to a solution. */
  readonly falseStarts: number;
  /** Where it was chosen for needing thought: how many of a greedy player's moves go the long way, and how often such a player fails, 0 to 1. */
  readonly detours?: number;
  readonly greedyFails?: number;
  /** Squares of the floor where barrels stand, which can't be moved: stone, for the puzzle. */
  readonly barrels?: readonly number[];
}

/**
 * How far every state is from a solution, by searching backwards from the solved ones: crates on every plate, the dog
 * anywhere it can stand. A push played backwards is a pull, and a pull a push, so the moves are the same two kinds.
 * Only as deep as `most`.
 */
export function distancesToSolved(board: Board, most: number): { depth: Map<number, number>; states: { crates: number[]; dog: number; depth: number }[] } {
  const depth = new Map<number, number>();
  const states: { crates: number[]; dog: number; depth: number }[] = [];
  const crates = sorted(board.plates);
  let layer: { crates: number[]; seen: Uint8Array }[] = [];
  const done = new Uint8Array(board.open.length);
  for (let square = 0; square < board.open.length; square++) {
    if (!board.open[square] || crates.includes(square) || done[square]) continue;
    const own = reach(board, crates, square);
    own.seen.forEach((is, at) => { if (is) done[at] = 1; });
    depth.set(keyOf(crates, own.lowest), 0);
    states.push({ crates, dog: square, depth: 0 });
    layer.push({ crates, seen: own.seen });
  }
  for (let d = 1; d <= most && layer.length; d++) {
    const after: typeof layer = [];
    for (const { crates: from, seen } of layer) {
      for (const { crates: moved, dog } of movesFrom(board, from, seen)) {
        const own = reach(board, moved, dog);
        const key = keyOf(moved, own.lowest);
        if (depth.has(key)) continue;
        depth.set(key, d);
        states.push({ crates: moved, dog, depth: d });
        after.push({ crates: moved, seen: own.seen });
      }
    }
    layer = after;
  }
  return { depth, states };
}

/** How far a state is from a solution, if it is within the search. */
export function distanceOf(board: Board, depth: Map<number, number>, state: PushState): number | undefined {
  return depth.get(keyOf(state.crates, reach(board, state.crates, state.dog).lowest));
}

/**
 * A puzzle on a floor with `count` crates whose best solution takes between `best[0]` and `best[1]` moves, made by playing
 * backwards from the solution: plates are laid, and the crates are taken off them by moves played backwards. The dog
 * begins at `entry`. Of those that fit, the one with the most false starts is likeliest. Undefined if none fits.
 */
/** So many of the likeliest starts are played greedily, to find the one that most needs thinking. */
const CANDIDATES = 40;

/**
 * How to tell how much a start needs thinking (greedy.ts): how many of a greedy player's moves go the long way, and how
 * a greedy player does in `most` seconds. Given to `makePuzzle` from outside, so that this file needs nothing of that one.
 */
export interface Thinking {
  readonly most: number;
  /** So many squares of the floor made into things that can't be moved, such as stacked barrels, and so many ways of laying them tried. */
  readonly stones?: number;
  readonly layouts?: number;
  detoursOf(board: Board, depth: Map<number, number>, start: PushState, most: number): number;
  play(board: Board, start: PushState, most: number, rng: () => number): { isSolved: boolean };
}

export function makePuzzle(open: Board['open'], width: number, height: number, entry: number, count: number, best: readonly [number, number], rng: () => number, tries = 12, thinking?: Thinking): Puzzle | undefined {
  if (!thinking?.stones) return makeOne(open, width, height, entry, count, best, rng, tries, thinking);
  // Things that can't be moved, laid in several ways: the puzzle that most needs thinking of all of them.
  let chosen: Puzzle | undefined;
  for (let layout = 0; layout < (thinking.layouts ?? 1); layout++) {
    const laid = withStones(open, width, height, entry, thinking.stones, rng);
    const made = makeOne(laid, width, height, entry, count, best, rng, tries, thinking);
    const puzzle = made && { ...made, barrels: [...laid.keys()].filter((square) => open[square] && !laid[square]) };
    if (puzzle && (!chosen || worthOf(puzzle) > worthOf(chosen))) chosen = puzzle;
  }
  return chosen ?? makeOne(open, width, height, entry, count, best, rng, tries, thinking);
}

const worthOf = ({ detours = 0, greedyFails = 0 }: Puzzle) => detours * 2 + greedyFails * 16;

/** `open` with `count` more of its squares made stone, at random, keeping the way in clear and every square joined to it. */
export function withStones(open: Board['open'], width: number, height: number, entry: number, count: number, rng: () => number): Uint8Array {
  const laid = Uint8Array.from(open);
  for (let tries = 0, made = 0; made < count && tries < count * 20; tries++) {
    const square = Math.floor(rng() * laid.length);
    // Not on the way in or the square before it.
    if (!laid[square] || square === entry || square === entry + width) continue;
    laid[square] = 0;
    const joined = new Uint8Array(laid.length);
    const queue = [entry];
    joined[entry] = 1;
    for (let i = 0; i < queue.length; i++) {
      for (const way of WAYS) {
        const to = next({ width, height }, queue[i], way);
        if (to >= 0 && laid[to] && !joined[to]) {
          joined[to] = 1;
          queue.push(to);
        }
      }
    }
    if (queue.length === laid.reduce((sum, one) => sum + one, 0)) made++;
    else laid[square] = 1;
  }
  return laid;
}

function makeOne(open: Board['open'], width: number, height: number, entry: number, count: number, best: readonly [number, number], rng: () => number, tries: number, thinking?: Thinking): Puzzle | undefined {
  const floor = [...open.keys()].filter((square) => open[square] && square !== entry);
  for (let attempt = 0; attempt < tries; attempt++) {
    // Plates where the seed puts them, never on the way in.
    const plates: number[] = [];
    while (plates.length < count && plates.length < floor.length) {
      const square = floor[Math.floor(rng() * floor.length)];
      if (!plates.includes(square)) plates.push(square);
    }
    const board: Board = { width, height, open, plates: sorted(plates) };
    const { depth, states } = distancesToSolved(board, best[1] + 1);
    const fits = states.filter((one) => one.depth >= best[0] && one.depth <= best[1] && !one.crates.includes(entry) && reach(board, one.crates, entry).seen[one.dog]);
    if (!fits.length) continue;
    const scored = fits.map((one) => {
      const start = { dog: entry, crates: one.crates };
      const firsts = movesFrom(board, one.crates, reach(board, one.crates, entry).seen);
      const falseStarts = firsts.filter(({ crates, dog }) => (distanceOf(board, depth, { dog, crates }) ?? Infinity) >= one.depth).length;
      // Crates that begin on their plates make a puzzle look done.
      const onPlates = one.crates.filter((crate) => plates.includes(crate)).length;
      return { start, best: one.depth, falseStarts, worth: falseStarts + one.depth * 0.5 - onPlates * 3 + rng() * 2 };
    }).sort((a, b) => b.worth - a.worth);
    if (!thinking) {
      const { start, best: moves, falseStarts } = scored[0];
      return { board, start, best: moves, falseStarts };
    }
    // Of the likeliest, the one that most needs thinking: where going greedily goes the long way most often, and where a
    // player who goes greedily, beginning again whenever it goes round, does not finish within `thinking.most` seconds.
    const judged = scored.slice(0, CANDIDATES).map((one) => {
      const detours = thinking.detoursOf(board, depth, one.start, one.best * 3);
      const fails = thinking.play(board, one.start, thinking.most, rng).isSolved ? 0 : 1;
      return { ...one, detours, fails, worth: one.worth + detours * 2 + fails * 16 };
    }).sort((a, b) => b.worth - a.worth);
    const { start, best: moves, falseStarts, detours, fails } = judged[0];
    return { board, start, best: moves, falseStarts, detours, greedyFails: fails };
  }
  return undefined;
}

/** The dog's way to a square without moving a crate, as steps, or undefined if it can't get there. */
export function walkTo(board: Board, state: PushState, to: number): Way[] | undefined {
  if (state.dog === to) return [];
  const from = new Int32Array(board.open.length).fill(-1);
  const by = new Int8Array(board.open.length);
  from[state.dog] = state.dog;
  const queue = [state.dog];
  for (let i = 0; i < queue.length; i++) {
    for (const way of WAYS) {
      const square = next(board, queue[i], way);
      if (square < 0 || from[square] >= 0 || !board.open[square] || state.crates.includes(square)) continue;
      [from[square], by[square]] = [queue[i], way];
      if (square === to) {
        const ways: Way[] = [];
        for (let at = to; at !== state.dog; at = from[at]) ways.unshift(by[at] as Way);
        return ways;
      }
      queue.push(square);
    }
  }
  return undefined;
}

/** The steps that make one move of a crate from a state: the walk to it, and the push or the pull. Each step says whether it holds. */
export function stepsOf(board: Board, state: PushState, { crate, way, kind }: Move): { way: Way; holding: boolean }[] | undefined {
  const stand = next(board, crate, kind === 'push' ? backOf(way) : way);
  const walk = walkTo(board, state, stand);
  return walk && [...walk.map((one) => ({ way: one, holding: false })), { way, holding: kind === 'pull' }];
}
