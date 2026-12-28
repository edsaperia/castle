import { describe, expect, it } from 'vitest';
import type { NavGraph } from '../src/guards/navigation';
import { layAcross, type Course } from '../src/minigames/echo/course';
import { startEcho, type EchoRun } from '../src/minigames/echo/echo';
import { FLYING, MEASURES, THINGS } from '../src/minigames/echo/measures';
import { saysNow } from '../src/minigames/echo/words';
import { ROUNDS, type Round } from '../src/minigames/frame';
import { lowestAt } from '../src/minigames/way';
import type { Level } from '../src/player/level';
import { metres } from '../src/scale';

const TICK = 1 / 60;
/** A bare way 36 m long with a corner in it, under a ceiling 3.6 m high, but for an arch 2.7 m high 16 m along. */
const CORNERS = [[0, 0], [5, 0], [10, 0], [10, 4], [10, 8]] as const;
const graph = { x: CORNERS.map(([x]) => x), y: CORNERS.map(([, y]) => y), height: CORNERS.map(() => 0), kind: CORNERS.map(() => 'cell') } as unknown as NavGraph;
const level = { nearest: () => undefined, surfaceBelow: () => 0, cast: (x: number, y: number, _z: number, _dx: number, dy: number) => (dy > 0 ? { distance: metres(x > 7.7 && x < 8.3 ? 2.7 : 3.6) - y } : undefined) } as unknown as Level;
function courseOf(round: Round, seed = 1, path = [0, 1, 2, 3, 4]): Course | undefined {
  const search = layAcross(level, graph, path, round, seed);
  for (;;) { const { done, value } = search.next(); if (done) return value; }
}
/** Keeps low or high for the next thing from so many metres before it; `errs` says of which it is wrong. */
function plays(run: EchoRun, from = 2, errs = (_: number) => false, until = (_: EchoRun) => false) {
  let isLow = false;
  while (!run.result && run.time < 120 && !until(run)) {
    const thing = run.course.things[run.next];
    if (thing && thing.s - run.s < from) isLow = thing.hangs !== errs(run.next);
    run.tick(TICK, isLow);
  }
  return run;
}

describe('the way of the echo', () => {
  it('has things that hang and things that stand, with time between, and none under a low arch', () => {
    for (const round of ROUNDS) for (const seed of [1, 2, 3]) {
      const course = courseOf(round, seed)!;
      const { things } = course;
      expect(things.length).toBeGreaterThanOrEqual(MEASURES[round].things[0]);
      expect(new Set(things.map(({ hangs }) => hangs)).size).toBe(2);
      things.forEach(({ s, verse }, i) => {
        expect(lowestAt(course, s)).toBeGreaterThanOrEqual(THINGS.lowest);
        if (i) expect(s - things[i - 1].s).toBeGreaterThanOrEqual((verse === things[i - 1].verse ? THINGS.apart[0] : THINGS.between) - 1e-6);
      });
      // Never one alone to a cry.
      expect(things.filter(({ verse }) => verse === things.at(-1)!.verse).length).toBeGreaterThan(1);
    }
    expect(courseOf(1, 1, [0, 1, 1])).toBeUndefined();
  });

  it('has enough of both kinds to be remembered, or is not laid where most of its ceiling is too high for any to hang', () => {
    const high = (upTo: number) => ({ ...level, cast: (x: number, y: number, z: number) => ({ distance: metres(Math.abs(x) + Math.abs(z) < upTo ? 12 : 3.6) - y }) }) as unknown as Level;
    const laid = [0, 6, 9, 12, 14].flatMap((upTo) => [1, 2, 3, 4].map((seed) => {
      const search = layAcross(high(upTo), graph, [0, 1, 2, 3, 4], 3, seed);
      for (;;) { const { done, value } = search.next(); if (done) return value; }
    }));
    for (const course of laid) if (course) {
      const hung = course.things.filter(({ hangs }) => hangs).length / course.things.length;
      expect(Math.min(hung, 1 - hung)).toBeGreaterThan(0.2);
    }
    expect(laid.slice(0, 4).every(Boolean)).toBe(true);
    expect(laid.some((course) => !course)).toBe(true);
  });
});

describe('the echo', () => {
  it('shows by each cry all of its own things, one after another, and then it is dark', () => {
    const run = plays(startEcho(courseOf(2)!), 2, undefined, ({ doing }) => doing === 'flies');
    const { verse } = MEASURES[2];
    expect(run.course.things.length).toBeGreaterThan(verse);
    const times = run.rang.slice(0, verse) as number[];
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(times.every((at) => at !== undefined)).toBe(true);
    expect(run.rang.slice(verse).every((at) => at === undefined)).toBe(true);
    // The last has rung out, and he is not yet at the first.
    expect(run.time - times.at(-1)!).toBeGreaterThan(MEASURES[2].rings);
    expect(run.next).toBe(0);
    expect(run.wave).toBeUndefined();
  });

  it('is flown without a sound by one who remembers, in every round, and never stops', () => {
    for (const round of ROUNDS) {
      const run = startEcho(courseOf(round)!);
      let slowest = Infinity;
      while (!run.result) {
        const { s, doing } = run;
        const { hangs, s: at } = run.course.things[run.next] ?? {};
        run.tick(TICK, hangs === true && at! - run.s < 2);
        if (doing === 'flies' && run.doing === 'flies') slowest = Math.min(slowest, (run.s - s) / TICK);
        expect(run.y).toBeLessThan(lowestAt(run.course, run.s));
      }
      expect(run.result, `${round}`).toMatchObject({ grade: 'well', mistakes: 0 });
      expect(run.cries).toBe(run.course.things.at(-1)!.verse + 1);
      expect(slowest).toBeGreaterThan(FLYING.listens * 0.9);
    }
  });

  it('brushes just what is misremembered, and the row is broken', () => {
    const run = plays(startEcho(courseOf(3)!), 2, (i) => i === 2);
    expect(run.passed.map((one) => one!.isBrushed)).toEqual(run.course.things.map((_, i) => i === 2));
    expect(run.combo).toBe(run.course.things.length - 3);
    // By more than its share of the time, which is the same whatever is brushed.
    expect(run.result!.quality).toBeLessThan(plays(startEcho(courseOf(3)!)).result!.quality - 0.09);
  });

  it('says in the dark that the next thing comes, a second before it does', () => {
    const run = plays(startEcho(courseOf(2)!), 0.9);
    const { happenings, passed } = run;
    const near = happenings.filter(({ kind }) => kind === 'nears');
    expect(near.map(({ thing }) => thing)).toEqual(run.course.things.map((_, i) => i));
    // As he gathers speed again after a cry he is a little longer about it.
    for (const { thing, at } of near) {
      expect(passed[thing!]!.at - at).toBeGreaterThan(0.85);
      expect(passed[thing!]!.at - at).toBeLessThan(1.6);
    }
  });

  it('is worth more for one who changes late', () => {
    const [early, late] = [plays(startEcho(courseOf(1)!), 2.6), plays(startEcho(courseOf(1)!), 1.45)];
    expect([early.brushes, late.brushes]).toEqual([0, 0]);
    expect(late.closes).toBeGreaterThan(early.closes);
    expect(late.style).toBeGreaterThan(early.style);
  });

  it('can be cried again, for what is left, and only in the dark', () => {
    const run = plays(startEcho(courseOf(3)!), 2, undefined, ({ doing, next }) => doing === 'flies' && next === 2);
    for (let i = 0; i < 6; i++) run.tick(TICK, run.isLow);
    const before = run.rang[1];
    expect([run.canCry, run.combo]).toEqual([true, 2]);
    run.cry();
    expect([run.doing, run.combo, run.canCry]).toEqual(['listens', 0, false]);
    expect(saysNow(run)).toContain('begins again');
    plays(run, 2, undefined, ({ doing }) => doing === 'flies');
    expect(run.rang[1]).toBe(before);
    expect(run.rang[MEASURES[3].verse - 1]).toBeGreaterThan(before! + 0.5);
    // The next cry of the way breaks no row, and says nothing of one.
    plays(run, 2, undefined, ({ doing, cries }) => doing === 'listens' && cries === 3);
    expect(run.combo).toBeGreaterThan(0);
    expect(saysNow(run) ?? '').not.toContain('begins again');
  });

  it('is over for one who does nothing, or only holds, and is not well done', () => {
    // The short way too, where there are few to brush.
    for (const isHeld of [false, true]) for (const [round, path] of [[1, [0, 1, 2]], [1, [0, 1, 2, 3, 4]], [5, [0, 1, 2, 3, 4]]] as const) {
      const run = startEcho(courseOf(round, 1, [...path])!);
      while (!run.result && run.time < 120) run.tick(TICK, isHeld);
      expect(run.brushes).toBeGreaterThan(0);
      expect(run.result!.grade, `${round} ${path.length} ${isHeld}`).not.toBe('well');
      expect(run.time).toBeLessThan(40);
    }
  });
});
