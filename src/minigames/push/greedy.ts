// A player of Dog's push who does not plan ahead: each time, the move of a crate that leaves the crates nearest their
// plates, each crate to a plate of its own, and of those the one the dog walks least for; never back to where it has
// been, if it can help it, and beginning again when it can't. How often such play goes the long way is how much a puzzle
// needs thinking (docs/PUSH.md).
import { STEP } from './measures';
import { distanceOf, movesFrom, next, reach, WAYS, type Board, type PushState } from './puzzle';

/** It remembers the last so many places it has been, and goes back to none of them if it can help it. */
const MEMORY = 8;
/** Beginning again costs a player this long, in seconds: the press, and a look at the board. */
const AGAIN = 1.5;

/** How far each square is from each plate, walking over floor and through crates: far too many where it can't. */
export function plateDistances(board: Board): Int16Array[] {
  return board.plates.map((plate) => distancesFrom(board, [plate]));
}

function distancesFrom(board: Board, from: readonly number[]): Int16Array {
  const far = new Int16Array(board.open.length).fill(999);
  const queue = [...from];
  for (const plate of queue) far[plate] = 0;
  for (let i = 0; i < queue.length; i++) {
    for (const way of WAYS) {
      const square = next(board, queue[i], way);
      if (square < 0 || !board.open[square] || far[square] <= far[queue[i]] + 1) continue;
      far[square] = far[queue[i]] + 1;
      queue.push(square);
    }
  }
  return far;
}

/** How far the dog walks to each square from where it is, round the crates. */
function walks(board: Board, crates: readonly number[], from: number): Int16Array {
  const far = new Int16Array(board.open.length).fill(-1);
  far[from] = 0;
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    for (const way of WAYS) {
      const square = next(board, queue[i], way);
      if (square < 0 || !board.open[square] || far[square] >= 0 || crates.includes(square)) continue;
      far[square] = far[queue[i]] + 1;
      queue.push(square);
    }
  }
  return far;
}

const keyOf = (state: PushState) => `${state.dog} ${state.crates.join(',')}`;

/** How far the crates are from the plates, each crate to a plate of its own, the best way of sharing them out. */
function nearness(toPlate: readonly Int16Array[], crates: readonly number[]): number {
  const best = (from: number, left: readonly number[]): number => (from === crates.length ? 0
    : Math.min(...left.map((plate, i) => toPlate[plate][crates[from]] + best(from + 1, left.filter((_, j) => j !== i)))));
  return best(0, toPlate.map((_, i) => i));
}

/** The greedy choice from a state, ties broken by `rng`: the next state and how long getting there takes, in seconds. */
function choose(board: Board, toPlate: readonly Int16Array[], state: PushState, rng: () => number, been: ReadonlySet<string>): { state: PushState; seconds: number } | undefined {
  const { seen } = reach(board, state.crates, state.dog);
  const walked = walks(board, state.crates, state.dog);
  let best: { state: PushState; seconds: number; worth: number } | undefined;
  for (const { move, crates, dog } of movesFrom(board, state.crates, seen)) {
    if (been.has(keyOf({ dog, crates }))) continue;
    const near = nearness(toPlate, crates);
    // Where the dog stands to make it: behind the crate for a push, before it for a pull.
    const stand = next(board, move.crate, move.kind === 'push' ? (((move.way + 2) % 4) as typeof move.way) : move.way);
    const steps = walked[stand];
    const worth = near * 1000 + steps + rng() * 0.9;
    if (!best || worth < best.worth) best = { state: { dog, crates }, seconds: steps * STEP.walk + STEP[move.kind], worth };
  }
  return best && { state: best.state, seconds: best.seconds };
}

export interface GreedyPlay {
  readonly isSolved: boolean;
  /** How long it took, or how long it went on before it gave up. */
  readonly seconds: number;
  readonly again: number;
}

/** Plays a puzzle greedily for up to `most` seconds, beginning again each time it comes back to where it has been. */
export function playGreedily(board: Board, start: PushState, most: number, rng: () => number): GreedyPlay {
  const toPlate = plateDistances(board);
  let [seconds, again] = [0, 0];
  let state = start;
  // Only the last few places are remembered: it notices a short circle, and not a long one.
  let recent = [keyOf(start)];
  while (seconds < most) {
    if (board.plates.every((plate) => state.crates.includes(plate))) return { isSolved: true, seconds, again };
    const chosen = choose(board, toPlate, state, rng, new Set(recent));
    if (!chosen) {
      [state, recent] = [start, [keyOf(start)]];
      seconds += AGAIN;
      again++;
      continue;
    }
    state = chosen.state;
    seconds += chosen.seconds;
    recent = [...recent.slice(-(MEMORY - 1)), keyOf(state)];
  }
  return { isSolved: false, seconds, again };
}

/**
 * How much a start needs thinking: going greedily from it, how many moves do not bring it nearer being solved, by the best
 * solution's count, until it is solved, or has nowhere new to go, or has made `most` moves. A move to a state further
 * than `depth` knows counts as one that does not.
 */
export function detoursOf(board: Board, depth: Map<number, number>, start: PushState, most: number): number {
  const toPlate = plateDistances(board);
  const noRandom = () => 0;
  let state = start;
  let far = distanceOf(board, depth, state) ?? Infinity;
  const seen = new Set([keyOf(start)]);
  let detours = 0;
  for (let moves = 0; moves < most && far > 0; moves++) {
    const chosen = choose(board, toPlate, state, noRandom, seen);
    if (!chosen) return detours + 1;
    const after = distanceOf(board, depth, chosen.state) ?? Infinity;
    if (after >= far) detours++;
    seen.add(keyOf(chosen.state));
    [state, far] = [chosen.state, after];
  }
  return detours;
}
