import { describe, expect, it } from 'vitest';
import { blockedWay, SIZE, type CellBoard, type CellState } from '../src/minigames/push/cells';
import { startCellRun, type CellRun } from '../src/minigames/push/cellRun';
import { PROUD } from '../src/minigames/push/run';
import type { Asked } from '../src/minigames/frame';
import { HELD, pressed } from '../src/minigames/pressed';
import { squareYaws, wordsOf } from '../src/minigames/push/cellsOnPage';

// Boards drawn by hand, a cell a unit apart. Seen from above with right along x and away along -z.
// A row of cells 0..n-1 along x, all wide enough and straight on along the row; `round` adds a cell n, at the middle of the
// row and a unit away, that the dog walks to from `round[0]` and `round[1]` but no thing goes through.
function row(n: number, { plates = [] as number[], clear = [] as number[], round = undefined as [number, number] | undefined } = {}): CellBoard {
  const count = n + (round ? 1 : 0);
  const walks: number[][] = Array.from({ length: count }, () => []);
  const next: number[][] = Array.from({ length: count }, () => []);
  const join = (a: number, b: number, isWide = true) => {
    walks[a].push(b); walks[b].push(a);
    if (isWide) { next[a].push(b); next[b].push(a); }
  };
  for (let i = 1; i < n; i++) join(i - 1, i);
  if (round) for (const end of round) join(end, n, false);
  const beyond = new Map<number, number>();
  for (let i = 1; i < n - 1; i++) {
    beyond.set((i - 1) * SIZE + i, i + 1);
    beyond.set((i + 1) * SIZE + i, i - 1);
  }
  const cells = Array.from({ length: count }, (_, i) => (i < n ? { id: `c${i}`, x: i, y: 0, z: 0 } : { id: 'round', x: (round![0] + round![1]) / 2, y: 0, z: -1 }));
  return { cells, walks, next, beyond, plates, clear };
}
const at = (dog: number, crates: number[] = [], sacks: number[] = []): CellState => ({ dog, crates, sacks });
const WAYS = { right: { x: 1, z: 0 }, away: { x: 0, z: -1 } };
const stick = (right: number, up: number): Asked => ({ right, up, press: false, isHeld: false });
const still = stick(0, 0);
/** Ticks with the stick held until no step is under way and none began, or so many seconds. */
function hold(run: CellRun, asked: Asked, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) run.tick(1 / 60, asked);
  while (run.moving) run.tick(1 / 60, still);
}
/** The one arrow there is pressed, with the stick so, and held for so long. */
function press(run: CellRun, seconds = 0.02, asked = still) {
  const [{ id }] = run.arrows;
  for (let t = 0; t < seconds; t += 1 / 60) run.tick(1 / 60, { ...asked, ...(run.arrows.some((one) => one.id === id) && { deeds: pressed(run.arrows, id, t === 0 ? undefined : HELD) }) });
  for (let i = 0; i < 2 || run.moving; i++) run.tick(1 / 60, still);
}

describe('Dog’s push on cells, played', () => {
  it('goes a cell at a time the way the stick points, and pushes a crate on to its plate', () => {
    // Dog at 0, crate at 1, plate at 3: two pushes to the right.
    const run = startCellRun(row(5, { plates: [3] }), at(0, [1]), WAYS, 1);
    expect(run.best).toBe(2);
    run.tick(1 / 60, stick(1, 0));
    expect(run.moving?.what).toBe('push');
    while (run.moving) run.tick(1 / 60, still);
    expect(run.state).toEqual(at(1, [2]));
    hold(run, stick(1, 0), 0.05);
    expect(run.state).toEqual(at(2, [3]));
    expect(run.took).toBeLessThan(run.time + 1e-9);
    for (let t = 0; t < PROUD + 0.1; t += 1 / 60) run.tick(1 / 60, still);
    expect(run.result?.clean).toBe(1);
    expect(run.result?.mistakes).toBe(0);
  });

  it('pulls a sack after by its arrow, round the corner, and never pushes it', () => {
    // A sack in cell 1, which is to be cleared; the dog at 2, with the cell away from the row beside it.
    const board = row(4, { clear: [1], round: [2, 2] });
    const run = startCellRun(board, at(2, [], [1]), WAYS, 1);
    // Walking at it does nothing.
    hold(run, stick(-1, 0), 0.05);
    expect(run.state).toEqual(at(2, [], [1]));
    // And says so, as a sack and not as something beyond it, which a stranger took it for (#350).
    expect(run.happenings.at(-1)?.kind).toBe('sack');
    // Its only arrow is the one in.
    expect(run.arrows).toEqual([{ id: 'pull 1', kind: 'pull', cell: 1 }]);
    // Held, and the stick away from the row: the sack comes into the cell the dog leaves.
    press(run, 0.02, stick(0, 1));
    expect(run.state).toEqual(at(4, [], [2]));
    run.tick(0.5, still);
    expect(run.took).toBeLessThan(run.time);
  });

  it('knows once it can no longer be done, shows the thing moved last, and undoes as far back as one likes', () => {
    // Plate at 2 and the crate at 3; the dog at 2 goes round by cell 6 to push it from 4. Pushed the other way, to 4, the
    // dog can never get behind it again.
    const run = startCellRun(row(6, { plates: [2], round: [2, 4] }), at(2, [3]), WAYS, 1);
    expect(run.isStuck).toBe(false);
    hold(run, stick(1, 0), 0.02);
    expect(run.state).toEqual(at(3, [4]));
    expect(run.isStuck).toBe(true);
    expect(run.prints).toEqual({ at: 4, back: 3 });
    expect(run.happenings.some(({ kind }) => kind === 'stuck')).toBe(true);
    // Further on is no better, and the prints show the last move, to be undone first.
    hold(run, stick(1, 0), 0.02);
    expect(run.state).toEqual(at(4, [5]));
    expect(run.prints).toEqual({ at: 5, back: 4 });
    run.undo();
    run.undo();
    expect(run.state).toEqual(at(2, [3]));
    expect(run.isStuck).toBe(false);
    expect(run.canUndo).toBe(false);
    expect(run.moves).toBe(2);
  });

  it('plays its own solution to the end', () => {
    const board = row(6, { plates: [2], round: [2, 4] });
    const run = startCellRun(board, at(2, [3]), WAYS, 1);
    const steps = run.solution();
    expect(steps.map(({ to }) => to)).toEqual([6, 4, 3]);
    run.beginAgain();
    expect(run.again).toBe(1);
  });
});

describe('Dog’s push on cells, the arrows', () => {
  // Cells 1 to 3 to be cleared; the dog at 2, with the sack at 1.
  const drags = () => startCellRun(row(7, { clear: [1, 2, 3] }), at(2, [], [1]), WAYS, 1);
  it('comes straight back a cell for a press, with the stick at rest or still pointed at it', () => {
    for (const asked of [still, stick(-1, 0)]) {
      const run = drags();
      press(run, 0.02, asked);
      expect(run.state).toEqual(at(3, [], [2]));
      expect(run.holding).toBeUndefined();
    }
  });
  it('comes on for as long as its arrow is held, which is the same one all the while', () => {
    const run = drags();
    const [{ id }] = run.arrows;
    // 0.22 s for the stick to point, 0.58 for a pull and 0.3 before the next.
    press(run, 0.22 + 0.58 + 0.3 + 0.1);
    expect(run.state).toEqual(at(4, [], [3]));
    expect(id).toBe('pull 1');
    expect(run.arrows.map((one) => one.id)).toEqual(['pull 3']);
  });
  it('goes the way the stick points, at once', () => {
    const run = drags();
    run.tick(1 / 60, { ...stick(1, 0), deeds: pressed(run.arrows, 'pull 1') });
    expect(run.moving?.what).toBe('pull');
  });
  it('has an arrow out on a crate, which pushes it, and none where it would not go', () => {
    const run = startCellRun(row(5, { plates: [3] }), at(0, [1]), WAYS, 1);
    expect(run.arrows).toEqual([{ id: 'push 1', kind: 'push', cell: 1 }]);
    press(run);
    expect(run.state).toEqual(at(1, [2]));
    expect(startCellRun(row(3), at(1, [2]), WAYS, 1).arrows).toEqual([]);
  });
});

describe('Dog’s push on cells, the stick', () => {
  it('goes one cell for a short push, though the next cell that way is another', () => {
    // A step takes 0.24 × 1.6 = 0.384 s; held on the same way, the next goes only 0.12 s after, at 0.504 s.
    // A sack far off, at 6, that is to be cleared, so that it is not done meanwhile.
    const run = startCellRun(row(7, { clear: [6] }), at(0, [], [6]), WAYS, 1);
    hold(run, stick(1, 0), 0.45);
    expect(run.state.dog).toBe(1);
    // Let go, and pushed again for longer: a step at once, and the next once the first is over and 0.12 s more.
    hold(run, still, 0.05);
    hold(run, stick(1, 0), 0.6);
    expect(run.state.dog).toBe(3);
  });

  it('says so when the dog is pointed at a wall, or a thing at a way too narrow for it', () => {
    const run = startCellRun(row(4), at(0), WAYS, 1);
    hold(run, stick(-1, 0), 0.05);
    expect(run.happenings.at(-1)?.kind).toBe('wall');
    // The crate at 2 would go on into the cell beyond 2 through a way only the dog goes through: cell 4, away from 2.
    const board = row(4, { round: [2, 2] });
    (board.beyond as Map<number, number>).set(1 * 64 + 2, 4);
    const pushed = startCellRun(board, at(1, [2]), WAYS, 1);
    hold(pushed, stick(1, 0), 0.05);
    expect(pushed.state).toEqual(at(1, [2]));
    expect(pushed.happenings.at(-1)?.kind).toBe('narrow');
  });
});

// A stranger had the crate on the plate, saw 'On the plate: the grille stirs.', and then nothing for eight seconds: the sack
// stood on the dog's own way on, which nothing marks (#466). Now what is left is said.
describe('what the push says is left, with every plate held', () => {
  // Cells 0 to 3 in a row, the plate at 3 with the crate on it, the dog at 2 and a sack at 1; cell 4, away from 1 and 2,
  // is where the dog can walk with the sack coming after into 2.
  it('names the dog’s own way on, when a sack stands in it', () => {
    const board = { ...row(4, { plates: [3], round: [1, 2] }), exit: 0 };
    const run = startCellRun(board, at(2, [3], [1]), WAYS, 1);
    expect(run.isStuck).toBe(false);
    expect(wordsOf(run, {}, 'our mouse').now).toBe('Something still stands in the dog’s way on, dashed white.');
  });

  it('names the other’s way, when a sack is still on it', () => {
    const board = row(4, { plates: [3], clear: [1], round: [1, 2] });
    const run = startCellRun(board, at(2, [3], [1]), WAYS, 1);
    expect(run.isStuck).toBe(false);
    expect(wordsOf(run, {}, 'our mouse').now).toBe('Something is still on our mouse’s way.');
  });
});

describe('what the push asks', () => {
  it('names the dog’s own way on, where it has one, as well as the other’s and the plate', () => {
    const board = { ...row(4, { plates: [3], clear: [1], round: [1, 2] }), exit: 0 };
    const run = startCellRun(board, at(2, [], [1]), WAYS, 1);
    expect(wordsOf(run, {}, 'our mouse').task).toBe('Drag the sacks off our mouse’s way, in blue, push the crate on to the plate, in gold, and leave the dog’s way on, dashed white, open.');
  });
});

// On the board's diagonal, a stranger's stick went down-left for left, and up-right for up (#466): the camera faces so that
// most of the board's links go straight on the picture.
describe('the ways the board’s camera may face', () => {
  /** A board of cells at these places, each joined to the next. */
  const linked = (places: readonly (readonly [number, number])[]) => ({
    cells: places.map(([x, z], i) => ({ id: `c${i}`, x, y: 0, z })),
    walks: places.map((_, i) => [i - 1, i + 1].filter((j) => j >= 0 && j < places.length)),
  });
  it('is square to the grid where the links lie along it', () => {
    // An L: two links along x, one along z.
    expect(squareYaws(linked([[0, 0], [1, 0], [2, 0], [2, 1]]))).toEqual([0, 2, 4, 6]);
  });
  it('is between where they lie on its diagonals', () => {
    // Two links on the diagonal, and one along x.
    expect(squareYaws(linked([[0, 0], [1, 1], [2, 2], [3, 2]]))).toEqual([1, 3, 5, 7]);
  });
  it('is any way where as many lie each way', () => {
    expect(squareYaws(linked([[0, 0], [1, 0], [2, 1]]))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
});

// Told that something stood in the dog's way on, a stranger saw only its far cell dashed, and had to guess which sack (#466).
describe('the dog’s way on, while something stands in it', () => {
  // Cells 0 to 3 in a row, the way on at 0, the dog at 2; cell 4 is beside 1 and 2.
  const board = { ...row(4, { plates: [3], round: [1, 2] }), exit: 0 };
  it('is the shortest way there as though nothing stood in it, from the cell after the dog’s', () => {
    // From 2: through 1 to 0, two steps, rather than through 4 and 1, three.
    expect(blockedWay(board, at(2, [3], [1]))).toEqual([1, 0]);
  });
  it('is nothing where the dog can walk there', () => {
    expect(blockedWay(board, at(2, [3], []))).toBeUndefined();
    expect(blockedWay(row(4, { plates: [3] }), at(2, [3], [1]))).toBeUndefined();
  });
});
