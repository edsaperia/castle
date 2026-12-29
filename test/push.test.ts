import { describe, expect, it } from 'vitest';
import { ROUNDS } from '../src/minigames/frame';
import { HELD, pressed } from '../src/minigames/pressed';
import { PUSH } from '../src/minigames/push/measures';
import { boardOf, isSolved, makePuzzle, solve, step, stepsOf, type Board, type Move, type PushState } from '../src/minigames/push/puzzle';
import { createRng } from '../src/rng';
import { pushing } from '../src/minigames/push/onPage';
import { saysNow } from '../src/minigames/push/words';
import type { PushFloor } from '../src/minigames/push/place';
import { grilleRise, grilleUp, startPush, wayOf, type PushRun } from '../src/minigames/push/run';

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

  // A test for each round, for all five in one took a third of its time.
  it.each(ROUNDS)('can always be solved, in as few moves as they say, within their round\'s band, and by the dog\'s own steps: round %i', (round) => {
    let made = 0;
    {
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
    expect(made).toBe(3 * (round <= 2 ? 40 : 12));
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
  const still = { right: 0, up: 0, press: false, isHeld: false };
  const finish = (run: PushRun) => { for (let i = 0; i < 60 && run.moving; i++) run.tick(TICK, still); };
  const go = (run: PushRun, way: number) => { run.tick(TICK, stick(way)); finish(run); };
  /** An arrow pressed, on the crate that is that way from the dog; and let go again at once. */
  const press = (run: PushRun, kind: 'push' | 'pull', way: number) => { run.tick(TICK, { ...still, deeds: pressed(run.arrows, `${kind} ${way}`) }); finish(run); };
  /** Held for so long. */
  const holdOn = (run: PushRun, id: string, seconds: number) => { for (let t = 0; t < seconds - 1e-9; t += TICK) run.tick(TICK, { ...still, ...(run.arrows.some((one) => one.id === id) && { deeds: pressed(run.arrows, id, t === 0 ? undefined : HELD) }) }); finish(run); };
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

  it('pulls a crate a square for each press of its arrow in, and holds every plate in the fewest moves', () => {
    const run = lane();
    go(run, LEFT);
    expect(run.arrows).toEqual([]);
    go(run, LEFT);
    // Beside the crate now, which is against the wall: it has only the arrow in. Two presses pull it on to its plate.
    expect(run.facing).toBe(LEFT);
    expect(run.arrows.map(({ id }) => id)).toEqual([`pull ${LEFT}`]);
    press(run, 'pull', LEFT);
    expect([run.moves, run.facing]).toEqual([1, LEFT]);
    press(run, 'pull', LEFT);
    expect(run.moves).toBe(2);
    // Every plate held: it is over once the dog has stood proud for 2.4 s, in the fewest moves, and quickly.
    for (let i = 0; i < 180; i++) run.tick(TICK, still);
    expect(run.result).toMatchObject({ grade: 'well', clean: 1, mistakes: 0 });
  });

  it('goes on while an arrow is held, only after a moment, and stops as it is let go', () => {
    const wide = () => {
      const { board, state } = boardOf(['#########', '#C_######', '#DC.....#', '#########']);
      return startPush({ board, start: state, best: 0, falseStarts: 0 }, 1, 25);
    };
    // As with the stick: a push takes 0.32 s, and 0.3 s more before the next.
    const [short, long] = [wide(), wide()];
    holdOn(short, `push ${RIGHT}`, 0.5);
    expect(short.moves).toBe(1);
    holdOn(long, `push ${RIGHT}`, 0.98);
    expect(long.moves).toBe(2);
    // The stick rests meanwhile: it is one or the other.
    long.tick(TICK, { ...stick(LEFT), deeds: pressed(long.arrows, `push ${RIGHT}`, HELD) });
    expect(long.moving).toBeUndefined();
  });

  it('keeps a press made while a step is under way, and acts on it when the step ends', () => {
    const run = lane();
    go(run, LEFT);
    run.tick(TICK, stick(LEFT));
    // Still walking there, the arrow that there will be is there already.
    expect(run.moving?.what).toBe('walk');
    run.tick(TICK, { ...still, deeds: pressed(run.arrows, `pull ${LEFT}`) });
    for (let i = 0; i < 60 && run.moves === 0; i++) run.tick(TICK, still);
    expect(run.moving?.what).toBe('pull');
    finish(run);
    run.tick(TICK, still);
    expect([run.moves, run.holding]).toEqual([1, false]);
  });

  it('has an arrow only for what would go, on every crate beside the dog', () => {
    // One away from the dog, with stone beyond it, and room behind the dog only for a pull of the one to the left.
    const { board, state } = boardOf(['######', '#_.C.#', '#.CD.#', '######']);
    const run = startPush({ board, start: state, best: 1, falseStarts: 0 }, 1, 25);
    expect(run.arrows.map(({ id }) => id)).toEqual([`push ${LEFT}`, `pull ${LEFT}`]);
    press(run, 'pull', LEFT);
    expect(run.state).toEqual({ dog: 6 + 4, crates: [6 + 3, 12 + 3] });
  });

  it('undoes the last move of a crate, once, and begins again from the start', () => {
    const run = lane();
    go(run, LEFT);
    go(run, LEFT);
    press(run, 'pull', LEFT);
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
    press(run, 'pull', LEFT);
    press(run, 'pull', LEFT);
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
    run.tick(TICK, { ...still, deeds: pressed(run.arrows, `pull ${LEFT}`) });
    expect(run.moving?.what).toBe('pull');
    expect(play(run)).toBe('pull');
    finish(run);
    // Walking back into it pushes it back against the wall, and then it will not go.
    run.tick(TICK, still);
    run.tick(TICK, stick(LEFT));
    expect(run.moving?.what).toBe('push');
    expect(play(run)).toBe('push');
    // Its own movement only: the whole figure no longer leans as well.
    expect(pushing(floor, run).body.doing.flies).toBeUndefined();
    finish(run);
    run.tick(TICK, stick(LEFT));
    finish(run);
    expect(run.happenings.at(-1)?.kind).toBe('blocked');
    expect(play(run)).toBe('lean on it');
    // Some time after the last try, it stands as before.
    for (let i = 0; i < 60; i++) run.tick(TICK, still);
    expect(play(run)).toBeUndefined();
    // Back on to its plate by two pulls, and it is over: proud.
    press(run, 'pull', LEFT);
    press(run, 'pull', LEFT);
    run.tick(TICK, still);
    expect(run.took).toBeLessThan(run.time);
    expect(play(run)).toBe('proud');
  });

  it('goes one square for a short push of the stick, and on only if it is held a moment more', () => {
    // A crate and its plate walled off at the back, so that it is not over before it begins.
    const { board, state } = boardOf(['########', '#C_#####', '#D.....#', '########']);
    const run = startPush({ board, start: state, best: 0, falseStarts: 0 }, 1, 25);
    const hold = (way: number, seconds: number) => { for (let t = 0; t < seconds - 1e-9; t += TICK) run.tick(TICK, stick(way)); finish(run); };
    // A walk takes 0.24 s: held for 0.3 s, one square, though the stick is still held as it ends.
    hold(RIGHT, 0.3);
    expect(run.state.dog).toBe(8 + 1 + 1);
    // Held 0.24 + 0.12 + 0.24 s and a little, two.
    hold(RIGHT, 0.62);
    expect(run.state.dog).toBe(8 + 1 + 3);
    // Pointed afresh, at once.
    run.tick(TICK, still);
    run.tick(TICK, stick(LEFT));
    expect(run.moving?.what).toBe('walk');
  });

  it('never moves a crate twice for one push of the stick: on only after 0.3 s more', () => {
    const { board, state } = boardOf(['#########', '#C_######', '#DC.....#', '#########']);
    const run = startPush({ board, start: state, best: 0, falseStarts: 0 }, 1, 25);
    // A push takes 0.32 s; held 0.5 s, one push; held 0.32 + 0.3 + 0.32 s and a little, two.
    for (let t = 0; t < 0.5; t += TICK) run.tick(TICK, stick(RIGHT));
    finish(run);
    expect(run.moves).toBe(1);
    run.tick(TICK, still);
    for (let t = 0; t < 0.96; t += TICK) run.tick(TICK, stick(RIGHT));
    finish(run);
    expect(run.moves).toBe(3);
  });

  it('says what stopped it: a crate with something behind it, or stone', () => {
    const { board, state } = boardOf(['#####', '#__##', '#CD.#', '#####']);
    const run = startPush({ board, start: state, best: 1, falseStarts: 0 }, 1, 25);
    run.tick(TICK, stick(LEFT));
    expect(run.blocked).toBe('crate');
    expect(saysNow(run)).toBe('It won’t go: something is behind it.');
    // Pulled as far as there is room behind the dog, there is no arrow any more.
    press(run, 'pull', LEFT);
    expect(run.arrows.map(({ kind }) => kind)).toEqual(['push']);
    run.tick(TICK, still);
    run.tick(TICK, stick(AWAY));
    expect(run.blocked).toBe('stone');
    expect(saysNow(run)).toBe('Stone: the dog can’t go that way.');
  });

  it('lifts a grille as the last crate lands: so the task says, so it goes, so it is heard, and so it is left', () => {
    const at = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
    const grille = { doorway: { floor: 1, between: ['a', 'b'] as const }, at: { x: 0, y: 0, z: -3 }, yaw: 0, way: { width: 0.86, springing: 0.82, top: 1.56 } };
    const floor = { room: 'storeRoom-1', width: 6, origin: { x: 0, y: 0, z: 0 }, right: { x: 1, y: 0, z: 0 }, away: { x: 0, y: 0, z: -1 }, entry: 0, camera: at, close: at, grille } as unknown as PushFloor;
    const run = lane();
    const playing = pushing(floor, run);
    expect(playing.says.task).toBe('A crate on the plate lifts the grille.');
    go(run, LEFT);
    go(run, LEFT);
    press(run, 'pull', LEFT);
    press(run, 'pull', LEFT);
    run.tick(TICK, still);
    // Held: half a second on, while the camera comes down to it, the grille goes up over 1.4 s, eased; its chain creaks
    // as it starts, and its iron clinks at the top.
    expect(playing.says.task).toBe('Every plate held down: the grille is up.');
    const heard: string[] = [];
    expect(grilleUp(run)).toBe(0);
    for (let i = 0; i < 0.5 * 60; i++) run.tick(TICK, still);
    run.tick(TICK, still);
    expect(grilleUp(run)).toBeGreaterThan(0);
    heard.push(...playing.heard!('dachshund').map(({ name }) => name));
    for (let i = 0; i < 0.7 * 60; i++) run.tick(TICK, still);
    expect(grilleUp(run)).toBeCloseTo(0.5, 1);
    for (let i = 0; i < 0.8 * 60; i++) run.tick(TICK, still);
    expect(grilleUp(run)).toBe(1);
    heard.push(...playing.heard!('dachshund').map(({ name }) => name));
    expect(heard.filter((name) => name === 'rope creaks')).toHaveLength(1);
    expect(heard.filter((name) => name === 'armour clinks')).toHaveLength(1);
    // Nothing is left until it is over; then the crate where it stands, the plate held, and the grille up.
    expect(playing.leaves).toBeUndefined();
    for (let i = 0; i < 30; i++) run.tick(TICK, still);
    expect(playing.leaves).toEqual({ room: 'storeRoom-1', crates: [{ x: 1.5, y: 0, z: -0.5 }], plates: [{ at: { x: 1.5, y: 0, z: -0.5 }, held: true }], fact: 'grille up' });
  });

  /** In the lane, the crate is in column 1 of row 1, and the board is 6 wide. */
  const board1Crate = () => 6 + 1;
});

// The grille went up the whole height of its arch, into the wall over it, and nobody saw it lifted (#466).
describe('how far the grille goes up', () => {
  it('as far as a portcullis drawn up, with its foot still under the arch', () => {
    // Bearbridge's grille: 0.86 wide, 1.56 high. Drawn up it hangs at 0.6 of that, 0.936, but never under 1.95 m, which is
    // 0.975 grid units; 0.585 of it still shows under the arch.
    const way = { width: 0.86, springing: 0.82, top: 1.56 };
    expect(grilleRise(way)).toBeCloseTo(0.975, 6);
    expect(way.top - grilleRise(way)).toBeCloseTo(0.585, 6);
  });
});
