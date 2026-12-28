import { describe, expect, it } from 'vitest';
import { NOTHING_ASKED, ROUNDS, type Asked, type Round } from '../src/minigames/frame';
import { beside, crossByThought, heardAt, layFloor, opensFrom, workOut, type Board, type TrapFloor } from '../src/minigames/trap/floor';
import { FALLS, FINGER, TRAP } from '../src/minigames/trap/measures';
import { startTrap, type TrapRun } from '../src/minigames/trap/trap';
import { saysNow } from '../src/minigames/trap/words';

const SEEDS = Array.from({ length: 100 }, (_, seed) => seed);
const TICK = 1 / 60;

/** A floor drawn from the far row to the near one: `S` where Mouse begins, `*` a false stone, a space where there is none. */
function drawn(rows: string[], round: Round = 1): TrapFloor {
  const near = [...rows].reverse().join('');
  return { wide: rows[0].length, high: rows.length, round, seed: 1, steps: 0, open: Uint8Array.from(near, (c) => (c === ' ' ? 0 : 1)), isFalse: Uint8Array.from(near, (c) => (c === '*' ? 1 : 0)), start: near.indexOf('S'), lever: Math.floor(rows.length / 2) };
}
const whole = (wide: number, high: number): Board => ({ wide, high, open: new Uint8Array(wide * high).fill(1) });
/** As large as the rooms that each round looks for: three stones for every two squares of a metre. */
const BOARDS: Record<Round, Board> = { 1: whole(9, 6), 2: whole(10, 6), 3: whole(11, 7), 4: whole(12, 7), 5: whole(13, 7) };

// 10 11*12 13 14
//  5S 6  7  8  9
//  0  1  2  3* 4
const SMALL = ['.*...', 'S....', '...*.'];
/** The picture is as wide as the floor, a stone for every whole number, and the pouch is off to its left. */
const start = (floor: TrapFloor) => startTrap(floor, ({ x, y }) => { const [c, r] = [Math.round(x), Math.round(y)]; return c >= 0 && r >= 0 && c < floor.wide && r < floor.high ? r * floor.wide + c : undefined; }, ({ x }) => x < -2);
const tick = (run: TrapRun, seconds: number, asked: Partial<Asked> = {}) => { run.tick(TICK, { ...NOTHING_ASKED, ...asked }); for (let i = 1; i < Math.round(seconds / TICK); i++) run.tick(TICK, NOTHING_ASKED); };
const finger = (kind: 'down' | 'move' | 'up', x: number, y: number) => ({ kind, id: 1, x, y, isFinger: true });
const placeOf = (run: TrapRun, stone: number) => [stone % run.floor.wide, Math.floor(stone / run.floor.wide)] as const;
const tap = (run: TrapRun, stone: number, seconds = 1) => { const [x, y] = placeOf(run, stone); tick(run, seconds, { touches: [finger('down', x, y), finger('up', x, y)] }); };
const hold = (run: TrapRun, stone: number, seconds = FINGER.holds + 0.05) => { const [x, y] = placeOf(run, stone); tick(run, seconds, { touches: [finger('down', x, y)] }); tick(run, TICK, { touches: [finger('up', x, y)] }); };
const sorted = (of: Iterable<number>) => [...of].sort((a, b) => a - b);

describe('what is heard on a trap floor', () => {
  it('is how many of the eight stones beside one are false', () => {
    const floor = drawn(SMALL);
    expect(SMALL.length * 5).toBe(floor.isFalse.length);
    expect(Array.from(floor.isFalse.keys(), (stone) => heardAt(floor, stone))).toEqual([0, 0, 1, 0, 1, 1, 1, 2, 1, 1, 1, 0, 1, 0, 0]);
  });

  it('opens what is beside a silent stone, and on from there, but never through a gap', () => {
    const floor = drawn(SMALL);
    expect(opensFrom(floor, 0, () => false).map(({ stone, after }) => [stone, after])).toEqual([[0, 0], [1, 1], [5, 1], [6, 1], [2, 2], [7, 2]]);
    expect(beside(drawn(['. .', 'S .']), 0)).toEqual([3]);
  });

  it('can be worked out from one number, or from two that have stones in common', () => {
    const floor = drawn(SMALL);
    // 5 hears one among 10 and 11, and 6 one among 10, 11 and 12: so 12 is sound.
    const opened = new Set([0, 1, 2, 5, 6, 7]);
    expect(workOut(floor, new Set([5]), new Set([11]))).toEqual({ sound: [0, 1, 6, 10], isFalse: [], thought: 1 });
    expect(workOut(floor, new Set([10, 5, 6]), new Set())).toEqual({ sound: [], isFalse: [11], thought: 1 });
    expect(workOut(floor, opened, new Set(), 1)).toBeUndefined();
    expect(workOut(floor, opened, new Set())).toEqual({ sound: [12], isFalse: [], thought: 2 });
  });
});

describe.each(ROUNDS)('the floors of round %i', (round) => {
  const floors = SEEDS.map((seed) => layFloor(BOARDS[round], round, seed)!);

  it('can all be crossed by thought, without ever treading on a false stone', () => {
    for (const floor of floors) {
      const crossed = crossByThought(floor, TRAP[round].thought)!;
      expect([...crossed.opened].some((stone) => floor.isFalse[stone])).toBe(false);
      expect([...crossed.opened].some((stone) => stone % floor.wide === floor.wide - 1 && Math.abs(Math.floor(stone / floor.wide) - floor.lever) <= 1)).toBe(true);
      expect(crossed.hardest).toBe(TRAP[round].thought);
      expect(crossed.steps).toBeGreaterThanOrEqual(TRAP[round].steps[0]);
      expect(crossed.steps).toBeLessThanOrEqual(TRAP[round].steps[1]);
      expect(heardAt(floor, floor.start)).toBe(0);
    }
  });

  it('are different for each seed, and the same for the same one', () => {
    expect(new Set(floors.map(({ isFalse }) => isFalse.join(''))).size).toBe(SEEDS.length);
    expect(layFloor(BOARDS[round], round, 7)).toEqual(floors[7]);
  });
});

describe('a run over the trap floor', () => {
  it('goes to a stone that is tapped and chalks what is heard there, and round the silent ones', () => {
    const run = start(drawn(SMALL));
    expect(sorted(run.chalked.keys())).toEqual([5]);
    tap(run, 0);
    expect(sorted(run.chalked.keys())).toEqual([0, 1, 2, 5, 6, 7]);
    expect(run.falls).toBe(0);
  });

  it('will not go to a stone that is beside none it knows, and says so', () => {
    const run = start(drawn(SMALL));
    tap(run, 8, TICK);
    expect(run.happenings.at(-1)).toMatchObject({ kind: 'far', stone: 8 });
    expect(saysNow(run)).toBe('Too far to reach. One beside those you know.');
    expect(run.doing).toBe('stands');
  });

  it('pegs a stone when a finger stays on it, once, and a second time takes the peg out', () => {
    const run = start(drawn(SMALL));
    hold(run, 11, FINGER.holds - 0.1);
    expect(run.pegs.size).toBe(0);
    // It was let go early, so it was a tap, and Mouse trod on a false one.
    expect(run.happenings.some(({ kind }) => kind === 'falls') || run.doing === 'runs').toBe(true);
    const other = start(drawn(SMALL));
    hold(other, 11, 2);
    expect(sorted(other.pegs)).toEqual([11]);
    expect(other.doing).toBe('stands');
    tap(other, 11);
    expect(sorted(other.pegs)).toEqual([11]);
    expect([other.falls, other.happenings.at(-1)!.kind]).toEqual([0, 'pegged']);
    hold(other, 11);
    expect(other.pegs.size).toBe(0);
  });

  it('takes a peg out of the pouch to the stone where the finger lets it go', () => {
    const run = start(drawn(SMALL));
    tick(run, 0.1, { touches: [finger('down', -3, 0)] });
    tick(run, 0.1, { touches: [finger('move', 1, 2)] });
    expect(run.carried).toEqual({ x: 1, y: 2 });
    tick(run, 0.1, { touches: [finger('up', 1, 2)] });
    expect([sorted(run.pegs), run.carried]).toEqual([[11], undefined]);
  });

  it('runs over the rest beside a number whose false ones are pegged, and only then', () => {
    const run = start(drawn(SMALL));
    tap(run, 0);
    tap(run, 6);
    expect(run.chalked.size).toBe(6);
    hold(run, 11);
    tap(run, 6);
    expect(run.falls).toBe(0);
    expect(sorted(run.chalked.keys())).toEqual([0, 1, 2, 5, 6, 7, 10, 12]);
  });

  it('hangs from a false stone, back on the one before it after a while, and has the noise counted', () => {
    const run = start(drawn(SMALL));
    tap(run, 11, 0.5);
    expect([run.doing, run.falls]).toEqual(['hangs', 1]);
    tick(run, FALLS);
    expect([run.doing, run.at]).toEqual(['stands', { x: 0, y: 1 }]);
    // Known from now on: nobody treads on it again, and it counts as pegged.
    tap(run, 11);
    expect(run.falls).toBe(1);
    tap(run, 5);
    expect(sorted(run.chalked.keys())).toEqual([0, 1, 2, 5, 6, 7, 10]);
  });

  it('has the pegs in hand after a tap on the pouch, until another', () => {
    const run = start(drawn(SMALL));
    const pouch = () => tick(run, 0.1, { touches: [finger('down', -3, 0), finger('up', -3, 0)] });
    pouch();
    expect(run.isPegging).toBe(true);
    tap(run, 11);
    tap(run, 10);
    tap(run, 10);
    // A stone it knows is still run to.
    expect([sorted(run.pegs), run.falls, run.at]).toEqual([[11], 0, { x: 0, y: 1 }]);
    pouch();
    tap(run, 10);
    expect([run.isPegging, run.chalked.has(10)]).toEqual([false, true]);
  });

  it('does what is tapped while it hangs, as soon as it is out', () => {
    const run = start(drawn(SMALL));
    tap(run, 11, 0.5);
    tap(run, 0, 0.5);
    expect(run.chalked.has(0)).toBe(false);
    tick(run, FALLS);
    expect(run.chalked.has(0)).toBe(true);
  });

  it('does every stone that is tapped, in order, however quickly', () => {
    const run = start(drawn(SMALL));
    for (const stone of [0, 7, 2, 12]) tap(run, stone, 3 * TICK);
    expect(run.waiting.length).toBeGreaterThan(1);
    tick(run, 2);
    expect(run.waiting).toEqual([]);
    expect(run.chalked.has(12)).toBe(true);
    expect(run.falls).toBe(0);
  });

  it('pulls the lever once it is across, locks every false stone, and is over', () => {
    const run = start(drawn(SMALL));
    tap(run, 0);
    hold(run, 11);
    tap(run, 12);
    tap(run, 13);
    expect(run.since).toBeGreaterThan(0);
    tick(run, 4);
    expect(run.happenings.filter(({ kind }) => kind === 'locks').map(({ stone }) => stone)).toEqual([3, 11]);
    expect(run.result).toMatchObject({ noises: 0, mistakes: 0, clean: 1, grade: 'well' });
  });

  it('is played by keys: a frame over a stone, one that tries it and one that pegs it', () => {
    const run = start(drawn(SMALL));
    tick(run, TICK, { up: 1 });
    tick(run, TICK);
    tick(run, TICK, { right: 1 });
    expect(run.cursor).toBe(11);
    tick(run, TICK, { turn: true });
    expect(sorted(run.pegs)).toEqual([11]);
    tick(run, TICK, { right: -1 });
    tick(run, 1, { press: true });
    expect(run.chalked.has(10)).toBe(true);
  });

  it('shows whoever is stuck a stone that must be sound, one after another, and so always ends', () => {
    const run = start(layFloor(BOARDS[3], 3, 4)!);
    let shown = 0;
    for (let i = 0; i < 40 && run.since === undefined; i++) {
      while (run.shown === undefined && run.since === undefined && run.time < 900) tick(run, 1);
      if (run.shown === undefined) break;
      expect(run.floor.isFalse[run.shown]).toBe(0);
      shown++;
      tap(run, run.shown);
    }
    expect(shown).toBeGreaterThan(3);
    tick(run, 5);
    expect(run.result).toMatchObject({ noises: 0, mistakes: shown });
  });
});

/** Plays a floor: works out the next thing, which takes so long, and does it; now and then treads on any stone beside those known. */
function play(floor: TrapFloor, thinks: number, isRash: (n: number) => boolean) {
  const run = start(floor);
  for (let n = 0; run.since === undefined && run.time < 1000; n++) {
    tick(run, thinks);
    if (run.since !== undefined) break;
    if (isRash(n)) {
      const any = [...run.chalked.keys()].flatMap((stone) => beside(floor, stone)).filter((stone) => !run.chalked.has(stone) && !run.pegs.has(stone) && !run.tipped.has(stone));
      if (any.length) tap(run, any[(n * 7) % any.length], 0.3);
      continue;
    }
    const next = workOut(floor, new Set(run.chalked.keys()), new Set([...run.pegs, ...run.tipped.keys()]));
    if (!next) continue;
    for (const stone of next.isFalse) hold(run, stone);
    if (next.sound.length) tap(run, next.sound[0], 0.5);
  }
  tick(run, 5);
  return run.result!;
}

describe('whoever plays the trap floor', () => {
  const mean = (of: number[]) => of.reduce((sum, one) => sum + one, 0) / of.length;
  it.each(ROUNDS)('has the plan’s time in round %i if they think, and is worse off for haste', (round) => {
    const floors = SEEDS.slice(0, 12).map((seed) => layFloor(BOARDS[round], round, seed)!);
    const careful = floors.map((floor) => play(floor, 1.5, () => false));
    const rash = floors.map((floor) => play(floor, 1.5, (n) => n % 3 === 1));
    expect(careful.every(({ noises, mistakes }) => noises === 0 && mistakes === 0)).toBe(true);
    expect(mean(careful.map(({ seconds }) => seconds))).toBeLessThan(TRAP[round].par);
    expect(mean(rash.map(({ noises }) => noises))).toBeGreaterThan(0.5);
    expect(mean(rash.map(({ quality }) => quality))).toBeLessThan(mean(careful.map(({ quality }) => quality)));
  });
});
