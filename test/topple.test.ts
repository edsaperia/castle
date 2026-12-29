import { describe, expect, it } from 'vitest';
import { NOTHING_ASKED, ROUNDS } from '../src/minigames/frame';
import { HELD, pressed } from '../src/minigames/pressed';
import type { Way } from '../src/minigames/push/puzzle';
import { layTopple } from '../src/minigames/topple/lay';
import { TOPPLE, type PieceKind } from '../src/minigames/topple/measures';
import { cascade, type Hall, type Piece } from '../src/minigames/topple/rules';
import { startTopple, type ToppleRun } from '../src/minigames/topple/run';
import { createRng } from '../src/rng';
import { toppler } from './helpers/topplers';

const hall = (weight: number, open = new Uint8Array(8 * 3).fill(1)): Hall => ({ width: 8, height: 3, open, door: { square: 7, way: 1, weight } });
const piece = (square: number, kind: PieceKind, way: Way): Piece => ({ square, kind, way, isDown: false });

describe('a run of things coming down', () => {
  it('goes from one to the next within reach, whichever way each was struck, and on to the barricade', () => {
    // A bookcase on to armour, which falls up the floor on to a column, which falls along it.
    const all = [piece(1, 'bookcase', 1), piece(3, 'armour', 0), piece(11, 'column', 1), piece(14, 'bookcase', 2), piece(6, 'bookcase', 1)];
    expect(cascade(hall(5), all, 0, 1)).toMatchObject({ end: 'burst', falls: [{ piece: 0, struck: 1 }, { piece: 1, struck: 2 }, { piece: 2, struck: 3 }, { piece: 3, struck: 4 }, { piece: 4, struck: 'door' }] });
    expect(cascade(hall(6), all, 0, 1).end).toBe('held');
  });

  it('stops where nothing is in reach, at stone, and at one that is struck in the face', () => {
    expect(cascade(hall(2), [piece(1, 'armour', 1), piece(3, 'armour', 1)], 0, 1)).toMatchObject({ end: 'short', falls: [{ struck: undefined }] });
    const open = new Uint8Array(24).fill(1);
    open[2] = 0;
    expect(cascade(hall(2, open), [piece(1, 'column', 1), piece(3, 'armour', 1)], 0, 1)).toMatchObject({ end: 'short', falls: [{ struck: 'stone', over: 0 }] });
    const faced = cascade(hall(2), [piece(1, 'bookcase', 1), piece(3, 'armour', 3)], 0, 1);
    expect(faced).toMatchObject({ end: 'face', rocks: 1 });
    expect(faced.pieces.map(({ isDown }) => isDown)).toEqual([true, false]);
  });
});

const found = <Found>(search: Generator<void, Found>): Found => {
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
};
const laidOut = ROUNDS.flatMap((round) => [1, 2, 3, 4].map((seed) => {
  const [width, height] = TOPPLE[round].size;
  const floor = { width, height, open: new Uint8Array(width * height).fill(1), entry: 0 };
  const exit = seed % 2 ? { square: width * 2 - 1, way: 1 as const } : { square: width * height - 3, way: 0 as const };
  const from = performance.now();
  return { round, seed, laid: found(layTopple(floor, exit, TOPPLE[round], createRng(seed * 71 + round)))!, took: performance.now() - from };
}));

function playOut(run: ToppleRun): ToppleRun {
  const asks = toppler(run);
  for (let k = 0; k < 60 * 120 && !run.result; k++) run.tick(1 / 60, { ...NOTHING_ASKED, ...asks(1 / 60) });
  return run;
}

describe('a hall of things to topple', () => {
  it('has a run as heavy as the round asks for, and is not solved as it stands', () => {
    for (const { round, seed, laid } of laidOut) {
      const name = `round ${round}, seed ${seed}`;
      expect(laid, name).toBeDefined();
      expect(laid.hall.door.weight, name).toBe(TOPPLE[round].weight);
      expect(laid.best.turns, name).toBeGreaterThanOrEqual(Math.min(3, TOPPLE[round].wrong));
      expect(laid.best.run.length, name).toBeGreaterThanOrEqual(laid.hall.door.weight);
      expect(new Set(laid.pieces.map(({ square }) => square)).size).toBe(laid.pieces.length);
    }
  });

  it('is won with one ram by turning what the solution says, well, in the time it is meant to take', () => {
    for (const { round, seed, laid } of laidOut) {
      const run = playOut(startTopple(laid, round, TOPPLE[round].par));
      const name = `round ${round}, seed ${seed}`;
      expect(run.result, name).toBeDefined();
      expect(run.result!.grade, name).toBe('well');
      expect([run.rams, run.most], name).toEqual([1, laid.best.run.length]);
    }
  });

  it('stands everything up again after a run that came to nothing', () => {
    // One suit of armour before her, with nothing in its reach.
    const pieces = [piece(1, 'armour', 1), piece(6, 'bookcase', 1)];
    const run = startTopple({ hall: hall(2), pieces, entry: 0, best: { run: [], turns: 0, ram: 1 }, busts: [] }, 1, 30);
    const before = run.pieces;
    const press = (id: string, seconds: number) => {
      for (let k = 0; k < seconds * 60; k++) run.tick(1 / 60, { ...NOTHING_ASKED, deeds: pressed(run.arrows, id, k === 0 ? undefined : HELD) });
      for (let k = 0; k < 90; k++) run.tick(1 / 60, NOTHING_ASKED);
    };
    const hold = (seconds: number) => press('ram', seconds);
    // Held, but not long enough: it only rocks, and is not counted.
    hold(0.3);
    expect([run.rams, run.pieces]).toEqual([0, before]);
    expect(run.happenings.some(({ kind }) => kind === 'rocks')).toBe(true);
    hold(1);
    expect([run.rams, run.pieces.map(({ isDown }) => isDown)]).toEqual([1, [true, false]]);
    expect(run.canUndo).toBe(true);
    // What is down has no arrows: there is only the other to ram, far along her way.
    expect(run.arrows).toMatchObject([{ id: 'ram', piece: 1 }]);
    run.undo();
    expect(run.pieces).toEqual(before);
    // Its bent arrow turns it a quarter for each press, to the right; and one that faces her would only rock.
    expect(run.arrows).toMatchObject([{ id: 'turn', piece: 0, square: 1 }, { id: 'ram', piece: 0, square: 1 }]);
    press('turn', 0.05);
    expect(run.pieces[0].way).toBe(2);
    expect(run.isFaced).toBe(false);
    press('turn', 0.05);
    expect([run.pieces[0].way, run.isFaced]).toEqual([3, true]);
  });
});

it.skipIf(!process.env.STATS)('says how they are laid', () => {
  for (const { round, seed, laid, took } of laidOut) {
    const run = playOut(startTopple(laid, round, TOPPLE[round].par));
    console.log(round, seed, laid.best.run.map(({ piece: i, way }) => `${laid.pieces[i].kind[0]}${'^>v<'[way]}`).join(' '), `turns ${laid.best.turns}`, `${laid.pieces.length} things`, `${run.result?.seconds.toFixed(0)} s of ${TOPPLE[round].par}`, `${took.toFixed(0)} ms`);
  }
});
