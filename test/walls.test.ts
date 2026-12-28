import { describe, expect, it } from 'vitest';
import { NOTHING_ASKED, type Asked } from '../src/minigames/frame';
import { isBehind, nameOf, pathTo, turnAt, turnsFrom, type Maze } from '../src/minigames/walls/maze';
import { saysNow } from '../src/minigames/walls/words';
import { startWalls, type WallsRun } from '../src/minigames/walls/walls';
import { sidesAt } from '../src/minigames/walls/view';
import { wayIn } from '../src/minigames/walls/words';
import { STICK, WALLS } from '../src/minigames/walls/measures';

//            5 out
//            4
//   7 x------3------x 6        In at 0, up through 1 to 2, where one goes left (8, blocked) or right.
//            |                 Then up at 3: the way is straight on, and both sides are blocked.
//   8 x---2--+
//         1
//         0 in
const spot = { x: 0, y: 0, z: 0, yaw: 0 };
const maze: Maze = {
  floor: 1, base: 0, round: 1, seed: 1, rooms: ['a', 'b'], begins: spot, ends: spot, long: 6.25, beside: [], way: [0, 1, 2, 9, 3, 4, 5],
  nodes: [
    { at: [0, 0], kind: 'door', links: [1] }, { at: [0, 0.12], kind: 'corner', links: [0, 2] }, { at: [0, 1.5], kind: 'corner', links: [1, 8, 9] },
    { at: [1.5, 3], kind: 'corner', links: [9, 4, 6, 7] }, { at: [1.5, 4], kind: 'corner', links: [3, 5] }, { at: [1.5, 4.12], kind: 'door', links: [4] },
    { at: [2.5, 3], kind: 'blocked', links: [3] }, { at: [0.5, 3], kind: 'blocked', links: [3] }, { at: [-1, 1.5], kind: 'blocked', links: [2] },
    { at: [1.5, 1.5], kind: 'corner', links: [2, 3] },
  ],
};
const TICK = 1 / 60;
const push = (run: WallsRun, seconds: number, asked: Partial<Asked> = {}) => { for (let i = 0; i < Math.round(seconds / TICK); i++) run.tick(TICK, { ...NOTHING_ASKED, ...asked }); };
/** Until she has something to decide, or is out. */
const on = (run: WallsRun, asked: Partial<Asked> = { up: 1 }) => { for (let i = 0; i < 3000 && run.doing !== 'chooses' && run.doing !== 'blocked' && !run.result; i++) run.tick(TICK, { ...NOTHING_ASKED, ...asked }); };
const kinds = (run: WallsRun) => run.happenings.map(({ kind }) => kind);

describe('the turns of a way inside the walls', () => {
  it('are named by how far round they go, left being anticlockwise', () => {
    expect(turnAt([0, 0], [0, 1], [-1, 1])).toBeCloseTo(Math.PI / 2, 9);
    expect(turnAt([0, 0], [0, 1], [1, 1])).toBeCloseTo(-Math.PI / 2, 9);
    expect([0, 0.3, 0.8, 1.57, 2.36, -0.8, -1.57, -2.36].map(nameOf)).toEqual(['straight on', 'straight on', 'left', 'left', 'sharp left', 'right', 'right', 'sharp right']);
  });

  it('are told only where there is more than one way on, and anew from wherever she is', () => {
    expect(turnsFrom(maze, 0, 1)).toEqual(['right', 'straight on']);
    // At the end of the wrong way she turns about, and it is then straight on past where she came from.
    expect(pathTo(maze, 8, 2)).toEqual([8, 2, 9, 3, 4, 5]);
    expect(turnsFrom(maze, 2, 8)).toEqual(['straight on', 'straight on']);
    expect([isBehind(maze, 2, 8), isBehind(maze, 8, 2), isBehind(maze, 2, 1), isBehind(maze, 9, 3)]).toEqual([true, false, true, false]);
    expect(wayIn([{ turn: 'right', thing: 'spoon' }, { turn: 'sharp left', thing: 'web' }, { turn: 'straight on', thing: 'key' }])).toBe('Right at the spoon, sharp left at the web, then straight on at the key.');
    expect(wayIn([{ turn: 'left', thing: 'button' }])).toBe('Left at the button.');
    expect(wayIn([])).toBe('No more forks. On, and out.');
  });
});

describe('a run through the walls', () => {
  it('goes in by itself, stops where there is a choice, goes round other corners, and comes out', () => {
    const run = startWalls(maze, false);
    on(run);
    expect([run.doing, run.to, run.options.map(({ name }) => name)]).toEqual(['chooses', 2, ['left', 'right']]);
    push(run, 0.1);
    push(run, 0.1, { right: 1 });
    expect(run.doing).toBe('goes');
    on(run);
    expect([run.doing, run.to]).toEqual(['chooses', 3]);
    push(run, 0.1);
    push(run, 0.1, { up: 1 });
    on(run);
    push(run, 3);
    expect(run.result).toMatchObject({ mistakes: 0, noises: 0, clean: 2, grade: 'well' });
  });

  it('takes a stick still held from the way there for straight on only once it has been held a while', () => {
    const run = startWalls(maze, false);
    on(run);
    push(run, 0.1);
    push(run, 0.1, { right: 1 });
    on(run);
    push(run, STICK.held - 0.1, { up: 1 });
    expect([run.doing, run.to]).toEqual(['chooses', 3]);
    push(run, 0.2, { up: 1 });
    expect(run.doing).toBe('goes');
  });

  it('says a second that she turns about, and then what comes next', () => {
    const run = startWalls(maze, false);
    on(run);
    push(run, 0.1);
    push(run, 0.1, { right: 1 });
    push(run, 0.05, { up: -1 });
    expect(saysNow(run)).toBe('Round we go.');
    push(run, 1.05);
    expect(saysNow(run)).not.toBe('Round we go.');
  });

  it('takes a push up and to the side for that side, and goes on by it', () => {
    const run = startWalls(maze, false);
    on(run);
    push(run, 0.05, { right: 0.7, up: 0.7 });
    expect(run.doing).toBe('goes');
    on(run, { right: 0.7, up: 0.7 });
    expect([run.doing, run.to]).toEqual(['chooses', 3]);
    expect(run.result ?? run.maze.nodes[run.from].at).toEqual([1.5, 1.5]);
  });

  it('says that the way is behind to somebody who goes back where they came from', () => {
    const run = startWalls(maze, false);
    on(run);
    push(run, 0.1);
    push(run, 0.1, { right: -1 });
    on(run);
    push(run, 0.6, { up: -1 });
    // Anew, from the way she faces now.
    expect([run.isTold, run.isBehind, run.turns]).toEqual([true, false, ['straight on', 'straight on']]);
    on(run);
    // Back to the first hole is to the right from there.
    push(run, 0.1);
    push(run, 0.1, { right: 1 });
    expect([run.isTold, run.isBehind, run.from === 8 || run.to === 1]).toEqual([false, false, true]);
    push(run, 0.6, { up: 1 });
    expect(run.isBehind).toBe(true);
    run.ask();
    expect(wayIn(run.forks, run.isBehind)).toBe('You came this way. Pull back to turn round.');
  });

  it('is stopped by rubble on a wrong way, turns about once however long the stick is held back, and finds its way again', () => {
    const run = startWalls(maze, false);
    on(run);
    push(run, 0.1);
    push(run, 0.1, { right: -1 });
    on(run);
    expect([run.doing, run.to]).toEqual(['blocked', 8]);
    push(run, 2, { up: -1 });
    expect(kinds(run).filter((kind) => kind === 'turns')).toHaveLength(1);
    expect(run.turns).toEqual(['straight on', 'straight on']);
    on(run);
    for (let i = 0; i < 2; i++) { push(run, 0.1); push(run, 0.1, { up: 1 }); on(run); }
    push(run, 3);
    expect(run.result).toMatchObject({ mistakes: 1, clean: 1 });
  });

  it('tells the way until she first chooses, and again when asked, which counts', () => {
    const run = startWalls(maze, false);
    expect(run.isTold).toBe(true);
    on(run);
    run.ask();
    expect(kinds(run)).not.toContain('asked');
    push(run, 0.1);
    push(run, 0.1, { right: 1 });
    expect(run.isTold).toBe(false);
    run.ask();
    expect(run.isTold).toBe(true);
    push(run, 4.1);
    expect(run.isTold).toBe(false);
    expect(startWalls(maze, true).isTold).toBe(true);
    expect(([1, 2, 3, 4, 5] as const).map((round) => WALLS[round].isKept)).toEqual([true, false, false, false, false]);
  });

  it('shows the right way to somebody who stands for long', () => {
    const run = startWalls(maze, false);
    on(run);
    push(run, run.par * 1.2 + 6);
    expect(run.shown).toBe(9);
  });

  it('never leaves the walls by more than it cuts a corner, nor jumps', () => {
    const run = startWalls(maze, false);
    let before = run.at;
    for (let i = 0; i < 3000 && !run.result; i++) {
      const right = run.doing === 'chooses' && run.to === 2 ? 1 : 0;
      run.tick(TICK, { ...NOTHING_ASKED, right, up: right || (run.doing === 'chooses' && i % 2) ? 0 : 1 });
      expect(Math.hypot(run.at[0] - before[0], run.at[1] - before[1])).toBeLessThan(0.03);
      before = run.at;
    }
    expect(run.result).toBeDefined();
  });
});

describe('the sides of the ways', () => {
  it('meet at a corner where their lines cross', () => {
    // Half a way is 20 cm, 0.1 units. In from below and out to the right: the outer corner is up and left, the inner one down and right.
    const at9 = sidesAt(maze, 9);
    const to2 = at9.get(2)!;
    const to3 = at9.get(3)!;
    expect(to3.left[0]).toBeCloseTo(1.4, 6);
    expect(to3.left[1]).toBeCloseTo(1.6, 6);
    expect(to3.right[0]).toBeCloseTo(1.6, 6);
    expect(to3.right[1]).toBeCloseTo(1.4, 6);
    expect(to2.right).toEqual(to3.left);
    // And where one way ends, they are straight across.
    expect(sidesAt(maze, 8).get(2)!.left[1] - sidesAt(maze, 8).get(2)!.right[1]).toBeCloseTo(0.2, 6);
  });
});
