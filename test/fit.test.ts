import { describe, expect, it } from 'vitest';
import { ROUNDS, type Round } from '../src/minigames/frame';
import { covers, layPuzzle, outlineOf, pairsAlike, quartersOf, shapeOf, turnedOnce, waysToFill, type Placed, type Puzzle } from '../src/minigames/fit/cut';
import { startFit, type FitRun } from '../src/minigames/fit/fit';
import { HOLLOWS } from '../src/minigames/fit/hollows';
import { FIT, HELP, OPENS, PICTURE, THUMB, TRAY } from '../src/minigames/fit/measures';
import { saysNow } from '../src/minigames/fit/words';
import { createFitEars } from '../src/minigames/fit/sounds';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { fingerFor, FITTERS, fitter, laidIn, metalOf, playOut, TICK, touch } from './helpers/fitters';

const SEEDS = Array.from({ length: 200 }, (_, seed) => seed);
const wait = (run: FitRun, seconds: number, wide?: number) => { for (let i = 0; i < Math.round(seconds / TICK); i++) run.tick(TICK, { ...NOTHING_ASKED, ...(wide && { wide }) }); };

/** Takes a piece by its metal and lets it go over a place. */
function dragHome(run: FitRun, placed: Placed): void {
  const to = fingerFor(run, placed);
  run.tick(TICK, touch('down', metalOf(run, placed.piece)));
  run.tick(TICK, touch('move', to));
  run.tick(TICK, touch('up', to));
}

/** Two bars, each two squares long, in a hollow of two squares by two. */
function twoBars(round: Round): Puzzle {
  const bar = shapeOf(['██']);
  const [second, third] = [turnedOnce(bar), turnedOnce(turnedOnce(bar))];
  const piece = (y: number) => ({ turned: [bar, second, third, turnedOnce(third)] as const, area: 2, home: { x: 0, y, turn: 0 }, turn: 0 });
  return { round, seed: 1, hollow: shapeOf(['██', '██']), pieces: [piece(0), piece(1)] };
}

describe('shapes on squares cut in quarters', () => {
  it('has the line round a shape by its corners, and a hole the other way round', () => {
    expect(outlineOf(shapeOf(['◣']))!.map((line) => new Set(line.map(String)))).toEqual([new Set(['0,0', '1,0', '0,1'])]);
    const ring = outlineOf(shapeOf(['███', '█·█', '███']))!;
    expect(ring.map((line) => line.length)).toEqual([4, 4]);
    const area = (line: readonly (readonly [number, number])[]) => line.reduce((sum, [x, y], i) => { const [nx, ny] = line[(i + 1) % line.length]; return sum + (x * ny - nx * y) / 2; }, 0);
    expect(ring.map(area).sort()).toEqual([-1, 9]);
    // Two squares that meet at a corner only would not hold together.
    expect(outlineOf(shapeOf(['█·', '·█']))).toBeUndefined();
  });

  it('turns clockwise: what points up then points right', () => {
    const foot = shapeOf(['█·', '█·', '██']);
    expect(quartersOf(turnedOnce(foot))).toEqual(quartersOf(shapeOf(['███', '█··'])));
    expect(quartersOf(turnedOnce(shapeOf(['◢'])))).toEqual(quartersOf(shapeOf(['◣'])));
  });

  it('counts the ways to fill a hollow', () => {
    // Bars that do not turn lie one over the other, either on top; those that do lie side by side as well.
    expect(waysToFill(twoBars(1), [], 9)).toHaveLength(2);
    expect(waysToFill(twoBars(2), [], 9)).toHaveLength(4);
    expect(waysToFill(twoBars(2), [{ piece: 0, at: { x: 1, y: 0, turn: 1 } }], 9)).toEqual([[{ piece: 0, at: { x: 1, y: 0, turn: 1 } }, { piece: 1, at: { x: 0, y: 0, turn: 1 } }]]);
  });
});

describe.each(ROUNDS)('the locks of round %i', (round) => {
  const puzzles = SEEDS.map((seed) => layPuzzle(round, seed));

  it('are cut from their hollow, with nothing left over and few ways to fill it', () => {
    for (const { hollow, pieces } of puzzles) {
      const laid = pieces.flatMap(({ turned, home }) => covers(turned[home.turn], home.x, home.y));
      expect(laid.sort()).toEqual([...quartersOf(hollow)].sort());
      for (const { turned, area } of pieces) {
        expect(outlineOf(turned[0])).toHaveLength(1);
        expect(area).toBeGreaterThanOrEqual(1.5);
        expect(Math.max(turned[0].wide, turned[0].high)).toBeLessThanOrEqual(3);
      }
    }
    const ways = puzzles.map((puzzle) => waysToFill(puzzle, [], 9).length);
    expect(Math.min(...ways)).toBe(1);
    expect(Math.max(...ways)).toBeLessThanOrEqual(2);
  });

  it('have so many pieces, as alike as the round asks, lying turned only where they can be turned', () => {
    expect(new Set(puzzles.map(({ pieces }) => pieces.length))).toEqual(new Set([[4, 5, 6, 7, 8][round - 1]]));
    const alike = puzzles.map(({ pieces }) => pairsAlike(pieces));
    expect(Math.min(...alike)).toBeGreaterThanOrEqual([0, 0, 1, 2, 3][round - 1]);
    // No piece needs more than two taps to lie as it was cut.
    for (const { turn } of puzzles.flatMap(({ pieces }) => pieces)) expect([0, 2, 3]).toContain(turn);
    const turned = puzzles.filter(({ pieces }) => pieces.some(({ turn }) => turn > 0)).length;
    expect(turned).toBe(round === 1 ? 0 : SEEDS.length);
  });

  it('are different from seed to seed, and the same for the same seed', () => {
    expect(new Set(puzzles.map(({ pieces, hollow }) => JSON.stringify([pieces.map(({ turned }) => turned[0]), hollow]))).size).toBeGreaterThan(SEEDS.length * 0.97);
    expect(layPuzzle(round, 7)).toEqual(puzzles[7]);
  });

  it('begin with every piece on the leather, clear of the hollow and of each other', () => {
    for (const puzzle of puzzles) {
      const { pieces, square } = startFit(puzzle);
      const boxes = pieces.map(({ at, turn }, i) => { const { wide, high } = puzzle.pieces[i].turned[turn]; return { left: at.x - (wide * square) / 2, right: at.x + (wide * square) / 2, low: at.y - (high * square) / 2, high: at.y + (high * square) / 2 }; });
      boxes.forEach((a, i) => {
        expect(Math.min(Math.abs(a.left), Math.abs(a.right))).toBeGreaterThan((puzzle.hollow.wide * square) / 2 + TRAY.from - 1e-6);
        expect(Math.max(-a.left, a.right)).toBeLessThan(PICTURE.wide);
        expect(a.low).toBeGreaterThanOrEqual(TRAY.low - 1e-6);
        expect(a.high).toBeLessThanOrEqual(TRAY.high + 1e-6);
        // The boxes round two pieces share 8 points of a phone's picture at most, which is less than their cut corners.
        for (const b of boxes.slice(0, i)) expect(Math.min(a.right - b.left, b.right - a.left, a.high - b.low, b.high - a.low), `${round} ${puzzle.seed}`).toBeLessThan(0.04);
      });
    }
  });

  it('are large enough for a thumb on a phone', () => {
    // Half the picture is 195 points high. Apple asks for 44 points at least.
    for (const puzzle of puzzles) {
      const { square } = startFit(puzzle);
      for (const { turned: [{ wide, high }] } of puzzle.pieces) expect(Math.max(wide, high) * square * 195).toBeGreaterThan(72);
      expect(square * 195).toBeGreaterThan(42);
    }
  });

  it('can be filled by a finger, in every way there is', () => {
    for (const puzzle of puzzles.slice(0, 40)) for (const way of waysToFill(puzzle, [], 9)) {
      const run = startFit(puzzle);
      for (const placed of way) {
        while (run.pieces[placed.piece].turn !== placed.at.turn) {
          run.tick(TICK, touch('down', metalOf(run, placed.piece)));
          run.tick(TICK, touch('up', metalOf(run, placed.piece)));
        }
        // The others have moved aside, and the last one is home.
        wait(run, 0.5);
        dragHome(run, placed);
        expect(run.pieces[placed.piece].slot).toEqual({ x: placed.at.x, y: placed.at.y });
      }
      expect(run.homes).toBe(puzzle.pieces.length);
      wait(run, OPENS.over + 0.1);
      expect(run.result).toMatchObject({ mistakes: 0 });
    }
  });

  it('open by themselves in the end, with nobody at them', () => {
    for (const puzzle of puzzles.slice(0, 20)) {
      const run = startFit(puzzle);
      const result = playOut(run, undefined)!;
      expect(result.mistakes).toBe(puzzle.pieces.length);
      expect(result.seconds).toBeCloseTo(FIT[round].par * (HELP.first + HELP.each * (puzzle.pieces.length - 1)), 1);
      expect(result.grade).toBe('badly');
    }
  });

  it('are opened by every player, and sooner the better they are', () => {
    const times = (kind: keyof typeof FITTERS) => puzzles.slice(0, 12).map((puzzle, i) => playOut(startFit(puzzle), fitter(FITTERS[kind], i))!);
    const mean = (of: ReturnType<typeof times>) => of.reduce((sum, { seconds }) => sum + seconds, 0) / of.length;
    const [master, practised, middling, poor] = (['master', 'practised', 'middling', 'poor'] as const).map(times);
    expect(mean(master)).toBeLessThan(mean(practised));
    expect(mean(practised)).toBeLessThan(mean(middling));
    expect(mean(middling)).toBeLessThan(mean(poor));
    const share = (of: ReturnType<typeof times>, grade: string) => of.filter((one) => one.grade === grade).length / of.length;
    expect(share(master, 'well')).toBe(1);
    expect(share(poor, 'well')).toBeLessThan(0.2);
  });
});

describe('a piece in the paws', () => {
  const start = (round: Round = 2, seed = 4) => startFit(layPuzzle(round, seed));

  it('is turned a quarter by a tap, however long, and not by a drag', () => {
    const run = start();
    const was = run.pieces[0].turn;
    run.tick(TICK, touch('down', metalOf(run, 0)));
    wait(run, 0.6);
    run.tick(TICK, touch('up', metalOf(run, 0)));
    expect(run.pieces[0].turn).toBe((was + 1) % 4);
    const from = metalOf(run, 0);
    run.tick(TICK, touch('down', from));
    run.tick(TICK, touch('move', { x: from.x, y: from.y + 0.2 }));
    run.tick(TICK, touch('up', { x: from.x, y: from.y + 0.2 }));
    expect(run.pieces[0].turn).toBe((was + 1) % 4);
  });

  it('is not turned in the first round, where every piece lies as it goes in', () => {
    const run = start(1);
    run.tick(TICK, touch('down', metalOf(run, 0)));
    run.tick(TICK, touch('up', metalOf(run, 0)));
    expect(run.pieces[0].turn).toBe(0);
  });

  it('is held over the finger, never under it, but stays by the mouse', () => {
    for (const isFinger of [true, false]) {
      const run = start();
      const from = metalOf(run, 0);
      const middle = { ...run.pieces[0].at };
      run.tick(TICK, touch('down', from, 1, isFinger));
      const to = { x: Math.sign(from.x) * 1.4, y: -0.3 };
      run.tick(TICK, touch('move', to, 1, isFinger));
      wait(run, 0.5);
      const { at, turn } = run.pieces[0];
      const low = at.y - (run.puzzle.pieces[0].turned[turn].high * run.square) / 2;
      if (isFinger) expect(low - to.y).toBeCloseTo(THUMB.above, 2);
      else expect([at.x - to.x, at.y - to.y]).toEqual([expect.closeTo(middle.x - from.x, 2), expect.closeTo(middle.y - from.y, 2)]);
    }
  });

  it('is drawn in to its place while it is still held near it, and let go there it is home', () => {
    const run = startFit(twoBars(1));
    const from = metalOf(run, 0);
    const to = fingerFor(run, { piece: 0, at: { x: 0, y: 1, turn: 0 } });
    run.tick(TICK, touch('down', from));
    // A third of a square off, each way.
    run.tick(TICK, touch('move', { x: to.x + run.square / 3, y: to.y + run.square / 3 }));
    wait(run, 0.5);
    expect(run.over).toEqual({ piece: 0, at: { x: 0, y: 1, turn: 0 } });
    expect(run.pieces[0].at).toEqual({ x: expect.closeTo(run.corner.x + run.square, 3), y: expect.closeTo(run.corner.y + run.square * 1.5, 3) });
    expect(run.homes).toBe(0);
    run.tick(TICK, touch('up', { x: to.x + run.square / 3, y: to.y + run.square / 3 }));
    expect(run.homes).toBe(1);
  });

  it('goes back where it lay if it has no room, and lies where it is put on the leather', () => {
    const run = startFit(twoBars(2));
    dragHome(run, { piece: 0, at: { x: 0, y: 0, turn: 0 } });
    wait(run, 0.5);
    const was = { ...run.pieces[1].at };
    // The other bar under the first: the only room is a square and a half higher.
    dragHome(run, { piece: 1, at: { x: 0, y: -0.5, turn: 0 } });
    expect(run.lands).toBeUndefined();
    expect(run.pieces[1].slot).toBeUndefined();
    expect(run.happenings.at(-1)).toMatchObject({ kind: 'nearly', piece: 1 });
    wait(run, 1.5);
    expect(run.pieces[1].at).toEqual({ x: expect.closeTo(was.x, 2), y: expect.closeTo(was.y, 2) });
    const side = was.x > 0 ? -1 : 1;
    run.tick(TICK, touch('down', metalOf(run, 1)));
    run.tick(TICK, touch('move', { x: side * 1.5, y: -0.6 }));
    run.tick(TICK, touch('up', { x: side * 1.5, y: -0.6 }));
    wait(run, 1);
    expect(Math.sign(run.pieces[1].at.x)).toBe(side);
  });

  it('has the place that it drops into lit from a little over a square away, in any round, and goes there let go', () => {
    const run = startFit(twoBars(2));
    dragHome(run, { piece: 0, at: { x: 0, y: 0, turn: 0 } });
    wait(run, 0.5);
    // Too low by a square and a fifth: not drawn in, but shown where it goes.
    const to = fingerFor(run, { piece: 1, at: { x: 0, y: 1, turn: 0 } });
    const low = { x: to.x, y: to.y - 1.2 * run.square };
    run.tick(TICK, touch('down', metalOf(run, 1)));
    expect(run.lands).toBeUndefined();
    run.tick(TICK, touch('move', low));
    wait(run, 0.5);
    expect(run.over).toBeUndefined();
    expect(run.lands).toEqual({ piece: 1, at: { x: 0, y: 1, turn: 0 } });
    expect(run.pieces[1].at.y).toBeCloseTo(run.corner.y + run.square * (1.5 - 1.2), 3);
    run.tick(TICK, touch('up', low));
    expect(run.pieces[1].slot).toEqual({ x: 0, y: 1 });
    expect(run.lands).toBeUndefined();
  });

  it('goes home where the lock glows for it, though it is let go a square and a half away', () => {
    const run = start(1);
    const { home } = run.puzzle.pieces[0];
    const to = fingerFor(run, { piece: 0, at: home });
    const off = { x: to.x, y: to.y - 1.5 * run.square };
    run.tick(TICK, touch('down', metalOf(run, 0)));
    run.tick(TICK, touch('move', off));
    run.tick(TICK, touch('up', off));
    expect(run.pieces[0].slot).toEqual({ x: home.x, y: home.y });
  });

  it('is said to be nearly there, where nothing glows, if it fits a square and a half away', () => {
    const run = start(2);
    const [{ piece, at }] = waysToFill(run.puzzle)[0];
    while (run.pieces[piece].turn !== at.turn) {
      run.tick(TICK, touch('down', metalOf(run, piece)));
      run.tick(TICK, touch('up', metalOf(run, piece)));
    }
    wait(run, 0.5);
    // Beside the hollow's lowest or highest row, where there is no nearer place.
    const to = fingerFor(run, { piece, at });
    const way = at.y === 0 ? -1 : 1;
    const row = at.y === 0 ? 0 : run.puzzle.hollow.high - run.puzzle.pieces[piece].turned[at.turn].high;
    const off = { x: to.x, y: to.y + (row - at.y + way * 1.5) * run.square };
    run.tick(TICK, touch('down', metalOf(run, piece)));
    run.tick(TICK, touch('move', off));
    run.tick(TICK, touch('up', off));
    expect(run.pieces[piece].slot).toBeUndefined();
    expect(run.happenings.at(-1)).toMatchObject({ kind: 'nearly', piece });
    expect(run.nearly).toBe(way < 0 ? 'higher' : 'lower');
  });

  it('is turned by each of several taps in one place, though it turns from under the finger', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const run = start(3, seed);
      const from = metalOf(run, 0);
      const was = run.pieces[0].turn;
      for (let i = 0; i < 4; i++) {
        run.tick(TICK, touch('down', from));
        run.tick(TICK, touch('up', from));
        wait(run, 0.4);
      }
      expect(run.happenings.filter(({ kind }) => kind === 'turned').map(({ piece }) => piece)).toEqual([0, 0, 0, 0]);
      expect(run.pieces[0].turn).toBe(was);
    }
  });

  it('stays on its own side of the lock when it is turned', () => {
    let [turns, crossed] = [0, 0];
    for (const seed of SEEDS.slice(0, 12)) for (let i = 0; i < 8; i++) {
      const run = start(5, seed);
      const side = Math.sign(run.pieces[i].at.x);
      run.tick(TICK, touch('down', metalOf(run, i)));
      run.tick(TICK, touch('up', metalOf(run, i)));
      wait(run, 0.4);
      turns++;
      if (Math.sign(run.pieces[i].at.x) !== side) crossed++;
    }
    expect(crossed / turns).toBeLessThan(0.03);
  });

  it('can be taken out of the hollow again', () => {
    const run = start(1);
    const home = { piece: 0, at: run.puzzle.pieces[0].home };
    dragHome(run, home);
    wait(run, 0.5);
    expect(run.homes).toBe(1);
    run.tick(TICK, touch('down', metalOf(run, 0)));
    run.tick(TICK, touch('move', { x: 1.5, y: 0 }));
    expect(run.homes).toBe(0);
  });

  it('glows where it goes in the first round only', () => {
    for (const round of ROUNDS) {
      const run = start(round);
      expect(run.glow).toBeUndefined();
      const from = metalOf(run, 1);
      run.tick(TICK, touch('down', from));
      run.tick(TICK, touch('move', { x: from.x, y: from.y + 0.2 }));
      if (round === 1) expect(run.glow).toEqual({ piece: 1, at: run.puzzle.pieces[1].home });
      else expect(run.glow).toBeUndefined();
    }
  });

  it('can be taken, turned and put in with keys alone', () => {
    const run = start(2, 4);
    // The keys are up as it begins, as the page has them (a push already held is not counted: #382).
    run.tick(TICK, NOTHING_ASKED);
    const goTo = (x: number, y: number) => {
      for (let i = 0; i < 400 && Math.hypot(run.paws.x - x, run.paws.y - y) > 0.03; i++) {
        const far = Math.hypot(x - run.paws.x, y - run.paws.y);
        run.tick(TICK, { ...NOTHING_ASKED, right: (x - run.paws.x) / far, up: (y - run.paws.y) / far });
      }
    };
    for (const { piece, at } of waysToFill(run.puzzle)[0]) {
      const from = metalOf(run, piece);
      goTo(from.x, from.y);
      run.tick(TICK, { ...NOTHING_ASKED, press: true });
      while (run.pieces[piece].turn !== at.turn) run.tick(TICK, { ...NOTHING_ASKED, turn: true });
      const to = fingerFor(run, { piece, at });
      goTo(run.corner.x + (at.x + run.puzzle.pieces[piece].turned[at.turn].wide / 2) * run.square, to.y + THUMB.above + (run.puzzle.pieces[piece].turned[at.turn].high * run.square) / 2);
      run.tick(TICK, { ...NOTHING_ASKED, press: true });
    }
    expect(run.homes).toBe(5);
  });

  it('is where the finger is on a screen narrower than a phone’s, which is seen from further off', () => {
    const run = start(1);
    wait(run, 0.1, 4 / 3);
    expect(run.back).toBeCloseTo(PICTURE.wide / (4 / 3), 5);
    const from = metalOf(run, 0);
    run.tick(TICK, { ...touch('down', { x: from.x / run.back, y: from.y / run.back }), wide: 4 / 3 });
    expect(run.pieces[0].isHeld).toBe(true);
  });
});

describe('the lock’s own help', () => {
  it('puts out a piece that is in the way, and fits the rest round what is right', () => {
    let seen = 0;
    for (const seed of SEEDS.slice(0, 60)) {
      const run = startFit(layPuzzle(2, seed));
      // Every piece anywhere it goes but home, if there is such a place that spoils the rest.
      const { hollow, pieces } = run.puzzle;
      const spoils = [...Array(hollow.wide * hollow.high).keys()].map((k) => ({ x: k % hollow.wide, y: Math.floor(k / hollow.wide), turn: pieces[0].turn }))
        .find((at) => covers(pieces[0].turned[at.turn], at.x, at.y).every((key) => quartersOf(hollow).has(key)) && !waysToFill(run.puzzle, [{ piece: 0, at }]).length);
      if (!spoils) continue;
      seen++;
      dragHome(run, { piece: 0, at: spoils });
      expect(laidIn(run)).toEqual([{ piece: 0, at: spoils }]);
      expect(run.isSpoilt).toBe(true);
      wait(run, 4.5);
      expect(saysNow(run)).not.toMatch(/wrong place/);
      wait(run, 1);
      expect(saysNow(run)).toMatch(run.happenings.some(({ kind }) => kind === 'turned') ? /wrong place/ : /wrong place|Tap/);
      expect(playOut(run, undefined)).toBeDefined();
      expect(run.homes).toBe(5);
    }
    expect(seen).toBeGreaterThan(20);
  });
});

describe('what is heard at the lock', () => {
  it('is every piece as it goes home, the bolt and the door, each once and from the lock', () => {
    const run = startFit(layPuzzle(1, 3));
    const hear = createFitEars(run, { x: 1, y: 2, z: 3 });
    const heard: ReturnType<typeof hear> = [];
    const player = fitter(FITTERS.master, 2);
    while (!run.result) {
      run.tick(TICK, run.homes < run.pieces.length ? player(run) : NOTHING_ASKED);
      heard.push(...hear());
    }
    expect(hear()).toEqual([]);
    const count = (name: string) => heard.filter((one) => one.name === name).length;
    // Four pieces, and the bolt's own clunk.
    expect(count('hook bites')).toBe(5);
    expect([count('bow winds'), count('sack lands')]).toEqual([1, 1]);
    expect(heard.every(({ at }) => at?.x === 1 && at.y === 2 && at.z === 3)).toBe(true);
  });
});

it('has hollows that hold together, with rows as long as each other', () => {
  for (const rows of Object.values(HOLLOWS).flat()) {
    expect(new Set(rows.map((row) => [...row].length)).size).toBe(1);
    expect(outlineOf(shapeOf(rows))).toBeDefined();
  }
});

describe('what Mouse’s lock says of a piece let go turned wrong, and once another is taken (#382)', () => {
  /** Turns a piece by taps until it lies `turn`, and lets it go where the finger would put it at `at`. */
  function letGo(run: FitRun, piece: number, at: Placed['at']) {
    while (run.pieces[piece].turn !== at.turn) {
      run.tick(TICK, touch('down', metalOf(run, piece)));
      run.tick(TICK, touch('up', metalOf(run, piece)));
      wait(run, 0.5);
    }
    const to = fingerFor(run, { piece, at });
    for (const [kind, where] of [['down', metalOf(run, piece)], ['move', to], ['up', to]] as const) run.tick(TICK, touch(kind, where));
    run.tick(TICK, NOTHING_ASKED);
  }
  /** The first lock and piece, from seed 1, where so letting it go over its own place the next way round is told so. */
  function first(kind: string) {
    for (let seed = 1; seed <= 20; seed++) for (const { piece, at } of waysToFill(layPuzzle(2, seed))[0]) {
      const run = startFit(layPuzzle(2, seed));
      wait(run, 0.1);
      letGo(run, piece, { ...at, turn: (at.turn + 1) % 4 });
      if (run.happenings.at(-1)?.kind === kind) return { run, piece, at };
    }
    throw new Error(`no lock of 20 has a piece that is told "${kind}"`);
  }

  it('tells a piece let go over a place where it would fit turned to turn it first', () => {
    const { run } = first('turned wrong');
    expect(saysNow(run)).toBe('Turn it first.');
  });

  it('stops saying "Nearly" as soon as the piece is taken again', () => {
    const { run, piece } = first('nearly');
    expect(saysNow(run)).toMatch(/^Nearly\. A little /);
    run.tick(TICK, touch('down', metalOf(run, piece)));
    run.tick(TICK, touch('move', { x: metalOf(run, piece).x + 0.2, y: metalOf(run, piece).y }));
    expect(saysNow(run) ?? '').not.toMatch(/^Nearly/);
  });
});
