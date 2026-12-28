import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { lineShape, oneSkiShape, skiPlace } from '../src/props/longShot';
import { METRES_PER_UNIT } from '../src/scale';
import { covers, isRoomFor, quartersOf, waysToFill, type Place } from '../src/minigames/fit/cut';
import { CROSSBOW_PIECES, CROSSBOW_SQUARE, crossbowPuzzle, DRAWN, LUTE_MIDDLE } from '../src/minigames/fit/crossbow/puzzle';
import { startFit } from '../src/minigames/fit/fit';
import { FIT, HELP, TRAY } from '../src/minigames/fit/measures';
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

describe('a finger on the long shot’s pieces, which are drawn larger than their places (#382)', () => {
  it('draws the skis and the coil as large as `DRAWN` says', () => {
    const size = (geometry: THREE.BufferGeometry) => { geometry.computeBoundingBox(); const { min, max } = geometry.boundingBox!; return [max.x - min.x, max.z - min.z].map((one) => one * METRES_PER_UNIT); };
    const [skiWide, skiLong] = size(oneSkiShape());
    expect(skiLong).toBeCloseTo(DRAWN.ski.wide, 1);
    expect(Math.abs(skiLong - DRAWN.ski.wide)).toBeLessThan(0.01);
    expect(skiWide).toBeLessThan(DRAWN.ski.high);
    const [lineWide, lineLong] = size(lineShape());
    expect(Math.abs(lineWide - DRAWN.line.wide)).toBeLessThan(0.01);
    expect(Math.abs(lineLong - DRAWN.line.high)).toBeLessThan(0.01);
  });

  // A square is min(0.262, 1.34 / 13, 1.12 / 9) = 0.1031 hands. A ski lies upright at first: its strap's shape is 5 squares
  // long, ±0.258 hands from its middle, but it is drawn 1.74 / 0.12 = 14.5 squares long, ±0.748 hands. A finger has 0.13
  // hands of slack besides.
  const firstSki = () => { const run = startFit(crossbowPuzzle()); return { run, ski: run.pieces[0] }; };

  it('takes a ski by a finger well along it from its strap’s shape, out to its tip and tail, and not beyond', () => {
    for (const along of [0.6, -0.6, 0.85, -0.85]) {
      const { run, ski } = firstSki();
      expect(ski.turn % 2, 'upright').toBe(1);
      run.tick(TICK, touch('down', { x: ski.at.x, y: ski.at.y + along }));
      expect(run.pieces.findIndex(({ isHeld }) => isHeld), `${along}`).toBe(0);
    }
    for (const along of [0.95, -0.95]) {
      const { run, ski } = firstSki();
      run.tick(TICK, touch('down', { x: ski.at.x, y: ski.at.y + along }));
      expect(run.pieces.some(({ isHeld }) => isHeld), `${along}`).toBe(false);
    }
  });

  it('holds a piece where the finger took it, and does not lift it over the finger as the lock does', () => {
    const { run, ski } = firstSki();
    const [from, to] = [{ x: ski.at.x, y: ski.at.y + 0.5 }, { x: ski.at.x + 0.3, y: ski.at.y + 0.5 }];
    const was = { ...ski.at };
    run.tick(TICK, touch('down', from));
    run.tick(TICK, touch('move', to));
    for (let i = 0; i < 30; i++) run.tick(TICK, NOTHING_ASKED);
    // 0.5 s at 38 a second leaves e^-19 of the way to go.
    expect(run.pieces[0].isHeld).toBe(true);
    expect(run.pieces[0].at.x).toBeCloseTo(was.x + 0.3, 4);
    expect(run.pieces[0].at.y).toBeCloseTo(was.y, 4);
  });

  it('lays every piece out whole on the cloth beside the lute, and none over another, whatever the seed', () => {
    for (let seed = 0; seed < 12; seed++) {
      const run = startFit(crossbowPuzzle(seed));
      const edge = (run.puzzle.hollow.wide * run.square) / 2;
      const boxes = run.pieces.map(({ at, turn }, i) => {
        const { wide, high } = run.puzzle.pieces[i].turned[turn];
        const drawn = run.puzzle.pieces[i].drawn ?? { wide: 0, high: 0 };
        const [x, y] = turn % 2 === 0 ? [drawn.wide, drawn.high] : [drawn.high, drawn.wide];
        return { at, half: { x: (Math.max(wide, x) * run.square) / 2, y: (Math.max(high, y) * run.square) / 2 } };
      });
      boxes.forEach(({ at, half }, i) => {
        const name = `${CROSSBOW_PIECES[i]} on seed ${seed}`;
        expect(Math.abs(at.x) - half.x, name).toBeGreaterThanOrEqual(edge + TRAY.from - 1e-9);
        expect(Math.abs(at.x) + half.x, name).toBeLessThanOrEqual(TRAY.to + 1e-9);
        expect(at.y - half.y, name).toBeGreaterThanOrEqual(TRAY.low - 1e-9);
        expect(at.y + half.y, name).toBeLessThanOrEqual(TRAY.high + 1e-9);
        boxes.forEach((other, j) => {
          if (j >= i) return;
          const over = Math.min(half.x + other.half.x - Math.abs(at.x - other.at.x), half.y + other.half.y - Math.abs(at.y - other.at.y));
          expect(over, `${name} and the ${CROSSBOW_PIECES[j]}`).toBeLessThan(0.01);
        });
      });
    }
  });
});

describe('a thumb still on the walk’s stick as the long shot begins (#382)', () => {
  const push = { ...NOTHING_ASKED, right: 0.8, up: 0.3 };
  it('is no keys: the paws do not move and the words are for a finger, until the push is let go and comes again', () => {
    const run = startFit(crossbowPuzzle());
    const was = { x: run.paws.x, y: run.paws.y };
    for (let i = 0; i < 30; i++) run.tick(TICK, push);
    expect(run.paws.isByKeys).toBe(false);
    expect({ x: run.paws.x, y: run.paws.y }).toEqual(was);
    expect(crossbowSaysNow(run, 'pieces')).toBe('Hold a piece: its place shows faintly. Tap to turn it, and drag it there.');
    run.tick(TICK, NOTHING_ASKED);
    run.tick(TICK, push);
    expect(run.paws.isByKeys).toBe(true);
    expect(crossbowSaysNow(run, 'pieces')).toBe('R turns a piece. Space takes it, and lets it go.');
  });
});

describe('what is said of a piece let go turned wrong, and once another is taken (#382)', () => {
  /** The bottle let go over a place: where its finger would put it, lying `turn`. */
  const letGoAt = (run: ReturnType<typeof startFit>, at: Place) => {
    const to = fingerFor(run, { piece: 3, at });
    for (const [kind, where] of [['down', metalOf(run, 3)], ['move', to], ['up', to]] as const) run.tick(TICK, touch(kind, where));
    run.tick(TICK, NOTHING_ASKED);
  };

  it('tells the bottle let go on its cradle but the wrong way round to turn it first', () => {
    const run = startFit(crossbowPuzzle());
    run.tick(TICK, NOTHING_ASKED);
    // It lies two turns from its own (neck away from Fox): over its cradle as it lies, it has no room there or near.
    expect(run.pieces[3].turn).toBe(2);
    letGoAt(run, { ...run.puzzle.pieces[3].home, turn: run.pieces[3].turn });
    expect(run.happenings.at(-1)?.kind).toBe('turned wrong');
    expect(run.pieces[3].slot).toBeUndefined();
    expect(crossbowSaysNow(run, 'pieces')).toBe('Turn it first.');
  });

  it('stops saying "Nearly" as soon as the piece is taken again, and while it is carried over its place', () => {
    const run = startFit(crossbowPuzzle());
    run.tick(TICK, NOTHING_ASKED);
    for (let taps = (4 - run.pieces[3].turn) % 4; taps > 0; taps--) {
      run.tick(TICK, touch('down', metalOf(run, 3)));
      run.tick(TICK, touch('up', metalOf(run, 3)));
      for (let i = 0; i < 30; i++) run.tick(TICK, NOTHING_ASKED);
    }
    // A square and a third above its cradle: near enough to be told which way.
    const { home } = run.puzzle.pieces[3];
    const near = fingerFor(run, { piece: 3, at: { ...home, turn: 0 } });
    near.y += 1.3 * run.square;
    for (const [kind, where] of [['down', metalOf(run, 3)], ['move', near], ['up', near]] as const) run.tick(TICK, touch(kind, where));
    run.tick(TICK, NOTHING_ASKED);
    expect(crossbowSaysNow(run, 'pieces')).toBe('Nearly. A little lower.');
    for (let i = 0; i < 20; i++) run.tick(TICK, NOTHING_ASKED);
    run.tick(TICK, touch('down', metalOf(run, 3)));
    run.tick(TICK, touch('move', fingerFor(run, { piece: 3, at: { ...home, turn: 0 } })));
    expect(run.happenings.at(-1)?.kind).toBe('over its place');
    expect(crossbowSaysNow(run, 'pieces')).toBeUndefined();
  });
});
