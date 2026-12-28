// The pipes (docs/MINIGAMES.md, *The pipes*): where water goes, that every round can be turned to the goose, and the run.
import { describe, expect, it } from 'vitest';
import { ROUNDS, NOTHING_ASKED, type Asked } from '../src/minigames/frame';
import { flowOf, layCourse, openTo, tapsBetween, turnsOf, type Course } from '../src/minigames/pipes/course';
import { COURSES, PANEL } from '../src/minigames/pipes/measures';
import { startPipes, type PipesRun } from '../src/minigames/pipes/pipes';
import { resultWords, saysNow } from '../src/minigames/pipes/words';
import { reachFrom } from '../src/minigames/reach';

const TICK = 1 / 60;
const { across, up } = PANEL;
/** A picture on which each square is a place of its own. */
const under = ({ x, y }: { x: number; y: number }) => ({ column: x + 0.5, row: y + 0.5 });
const tap = (square: number): Asked => ({ ...NOTHING_ASKED, touches: (['down', 'up'] as const).map((kind) => ({ kind, id: 1, x: square % across, y: Math.floor(square / across), isFinger: true })) });
const wait = (run: PipesRun, seconds: number) => { for (let t = 0; t < seconds && !run.result; t += TICK) run.tick(TICK, NOTHING_ASKED); };
/** Turns every piece to the answer, a tap after another. */
function solve(run: PipesRun) {
  const { course } = run;
  course.pieces.forEach((kind, k) => { for (let left = kind ? tapsBetween({ pieces: [kind] }, [run.turns[k]], [course.answer[k]]) : 0; left > 0; left--) { run.tick(TICK, tap(k)); wait(run, 0.1); } });
}

describe('what is joined to what', () => {
  it('is told one after another, each from the one before', () => {
    const joined = (a: number, b: number) => Math.abs(a - b) === 1 && a + b !== 7;
    expect(reachFrom(6, 0, joined)).toEqual({ order: [0, 1, 2, 3], from: [undefined, 0, 1, 2, undefined, undefined] });
  });
});

describe('water in pipes', () => {
  // Down the second column, and out at its foot.
  const straight: Course = { round: 1, seed: 1, pieces: Array.from({ length: across * up }, (_, k) => (k % across === 1 ? 'straight' : undefined)), source: 1, outlets: { fountain: 1, goose: 3 }, found: Array(across * up).fill(0), answer: Array(across * up).fill(0) };

  it('goes from the top to the foot, and stops at one that is turned away', () => {
    expect(flowOf(straight, straight.found)).toMatchObject({ squares: [16, 11, 6, 1], out: 'fountain' });
    const turned = straight.found.map((_, k) => Number(k === 6));
    expect(flowOf(straight, turned)).toEqual({ squares: [16, 11], out: undefined, last: { square: 11, side: 2 } });
    expect(flowOf(straight, straight.found.map(() => 1)).squares).toEqual([]);
  });

  it('goes out where a piece is open, quarter by quarter with the clock', () => {
    expect([0, 1, 2, 3].map((turns) => openTo('bend', turns))).toEqual([[0, 1], [1, 2], [2, 3], [3, 0]]);
    expect([turnsOf('straight'), turnsOf('bend')]).toEqual([2, 4]);
  });
});

describe.each(ROUNDS)('the pipes of round %i', (round) => {
  it('run to the fountain as they are found, and to the goose once they are turned, in as many taps as the round is to have', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const course = layCourse(round, seed);
      expect(layCourse(round, seed)).toEqual(course);
      expect([flowOf(course, course.found).out, flowOf(course, course.answer).out], `${seed}`).toEqual(['fountain', 'goose']);
      const taps = tapsBetween(course, course.found, course.answer);
      expect(taps, `${seed}`).toBeGreaterThanOrEqual(COURSES[round].taps[0]);
      expect(taps, `${seed}`).toBeLessThanOrEqual(COURSES[round].taps[1]);
    }
  });
});

describe('pipes laid over a goose who is there already', () => {
  it('run to her in every round, wherever she is', () => {
    for (const round of ROUNDS) for (const goose of COURSES[round].goose) for (let seed = 1; seed <= 12; seed++) {
      const course = layCourse(round, seed, goose);
      expect([course.outlets.goose, flowOf(course, course.answer).out], `${round} ${seed}`).toEqual([goose, 'goose']);
    }
    for (const { goose } of Object.values(COURSES)) expect(goose).toEqual(COURSES[1].goose);
  });
});

describe('turning them', () => {
  it('ends with the water out at the goose, and clean in as few taps as it takes', () => {
    const run = startPipes(layCourse(2, 3), under);
    expect(run.filled).toBe(run.flow.squares.length);
    solve(run);
    wait(run, 8);
    expect(run.flow.out).toBe('goose');
    expect(run.result).toMatchObject({ grade: 'well', clean: 1, mistakes: 0 });
    const least = tapsBetween(run.course, run.course.found, run.course.answer);
    expect(resultWords(run.result!, run)).toBe(`Turned, in ${run.taps} turns.`);
    expect(run.taps).toBeLessThanOrEqual(least);
    expect(run.happenings.map(({ kind }) => kind).filter((kind) => kind === 'goose' || kind === 'dry')).toEqual(['goose', 'dry']);
  });

  it('has the water stop at once where a piece is turned away, and run on when it is turned back', () => {
    const course = layCourse(2, 3);
    const run = startPipes(course, under);
    const [, , third] = run.flow.squares;
    const whole = run.filled;
    run.tick(TICK, tap(third));
    expect(run.filled).toBeLessThanOrEqual(2);
    wait(run, 1);
    expect(run.happenings.at(-1)!.kind).toBe('runs out');
    expect(saysNow(run)).toBe('It stops where the next pipe is turned away.');
    for (let k = 1; k < turnsOf(course.pieces[third]!); k++) run.tick(TICK, tap(third));
    wait(run, 2);
    expect([run.filled, run.flow.out]).toEqual([whole, 'fountain']);
  });

  it('has the water run anew down another way that is as long, from the piece that was turned', () => {
    // Down the second column to a bend, that has a way to its left and one like it to its right.
    const kinds: Record<number, ['straight' | 'bend', number]> = { 16: ['straight', 0], 11: ['bend', 3], 10: ['bend', 1], 5: ['straight', 0], 0: ['straight', 0], 12: ['bend', 2], 7: ['straight', 0], 2: ['straight', 0] };
    const found = Array.from({ length: across * up }, (_, k) => kinds[k]?.[1] ?? 0);
    const run = startPipes({ round: 1, seed: 1, pieces: found.map((_, k) => kinds[k]?.[0]), source: 1, outlets: { fountain: 0, goose: 4 }, found, answer: found }, under);
    expect([run.flow.squares, run.filled]).toEqual([[16, 11, 10, 5, 0], 5]);
    run.tick(TICK, tap(11));
    expect([run.flow.squares, run.filled]).toEqual([[16, 11, 12, 7, 2], 1]);
    wait(run, 1);
    expect(run.filled).toBe(5);
  });

  it('takes a pipe round with a finger, either way, a quarter back in one go, and lets it be if the finger comes back', () => {
    const course = layCourse(2, 3);
    const run = startPipes(course, under);
    const square = course.pieces.indexOf('bend');
    const [x, y, was] = [square % across, Math.floor(square / across), course.found[square]];
    const touch = (kind: 'down' | 'move' | 'up', turn: number) => run.tick(TICK, { ...NOTHING_ASKED, touches: [{ kind, id: 7, x: x + 0.4 * Math.sin(turn), y: y + 0.4 * Math.cos(turn), isFinger: true }] });
    /** From over it round by so many quarters, with the clock, and off. */
    const drag = (...ends: number[]) => {
      touch('down', 0);
      let from = 0;
      for (const end of ends) { for (let k = 1; k <= 12; k++) touch('move', ((from + ((end - from) * k) / 12) * Math.PI) / 2); from = end; }
      const held = run.shown[square];
      touch('up', (from * Math.PI) / 2);
      return held;
    };
    // It goes with the finger, not a quarter at a time.
    expect(drag(-0.8)).toBeCloseTo(was - 0.8, 0);
    expect([run.turns[square], run.taps]).toEqual([was - 1, 1]);
    wait(run, 0.5);
    expect(run.shown[square]).toBe(was - 1);
    drag(1.1);
    expect(run.turns[square]).toBe(was);
    drag(2);
    expect(run.turns[square]).toBe(was + 2);
    // Not quite half way is enough.
    drag(-0.42);
    expect(run.turns[square]).toBe(was + 1);
    drag(0.42);
    expect(run.turns[square]).toBe(was + 2);
    // Out and back again is no turn, and no tap either.
    drag(0.35, 0);
    expect(run.turns[square]).toBe(was + 2);
    // Open the same way, however far round it has been taken.
    expect([-1, -2, -3, -4].map((turns) => openTo('bend', turns))).toEqual([3, 2, 1, 0].map((turns) => openTo('bend', turns)));
  });

  it('is played with the keys too, and a tap on bare stone does nothing', () => {
    const course = layCourse(2, 3);
    const run = startPipes(course, under);
    const bare = course.pieces.indexOf(undefined);
    run.tick(TICK, tap(bare));
    expect([run.turns, run.happenings.at(-1)!.kind]).toEqual([course.found, 'nothing there']);
    run.tick(TICK, { ...NOTHING_ASKED, press: true });
    const first = run.cursor!;
    run.tick(TICK, { ...NOTHING_ASKED, press: true });
    expect(run.turns[first]).toBe(course.found[first] + 1);
    run.tick(TICK, { ...NOTHING_ASKED, up: -1 });
    expect(run.cursor).toBe(first - across);
  });

  it('shows the way, a piece at a time, to one who does nothing', () => {
    const run = startPipes(layCourse(3, 5), under);
    wait(run, 200);
    expect(run.flow.out).toBe('goose');
    expect(run.result!.mistakes).toBeGreaterThan(0);
    expect(run.result!.clean).toBe(0);
  });
});
