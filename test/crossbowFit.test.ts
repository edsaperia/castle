import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { skiPlace } from '../src/props/longShot';
import { METRES_PER_UNIT } from '../src/scale';
import { covers, isRoomFor, quartersOf, waysToFill, type Place } from '../src/minigames/fit/cut';
import { CROSSBOW_PIECES, CROSSBOW_SQUARE, crossbowPuzzle, LUTE_MIDDLE } from '../src/minigames/fit/crossbow/puzzle';
import { startFit } from '../src/minigames/fit/fit';
import { FIT, HELP } from '../src/minigames/fit/measures';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { crossbowSaysNow } from '../src/minigames/fit/crossbow/onPage';
import { fingerFor, FITTERS, fitter, metalOf, playOut, TICK, touch } from './helpers/fitters';

describe('the long shot put together, on the lock’s rules', () => {
  const puzzle = crossbowPuzzle();

  it('has the two skis, the line and the bottle for Mouse; the winding is Dog’s and the umbrella Fox’s', () => {
    expect([...CROSSBOW_PIECES]).toEqual(['left ski', 'right ski', 'line', 'bottle']);
  });

  it('is filled by its four pieces and nothing over: 4½ + 4½ + 2 + 2½ = 13½ squares', () => {
    // Each ski is four whole squares and a half at its tip; the line a diamond of four halves; the bottle two squares and
    // a half at its neck.
    expect(puzzle.pieces.map(({ area }) => area)).toEqual([4.5, 4.5, 2, 2.5]);
    expect(puzzle.hollow.quarters.length / 4).toBe(13.5);
  });

  it('puts each place where the lute shows it, in metres from the belly’s middle', () => {
    const metresAt = ({ x, y }: { x: number; y: number }) => ({ x: (x - LUTE_MIDDLE.x) * CROSSBOW_SQUARE, behind: (LUTE_MIDDLE.y - y) * CROSSBOW_SQUARE });
    // The skis' row is 0.18 m to 0.3 m in front of the belly's middle, about its straps at 0.24 m.
    expect(metresAt({ x: 0, y: 9 }).behind).toBeCloseTo(-0.3, 6);
    expect(metresAt({ x: 0, y: 8 }).behind).toBeCloseTo(-0.18, 6);
    // Each ski's middle 0.48 m out to its own side, near where it lies in the bow, 0.55 m out (`skiPlace`): five squares
    // from 0.18 m to 0.78 m.
    const middleOf = (piece: number) => { const { home, turned: [{ wide }] } = puzzle.pieces[piece]; return metresAt({ x: home.x + wide / 2, y: home.y }).x; };
    expect([middleOf(0), middleOf(1)]).toEqual([expect.closeTo(-0.48, 6), expect.closeTo(0.48, 6)]);
    expect(Math.abs(middleOf(1) - new THREE.Vector3().setFromMatrixPosition(skiPlace(1)).x * METRES_PER_UNIT)).toBeLessThan(0.1);
    // The bottle's cradle, 0.06 m to 0.42 m behind, beside the neck; the hook at the pegbox's end, 0.66 m to 0.78 m behind.
    expect([metresAt({ x: 7, y: 6 }).behind, metresAt({ x: 7, y: 3 }).behind]).toEqual([expect.closeTo(0.06, 6), expect.closeTo(0.42, 6)]);
    expect(metresAt({ x: 5, y: 0 }).behind).toBeCloseTo(0.78, 6);
  });

  it('has one way to fill it, with each piece in its own place', () => {
    const ways = waysToFill(puzzle, [], 3);
    expect(ways.length).toBe(1);
    for (const { piece, at } of ways[0]) expect(at).toEqual(puzzle.pieces[piece].home);
  });

  it('spoils it with a piece anywhere but its own place, as a lock’s piece may', () => {
    const hollow = quartersOf(puzzle.hollow);
    let elsewhere = 0;
    puzzle.pieces.forEach(({ turned, home }, piece) => {
      const own = covers(turned[0], home.x, home.y).sort().join();
      for (const turn of [0, 1, 2, 3]) {
        const shape = turned[turn];
        for (let x = 0; x <= puzzle.hollow.wide - shape.wide; x++) for (let y = 0; y <= puzzle.hollow.high - shape.high; y++) {
          if (!isRoomFor(shape, x, y, hollow) || covers(shape, x, y).sort().join() === own) continue;
          const at: Place = { x, y, turn };
          elsewhere++;
          expect(waysToFill(puzzle, [{ piece, at }]).length, `${CROSSBOW_PIECES[piece]} at ${x} ${y} ${turn}`).toBe(0);
        }
      }
    });
    // There are such places: a ski one square along, or the bottle on its side in the skis' row.
    expect(elsewhere).toBeGreaterThan(0);
  });

  it('gives the pieces as they were carried: the skis upright, one tap each; the bottle neck away, two; the line any way', () => {
    const taps = puzzle.pieces.map(({ turn }) => (4 - turn) % 4);
    expect(taps).toEqual([1, 1, 0, 2]);
    expect(puzzle.pieces[0].turned[puzzle.pieces[0].turn].high).toBe(5);
    expect(FIT[puzzle.round].turns).toBe(true);
  });

  it('is filled by a practised player well inside the par of 36 s', () => {
    const run = startFit(puzzle);
    const result = playOut(run, fitter(FITTERS.practised, 3));
    expect(run.homes).toBe(4);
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
    tickFor(par * HELP.each * 3);
    expect(run.homes).toBe(4);
  });
});

describe('what is said while the long shot is put together', () => {
  it('says that a piece does not go there until another is taken, and no longer', () => {
    const run = startFit(crossbowPuzzle());
    run.tick(TICK, { ...NOTHING_ASKED, wide: 2 });
    // The bottle, turned right, let go where the line goes: there is no room for it there.
    for (let taps = (4 - run.pieces[3].turn) % 4; taps > 0; taps--) {
      run.tick(TICK, touch('down', metalOf(run, 3)));
      run.tick(TICK, touch('up', metalOf(run, 3)));
      for (let i = 0; i < 30; i++) run.tick(TICK, NOTHING_ASKED);
    }
    const wrong = fingerFor(run, { piece: 3, at: { x: 0, y: 0, turn: 0 } });
    for (const [kind, at] of [['down', metalOf(run, 3)], ['move', wrong], ['up', wrong]] as const) run.tick(TICK, touch(kind, at));
    run.tick(TICK, NOTHING_ASKED);
    expect(crossbowSaysNow(run, 'pieces')).toBe('It doesn’t go there.');
    // Another is taken: that is no longer said.
    run.tick(TICK, touch('down', metalOf(run, 2)));
    run.tick(TICK, touch('move', { x: metalOf(run, 2).x + 0.2, y: metalOf(run, 2).y }));
    expect(crossbowSaysNow(run, 'pieces')).not.toBe('It doesn’t go there.');
  });
});
