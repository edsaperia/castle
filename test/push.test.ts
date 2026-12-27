import { describe, expect, it } from 'vitest';
import { ROUNDS } from '../src/minigames/frame';
import { PUSH } from '../src/minigames/push/measures';
import { boardOf, isSolved, makePuzzle, solve, step, stepsOf, type Board, type Move, type PushState } from '../src/minigames/push/puzzle';
import { createRng } from '../src/rng';
import { pushing } from '../src/minigames/push/onPage';
import type { PushFloor } from '../src/minigames/push/place';
import { startPush, wayOf, type PushRun } from '../src/minigames/push/run';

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

describe('the push played', () => {
  // Pushing the stick for one tick starts a step; ticks then let it finish (a walk takes 0.24 s, a push 0.42, a pull 0.5).
  const TICK = 1 / 60;
  const stick = (way: number) => ({ right: [0, 1, 0, -1][way], up: [1, 0, -1, 0][way], press: false, isHeld: false });
  const tap = (way?: number) => ({ ...(way === undefined ? { right: 0, up: 0 } : stick(way)), press: true, isHeld: true });
  const still = { right: 0, up: 0, press: false, isHeld: false };
  const finish = (run: PushRun) => { for (let i = 0; i < 60 && run.moving; i++) run.tick(TICK, still); };
  const go = (run: PushRun, way: number) => { run.tick(TICK, stick(way)); finish(run); };
  // A crate against the left wall, its plate two squares to its right, and the dog beyond that.
  const lane = () => {
    const { board, state } = boardOf(['######', '#C._D#', '######']);
    return startPush({ board, start: state, best: 2, falseStarts: 0 }, 1, 25);
  };

  it('snaps the stick to the nearer of a row or a column, and ignores a small push', () => {
    expect(wayOf(0.1, 0.9)).toBe(0);
    expect(wayOf(0.8, -0.5)).toBe(1);
    expect(wayOf(-0.3, -0.7)).toBe(2);
    expect(wayOf(-0.9, 0.2)).toBe(3);
    expect(wayOf(0.2, 0.2)).toBeUndefined();
  });

  it('takes hold with a tap, pulls by backing away, and holds every plate in the fewest moves', () => {
    const run = lane();
    go(run, LEFT);
    go(run, LEFT);
    // Beside the crate now, facing it. A tap takes hold, and backing away pulls it twice, on to its plate.
    expect(run.facing).toBe(LEFT);
    run.tick(TICK, tap());
    expect(run.holding).toBe(true);
    go(run, RIGHT);
    expect(run.moves).toBe(1);
    expect(run.holding).toBe(true);
    go(run, RIGHT);
    expect(run.moves).toBe(2);
    // Every plate held: it is over once the dog has stood proud for 2.4 s, in the fewest moves, and quickly.
    for (let i = 0; i < 180; i++) run.tick(TICK, still);
    expect(run.result).toMatchObject({ grade: 'well', clean: 1, mistakes: 0 });
  });

  it('keeps a tap made while a step is under way, and acts on it when the step ends', () => {
    const run = lane();
    go(run, LEFT);
    go(run, LEFT);
    run.tick(TICK, tap());
    // Backing away pulls; a tap just after, while the crate is still sliding, lets go once it has.
    run.tick(TICK, stick(RIGHT));
    expect(run.moving?.what).toBe('pull');
    run.tick(TICK, tap());
    finish(run);
    run.tick(TICK, still);
    expect(run.holding).toBe(false);
  });

  it('takes hold of the crate the stick points at without pushing it', () => {
    const { board, state } = boardOf(['######', '#..C.#', '#.CD.#', '######']);
    const run = startPush({ board, start: state, best: 1, falseStarts: 0 }, 1, 25);
    // Two crates beside the dog: away, and to the left with floor beyond it. Pointing left and tapping takes that one, and
    // pushes nothing, though it could go.
    run.tick(TICK, tap(LEFT));
    expect(run).toMatchObject({ holding: true, facing: LEFT, moving: undefined, state });
  });

  it('says so when a tap finds no crate beside the dog', () => {
    const { board, state } = boardOf(['#####', '#D..#', '#..C#', '#####']);
    const run = startPush({ board, start: state, best: 1, falseStarts: 0 }, 1, 25);
    run.tick(TICK, tap());
    expect(run.holding).toBe(false);
    expect(run.happenings.at(-1)?.kind).toBe('nothing to hold');
  });

  it('undoes the last move of a crate, once, and begins again from the start', () => {
    const run = lane();
    go(run, LEFT);
    go(run, LEFT);
    run.tick(TICK, tap());
    go(run, RIGHT);
    const after = run.state;
    expect(run.canUndo).toBe(true);
    run.undo();
    expect(run.state.crates).toEqual(lane().state.crates);
    expect(run.state.dog).not.toBe(after.dog);
    expect(run.canUndo).toBe(false);
    // An undone move still counts: it is never "in the fewest" after one.
    expect(run.moves).toBe(1);
    run.beginAgain();
    expect(run.state).toEqual(lane().puzzle.start);
    expect(run.again).toBe(1);
  });

  it('shows the next move of the best solution after twice the par, and then grades it badly at best', () => {
    const run = lane();
    for (let i = 0; i < 50 * 60 - 1; i++) run.tick(TICK, still);
    expect(run.help).toBeUndefined();
    run.tick(TICK * 2, still);
    // The crate is pulled to the right.
    expect(run.help).toEqual({ crate: board1Crate(), way: RIGHT, kind: 'pull' });
    go(run, LEFT);
    go(run, LEFT);
    run.tick(TICK, tap());
    go(run, RIGHT);
    go(run, RIGHT);
    for (let i = 0; i < 180; i++) run.tick(TICK, still);
    expect(run.result?.grade).toBe('badly');
  });

  it('asks the dog for its own movements: pull, push, leaning on one that will not go, and proud at the end', () => {
    // Only where the floor lies matters to the body.
    const at = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
    const floor = { width: 6, origin: { x: 0, y: 0, z: 0 }, right: { x: 1, y: 0, z: 0 }, away: { x: 0, y: 0, z: -1 }, entry: 0, camera: at, close: at } as unknown as PushFloor;
    const play = (run: PushRun) => pushing(floor, run).body.doing.play;
    const run = lane();
    run.tick(TICK, stick(LEFT));
    expect(play(run)).toBeUndefined();
    finish(run);
    go(run, LEFT);
    run.tick(TICK, tap());
    run.tick(TICK, stick(RIGHT));
    expect(run.moving?.what).toBe('pull');
    expect(play(run)).toBe('pull');
    finish(run);
    // Let go: walking back into it pushes it back against the wall, and then it will not go.
    run.tick(TICK, tap());
    run.tick(TICK, still);
    run.tick(TICK, stick(LEFT));
    expect(run.moving?.what).toBe('push');
    expect(play(run)).toBe('push');
    finish(run);
    run.tick(TICK, stick(LEFT));
    finish(run);
    expect(run.happenings.at(-1)?.kind).toBe('blocked');
    expect(play(run)).toBe('lean on it');
    // Some time after the last try, it stands as before.
    for (let i = 0; i < 60; i++) run.tick(TICK, still);
    expect(play(run)).toBeUndefined();
    // Back on to its plate by two pulls, and it is over: proud.
    run.tick(TICK, tap());
    go(run, RIGHT);
    go(run, RIGHT);
    run.tick(TICK, still);
    expect(run.took).toBeLessThan(run.time);
    expect(play(run)).toBe('proud');
  });

  /** In the lane, the crate is in column 1 of row 1, and the board is 6 wide. */
  const board1Crate = () => 6 + 1;
});
