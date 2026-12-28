import { describe, expect, it } from 'vitest';
import { covers, isRoomFor, outlineOf, quartersOf, waysToFill } from '../src/minigames/fit/cut';
import { CROSSBOW_PIECES, crossbowPuzzle, LUTE_ON_GRID } from '../src/minigames/fit/crossbow/puzzle';
import { startFit } from '../src/minigames/fit/fit';
import { FIT, HELP, OPENS } from '../src/minigames/fit/measures';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { FITTERS, fitter, playOut, TICK } from './helpers/fitters';

describe('the long shot put together, on the lock’s rules', () => {
  const puzzle = crossbowPuzzle();

  it('has the skis, the line and the bottle, and the umbrella is not Mouse’s', () => {
    expect([...CROSSBOW_PIECES]).toEqual(['skis', 'line', 'bottle']);
    expect(puzzle.pieces.length).toBe(3);
  });

  it('is filled by its three pieces and nothing over: 8 + 2 + 1½ = 11½ squares', () => {
    // The skis are seven whole squares and two halves at the tips; the line a diamond of four halves; the bottle one
    // square and a half.
    expect(puzzle.pieces.map(({ area }) => area)).toEqual([8, 2, 1.5]);
    expect(puzzle.hollow.quarters.length / 4).toBe(11.5);
  });

  it('has a line round it that metal could follow, touching itself at no corner, for the chalk to be drawn', () => {
    expect(outlineOf(puzzle.hollow)).toBeDefined();
    for (const { turned } of puzzle.pieces) expect(outlineOf(turned[0])).toBeDefined();
  });

  it('has one way to fill it, with each piece in its own place', () => {
    const ways = waysToFill(puzzle, [], 3);
    expect(ways.length).toBe(1);
    for (const { piece, at } of ways[0]) expect(at).toEqual(puzzle.pieces[piece].home);
  });

  it('keeps the lute itself out of the hollow, and the pieces in their own places but for the bottle in the skis’ row', () => {
    const hollow = quartersOf(puzzle.hollow);
    const { belly, neck } = LUTE_ON_GRID;
    for (let x = belly.x; x < belly.x + belly.wide; x++) for (let y = belly.y; y < belly.y + belly.high; y++) for (const side of [0, 1, 2, 3]) expect(hollow.has(`${x} ${y} ${side}`)).toBe(false);
    for (let y = neck.y; y < neck.y + neck.high; y++) for (const side of [0, 1, 2, 3]) expect(hollow.has(`${neck.x} ${y} ${side}`)).toBe(false);
    // The skis and the line fit nowhere but their own places, every turn tried. The bottle, laid sideways, also fits in
    // the skis' row, as a lock's piece may go where there is room and spoil the rest; then the hollow cannot be filled.
    puzzle.pieces.forEach(({ turned, home }, piece) => {
      const fits = new Map<string, { x: number; y: number; turn: number }>();
      for (const turn of [0, 1, 2, 3]) {
        const shape = turned[turn];
        for (let x = 0; x <= puzzle.hollow.wide - shape.wide; x++) for (let y = 0; y <= puzzle.hollow.high - shape.high; y++) if (isRoomFor(shape, x, y, hollow)) fits.set(covers(shape, x, y).sort().join(), { x, y, turn });
      }
      const own = covers(turned[0], home.x, home.y).sort().join();
      expect(fits.has(own)).toBe(true);
      for (const [key, at] of fits) {
        if (key === own) continue;
        expect(CROSSBOW_PIECES[piece]).toBe('bottle');
        expect(at.y).toBe(5);
        expect(waysToFill(puzzle, [{ piece, at }]).length).toBe(0);
      }
    });
  });

  it('gives the pieces as they were carried: the skis upright, one tap; the bottle neck away, two; the line any way', () => {
    const taps = puzzle.pieces.map(({ turn }) => (4 - turn) % 4);
    expect(taps).toEqual([1, 0, 2]);
    expect(puzzle.pieces[0].turned[puzzle.pieces[0].turn].high).toBe(9);
    expect(FIT[puzzle.round].turns).toBe(true);
  });

  it('is filled by a player, and then Fox’s umbrella goes in where the lock has its bolt', () => {
    const run = startFit(puzzle);
    const result = playOut(run, fitter(FITTERS.practised, 3));
    expect(run.homes).toBe(3);
    expect(result).toBeDefined();
    expect(run.bolt).toBe(1);
    // A practised player is well inside the par of 36 s for three pieces.
    expect(result!.seconds).toBeLessThan(FIT[2].par);
  });

  it('fills itself if nothing is done, one piece at 1¼ × par and then one a quarter of par after another', () => {
    const run = startFit(puzzle);
    const par = FIT[2].par;
    const tickFor = (seconds: number) => { for (let i = 0; i < Math.round(seconds / TICK); i++) run.tick(TICK, NOTHING_ASKED); };
    tickFor(par * HELP.first - 0.5);
    expect(run.homes).toBe(0);
    tickFor(1);
    expect(run.homes).toBe(1);
    tickFor(par * HELP.each * 2);
    expect(run.homes).toBe(3);
    tickFor(OPENS.over + 1);
    expect(run.result?.mistakes).toBe(3);
  });
});
