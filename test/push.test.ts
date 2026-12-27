import { describe, expect, it } from 'vitest';
import { ROUNDS } from '../src/minigames/frame';
import { PUSH } from '../src/minigames/push/measures';
import { boardOf, isSolved, makePuzzle, solve, step, stepsOf, type Board, type Move, type PushState } from '../src/minigames/push/puzzle';
import { createRng } from '../src/rng';

// Boards drawn by hand, the far row first: '#' stone, '.' floor, '_' a plate, 'C' a crate, 'D' the dog, 'B' a crate on a
// plate. Columns go right and rows go away from the camera, so the last line drawn is row 0. Moves: 0 away, 1 right,
// 2 near, 3 left.
const [AWAY, RIGHT, , LEFT] = [0, 1, 2, 3] as const;

describe('the rules of a push', () => {
  it('walks on floor, and not into stone', () => {
    const { board, state } = boardOf(['#####', '#...#', '#D..#', '#####']);
    const at = (s: PushState) => [s.dog % board.width, Math.floor(s.dog / board.width)];
    expect(at(state)).toEqual([1, 1]);
    const walked = step(board, state, RIGHT, false);
    expect(walked.what).toBe('walk');
    expect(at(walked.state)).toEqual([2, 1]);
    expect(step(board, state, LEFT, false)).toMatchObject({ what: 'blocked', state });
    expect(at(step(board, state, AWAY, false).state)).toEqual([1, 2]);
  });

  it('pushes a crate one square ahead into floor, but not into stone or another crate', () => {
    const { board, state } = boardOf(['#######', '#.....#', '#DC.C.#', '#######']);
    const pushed = step(board, state, RIGHT, false);
    expect(pushed.what).toBe('push');
    // The dog takes the crate's square, and the crate the next.
    expect(pushed.state.dog).toBe(board.width + 2);
    expect(pushed.state.crates).toEqual([board.width + 3, board.width + 4].sort((a, b) => a - b));
    // Two crates in a row do not move.
    expect(step(board, pushed.state, RIGHT, false)).toMatchObject({ what: 'blocked', state: pushed.state });
    const { board: tight, state: atWall } = boardOf(['####', '#DC#', '####']);
    expect(step(tight, atWall, RIGHT, false).what).toBe('blocked');
  });

  it('pulls the crate it holds by stepping back from it, if there is room behind', () => {
    const { board, state } = boardOf(['######', '#..DC#', '######']);
    // Not holding, stepping back is a walk, and the crate stays.
    expect(step(board, state, LEFT, false)).toMatchObject({ what: 'walk', state: { crates: [board.width + 4] } });
    const pulled = step(board, state, LEFT, true);
    expect(pulled.what).toBe('pull');
    expect(pulled.state).toEqual({ dog: board.width + 2, crates: [board.width + 3] });
    // With stone behind, there is no room to pull.
    const { board: tight, state: wall } = boardOf(['#####', '#DC.#', '#####']);
    expect(step(tight, wall, LEFT, true).what).toBe('blocked');
    // Holding, a step to the side lets go and walks.
    const { board: open, state: free } = boardOf(['#####', '#...#', '#DC.#', '#####']);
    expect(step(open, free, AWAY, true).what).toBe('walk');
  });
});

describe('the best solution', () => {
  it('is one push for a crate before its plate', () => {
    const { board, state } = boardOf(['######', '#DC_.#', '######']);
    expect(solve(board, state)?.length).toBe(1);
  });

  it('is nothing when every plate is held already', () => {
    const { board, state } = boardOf(['#####', '#DB.#', '#####']);
    expect(solve(board, state)).toEqual([]);
  });

  it('counts a pull as a move: a crate against the wall, its plate away from the wall, is pulled there', () => {
    // The dog cannot get behind it to push, so it pulls: once, and twice for a plate two squares off.
    const { board, state } = boardOf(['######', '#C_.D#', '######']);
    expect(solve(board, state)?.length).toBe(1);
    const { board: further, state: two } = boardOf(['######', '#C._D#', '######']);
    expect(solve(further, two)?.length).toBe(2);
  });

  it('has none where the crate can never reach its plate', () => {
    // In a pocket only the crate's own square opens into, the dog can bring the crate in only by walking in first, and
    // then the crate shuts it in: so the plate at the pocket's end can never be held.
    const { board, state } = boardOf([
      '#####',
      '#C..#',
      '#.#.#',
      '#_#D#',
      '#####',
    ]);
    expect(solve(board, state)).toBeUndefined();
  });
});

/** Floors of the kinds a castle's rooms give: bare, with pillars, and with a corner taken by furniture. */
function floorOf(width: number, height: number, kind: 'bare' | 'pillars' | 'corner'): Uint8Array {
  const open = new Uint8Array(width * height).fill(1);
  if (kind === 'pillars') for (const [c, r] of [[1, 2], [width - 2, 2], [1, height - 2], [width - 2, height - 2]]) open[r * width + c] = 0;
  if (kind === 'corner') for (let r = height - 2; r < height; r++) for (let c = width - 2; c < width; c++) open[r * width + c] = 0;
  return open;
}

describe('the puzzles made', () => {
  const play = (board: Board, start: PushState, moves: readonly Move[]) => {
    let state = start;
    for (const move of moves) {
      for (const { way, holding } of stepsOf(board, state, move)!) {
        const done = step(board, state, way, holding);
        expect(done.what).not.toBe('blocked');
        state = done.state;
      }
    }
    return state;
  };

  it('can always be solved, in as few moves as they say, within their round\'s band, and by the dog\'s own steps', () => {
    let made = 0;
    for (const round of ROUNDS) {
      const { size: [width, height], crates, best } = PUSH[round];
      for (const kind of ['bare', 'pillars', 'corner'] as const) {
        for (let seed = 1; seed <= (round <= 2 ? 40 : 12); seed++) {
          const entry = Math.floor(width / 2);
          const puzzle = makePuzzle(floorOf(width, height, kind), width, height, entry, crates, best, createRng(seed * 7 + round))!;
          expect(puzzle, `round ${round}, ${kind}, seed ${seed}`).toBeDefined();
          expect(puzzle.start.dog).toBe(entry);
          expect(puzzle.best).toBeGreaterThanOrEqual(best[0]);
          expect(puzzle.best).toBeLessThanOrEqual(best[1]);
          const moves = solve(puzzle.board, puzzle.start)!;
          expect(moves.length).toBe(puzzle.best);
          expect(isSolved(puzzle.board, play(puzzle.board, puzzle.start, moves).crates)).toBe(true);
          made++;
        }
      }
    }
    expect(made).toBe(3 * (40 * 2 + 12 * 3));
  }, 120_000);

  it('are the same for the same seed', () => {
    const make = () => makePuzzle(floorOf(6, 5, 'pillars'), 6, 5, 3, 2, PUSH[2].best, createRng(99));
    expect(make()).toEqual(make());
  });
});
