import { describe, expect, it } from 'vitest';
import { bestStep, canWalk, distancesToDone, isDone, keyOf, SIZE, stepCells, thingMovesOf, type CellBoard, type CellState } from '../src/minigames/push/cells';

// Boards of cells drawn by hand. A row of cells 0..n-1, each next to the one before and after, all wide enough, and straight
// on along the row; `side` adds a cell beside one, joined by a way of its own, with no cell straight on beyond it.
function row(n: number, { plates = [] as number[], clear = [] as number[], side = [] as { at: number; narrow?: boolean }[], exit = undefined as number | undefined } = {}): CellBoard {
  const count = n + side.length;
  const walks: number[][] = Array.from({ length: count }, () => []);
  const next: number[][] = Array.from({ length: count }, () => []);
  const join = (a: number, b: number, isWide = true) => {
    walks[a].push(b); walks[b].push(a);
    if (isWide) { next[a].push(b); next[b].push(a); }
  };
  for (let i = 1; i < n; i++) join(i - 1, i);
  side.forEach(({ at, narrow }, k) => join(at, n + k, !narrow));
  const beyond = new Map<number, number>();
  for (let i = 1; i < n - 1; i++) {
    beyond.set((i - 1) * SIZE + i, i + 1);
    beyond.set((i + 1) * SIZE + i, i - 1);
  }
  return { cells: Array.from({ length: count }, (_, i) => ({ id: `c${i}`, x: i, y: 0, z: 0 })), walks, next, beyond, plates, clear, exit };
}
const at = (dog: number, crates: number[] = [], sacks: number[] = []): CellState => ({ dog, crates, sacks });

describe('the rules on cells', () => {
  it('pushes a crate straight on into a free cell, and not into the end of the row, a sack or another crate', () => {
    const board = row(5);
    expect(stepCells(board, at(0, [1]), 1)).toEqual({ state: at(1, [2]), what: 'push' });
    expect(stepCells(board, at(3, [4]), 4).what).toBe('blocked');
    expect(stepCells(board, at(0, [1], [2]), 1).what).toBe('blocked');
    expect(stepCells(board, at(0, [1, 2]), 1).what).toBe('blocked');
  });

  it('never pulls a crate, and never pushes a sack', () => {
    const board = row(5);
    // Holding is for sacks: backing away from a crate only walks.
    expect(stepCells(board, at(2, [3]), 1, 3)).toEqual({ state: at(1, [3]), what: 'walk' });
    expect(stepCells(board, at(1, [], [2]), 2).what).toBe('blocked');
  });

  it('drags a sack it holds into the cell it leaves, round a corner too, but only through a way a thing goes through', () => {
    const board = row(4, { side: [{ at: 1 }, { at: 2, narrow: true }] });
    // Along the row.
    expect(stepCells(board, at(1, [], [2]), 0, 2)).toEqual({ state: at(0, [], [1]), what: 'pull' });
    // Round the corner: the dog goes into the side cell 4, and the sack follows into 1.
    expect(stepCells(board, at(1, [], [2]), 4, 2)).toEqual({ state: at(4, [], [1]), what: 'pull' });
    // Cell 5 is beside 2 by a doorway: the dog walks through it, a sack in it can't be dragged out through it.
    expect(stepCells(board, at(2), 5).what).toBe('walk');
    expect(stepCells(board, at(2, [], [5]), 1, 5)).toEqual({ state: at(1, [], [5]), what: 'walk' });
  });

  it('is done with a crate on every plate, nothing on the cells to keep clear, and the dog able to walk out', () => {
    const board = row(5, { plates: [3], clear: [1], exit: 2 });
    expect(isDone(board, at(0, [3]))).toBe(true);
    expect(isDone(board, at(0, [2]))).toBe(false);
    expect(isDone(board, at(0, [3], [1]))).toBe(false);
    // With the way out at 4, the crate on its plate at 3 shuts the dog off from it: not done.
    expect(canWalk(board, at(0, [3]), 4)).toBe(false);
    expect(isDone({ ...board, exit: 4 }, at(0, [3]))).toBe(false);
  });
});

describe('the search backwards', () => {
  it('knows the best way from any position: a crate two pushes from its plate', () => {
    // Worked out: the dog at 0, the crate at 1, the plate at 3; push, push: 2 steps and 2 moves of a thing.
    const board = row(5, { plates: [3] });
    const depth = distancesToDone(board, 1, 0, 10);
    expect(depth.get(keyOf(at(0, [1])))).toBe(2);
    expect(thingMovesOf(board, depth, at(0, [1]))).toBe(2);
    expect(bestStep(board, depth, at(0, [1]))).toEqual(at(1, [2]));
  });

  it('a sack across a passage: dragged out of it, into a side cell', () => {
    // Cells 0-1-2-3 in a row, 2 to be kept clear, and a side cell 4 beside 1. Worked out: the dog at 1 holds the sack at
    // 2 and goes into 4, and the sack comes to 1, off the passage. One step.
    const board = row(4, { clear: [2], side: [{ at: 1 }] });
    const depth = distancesToDone(board, 0, 1, 10);
    expect(depth.get(keyOf(at(1, [], [2])))).toBe(1);
    // With the dog at 3, beyond the sack in a dead end, it can't be done: no step leads anywhere and nothing knows it.
    expect(depth.has(keyOf(at(3, [], [2])))).toBe(false);
  });

  it('finds nothing that can be done where a crate stands in a dead end with its plate behind the dog', () => {
    const board = row(4, { plates: [0] });
    const depth = distancesToDone(board, 1, 0, 20);
    expect(depth.has(keyOf(at(1, [3])))).toBe(false);
  });
});
