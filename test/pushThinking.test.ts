import { describe, expect, it } from 'vitest';
import { ROUNDS } from '../src/minigames/frame';
import { detoursOf, playGreedily } from '../src/minigames/push/greedy';
import { PUSH } from '../src/minigames/push/measures';
import { thinkingFor } from '../src/minigames/push/onPage';
import { boardOf, distancesToSolved, makePuzzle, next, WAYS, type Puzzle } from '../src/minigames/push/puzzle';
import { startPush } from '../src/minigames/push/run';
import { saysNow } from '../src/minigames/push/words';
import { createRng } from '../src/rng';

// Puzzles that need thinking (docs/PUSH.md): a greedy player, and barrels that make ways one square wide.

function floorOf(width: number, height: number, kind: 'bare' | 'pillars' | 'corner'): Uint8Array {
  const open = new Uint8Array(width * height).fill(1);
  if (kind === 'pillars') for (const [c, r] of [[1, 2], [width - 2, 2], [1, height - 2], [width - 2, height - 2]]) open[r * width + c] = 0;
  if (kind === 'corner') for (let r = height - 2; r < height; r++) for (let c = width - 2; c < width; c++) open[r * width + c] = 0;
  return open;
}

/** Seven puzzles on each of three floors, for each round, as the page makes them. */
const made = new Map(ROUNDS.map((round) => {
  const { size: [width, height], crates, best } = PUSH[round];
  const puzzles: Puzzle[] = [];
  for (const kind of ['bare', 'pillars', 'corner'] as const) {
    for (let seed = 1; seed <= 7; seed++) puzzles.push(makePuzzle(floorOf(width, height, kind), width, height, Math.floor(width / 2), crates, best, createRng(seed * 7 + round), 12, thinkingFor(round))!);
  }
  return [round, puzzles];
}));

describe('the greedy player', () => {
  it('pushes a crate straight on to its plate, and has nothing to think about', () => {
    const { board, state } = boardOf(['######', '#DC_.#', '######']);
    // One push, no walk: 0.32 s.
    expect(playGreedily(board, state, 10, () => 0)).toEqual({ isSolved: true, seconds: 0.32, again: 0 });
    expect(detoursOf(board, distancesToSolved(board, 4).depth, state, 3)).toBe(0);
  });
});

describe('the puzzles chosen for needing thought', () => {
  it('need more of it round by round: how often going greedily goes the long way', () => {
    const mean = ROUNDS.map((round) => {
      const puzzles = made.get(round)!;
      return puzzles.reduce((sum, { board, start, best }) => sum + detoursOf(board, distancesToSolved(board, PUSH[round].best[1] + 1).depth, start, best * 3), 0) / puzzles.length;
    });
    // Measured 3.0, 7.3, 11.8, 12.7, 12.9 when these numbers were chosen.
    for (let i = 1; i < mean.length; i++) expect(mean[i], `round ${i + 1} against round ${i}: ${mean.map((one) => one.toFixed(1)).join(', ')}`).toBeGreaterThanOrEqual(mean[i - 1]);
    expect(mean[4]).toBeGreaterThanOrEqual(mean[0] * 3);
  }, 60_000);

  it('beat a greedy player in most of rounds 4 and 5: it does not finish within three times the par', () => {
    for (const round of [4, 5] as const) {
      const puzzles = made.get(round)!;
      // Another player than the one that chose them: its own numbers.
      const judge = createRng(round * 1009);
      const failed = puzzles.filter(({ board, start }) => !playGreedily(board, start, PUSH[round].par * 3, judge).isSolved).length;
      expect(failed, `round ${round}: ${failed} of ${puzzles.length}`).toBeGreaterThan(puzzles.length / 2);
    }
  }, 60_000);

  it('lay barrels on the floor, more round by round, never on the way in, with every square still joined to it', () => {
    for (const round of ROUNDS) {
      for (const { board, start, barrels = [] } of made.get(round)!) {
        expect(barrels.length).toBeLessThanOrEqual(PUSH[round].stones);
        expect(barrels).not.toContain(start.dog);
        for (const square of barrels) expect(board.open[square]).toBe(0);
        const joined = new Set([start.dog]);
        for (const at of joined) for (const way of WAYS) { const to = next(board, at, way); if (to >= 0 && board.open[to]) joined.add(to); }
        expect(joined.size).toBe(board.open.reduce((sum, one) => sum + one, 0));
      }
    }
    expect(made.get(1)!.every(({ barrels = [] }) => barrels.length === 0)).toBe(true);
    expect(made.get(5)!.some(({ barrels = [] }) => barrels.length === PUSH[5].stones)).toBe(true);
  });

  it('says what a barrel is when Dog walks into one', () => {
    const { board, state } = boardOf(['#####', '#__##', '#D..#', '#####']);
    const open = Uint8Array.from(board.open);
    // Barrels on the square to the dog's right.
    open[5 + 2] = 0;
    const run = startPush({ board: { ...board, open }, start: state, best: 1, falseStarts: 0, barrels: [5 + 2] }, 1, 25);
    run.tick(1 / 60, { right: 1, up: 0, press: false, isHeld: false });
    expect(run.blocked).toBe('barrel');
    expect(saysNow(run)).toBe('Barrels: too heavy for our dog to shift. Find a way round.');
  });

  it('makes a round 5 puzzle in under 1.5 s [timed]', () => {
    const { size: [width, height], crates, best } = PUSH[5];
    let slowest = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const begun = performance.now();
      makePuzzle(floorOf(width, height, 'bare'), width, height, Math.floor(width / 2), crates, best, createRng(seed * 31), 12, thinkingFor(5));
      slowest = Math.max(slowest, performance.now() - begun);
    }
    expect(slowest).toBeLessThan(1500);
  }, 20_000);
});
