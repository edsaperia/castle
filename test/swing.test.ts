import { describe, expect, it } from 'vitest';
import type { NavGraph } from '../src/guards/navigation';
import { bowSeat } from '../src/minigames/bowSeat';
import { ROUNDS, type Round } from '../src/minigames/frame';
import { carries, hangOn, momentOf, type Course } from '../src/minigames/swing/course';
import { rounded, STEP } from '../src/minigames/way';
import { BODY, GIVES, MEASURES, WAY } from '../src/minigames/swing/measures';
import { startSwing, type SwingRun } from '../src/minigames/swing/swing';
import type { Level } from '../src/player/level';
import { metres } from '../src/scale';

const TICK = 1 / 60;
/** A bare way 36 m long with a corner in it, under a ceiling so high, in metres; `sky` is where there is none. */
const CORNERS = [[0, 0], [5, 0], [10, 0], [10, 4], [10, 8]] as const;
const graph = { x: CORNERS.map(([x]) => x), y: CORNERS.map(([, y]) => y), height: CORNERS.map(() => 0), kind: CORNERS.map(() => 'cell') } as unknown as NavGraph;
const PATH = [0, 1, 2, 3, 4];
const levelUnder = (ceiling: number, sky = (_: number) => false): Level => ({ nearest: () => undefined, surfaceBelow: () => 0, cast: (x: number, y: number, _z: number, _dx: number, dy: number) => (dy > 0 && !sky(x) ? { distance: metres(ceiling) - y } : undefined) }) as unknown as Level;
function courseOf(round: Round, seed = 1, level = levelUnder(3.6), path = PATH): Course | undefined {
  const search = hangOn(level, graph, path, round, seed);
  for (;;) { const { done, value } = search.next(); if (done) return value; }
}
/** Lets go when what is shown is green, and takes the next as it comes near, or after so long. */
function plays(run: SwingRun, waits = 0.1, until = (_: SwingRun) => false) {
  let good = 0;
  while (!run.result && run.time < 200 && !until(run)) {
    good = run.ahead?.isGood ? good + TICK : 0;
    // There is a thing to hold at any moment up to the bell rope, or there would be nothing to press.
    expect(run.grips === undefined).toBe(run.doing === 'slides' || run.doing === 'bows');
    run.tick(TICK, run.doing === 'hangs' ? good <= waits : run.doing === 'flies' ? run.isNear : true);
  }
  return run;
}

describe('the way of the swing', () => {
  it.each(ROUNDS.flatMap((round) => [1, 2, 3].map((seed) => [round, seed] as const)))('has things each of which can be reached from the last, with the bell rope at the end: round %i, seed %i', (round, seed) => {
    const { things, length } = courseOf(round, seed)!;
    expect(things.length).toBeGreaterThanOrEqual(MEASURES[round].things[0]);
    expect(things.at(-1)!.kind).toBe('bell rope');
    expect(things.at(-1)!.s).toBeLessThanOrEqual(length - WAY.last + 1e-6);
    things.forEach((thing, i) => {
      expect(thing.top).toBeLessThan(3.6);
      expect(thing.top - thing.long - BODY.hangs - BODY.feet).toBeGreaterThanOrEqual(WAY.clear - 1e-6);
      if (i) expect(momentOf(things[i - 1], thing, MEASURES[round].reach, () => 3.6)).toBeGreaterThanOrEqual(MEASURES[round].moment);
    });
  });

  it('is none where it is too short, too low, or under the sky, and hangs nothing from the sky on the way', () => {
    expect(courseOf(1, 1, levelUnder(3.6), [0, 1])).toBeUndefined();
    expect(courseOf(1, 1, levelUnder(2.6))).toBeUndefined();
    expect(courseOf(1, 1, levelUnder(3.6, () => true))).toBeUndefined();
    const { things } = courseOf(1, 1, levelUnder(3.6, (x) => x > 4 && x < 5))!;
    for (const { s } of things) expect(s < 8.1 || s > 9.9, `${s}`).toBe(true);
  });

  it('goes round a corner, a step at a time', () => {
    const places = rounded(CORNERS.map(([x, y]) => ({ x, z: -y })));
    places.slice(1).forEach(({ x, z }, i) => expect(Math.hypot(x - places[i].x, z - places[i].z)).toBeLessThanOrEqual(metres(STEP) + 1e-6));
    expect(places.every(({ x, z }) => Math.hypot(x - 10, z) > 0.2)).toBe(true);
  });
});

describe('the swing', () => {
  it.each(ROUNDS)('is done in one line by letting go when the way ahead is green, in round %i', (round) => {
    const run = plays(startSwing(courseOf(round)!));
    expect(run.result, `${round}`).toMatchObject({ grade: 'well', mistakes: 0 });
    expect(run.joined).toBe(run.course.things.length - 1);
    expect(run.y).toBeCloseTo(BODY.feet, 5);
    expect(run.s).toBeCloseTo(run.course.things.at(-1)!.s, 5);
  });

  it('has its button on the next thing as he flies to it, which stays the same one while he hangs there', () => {
    const run = startSwing(courseOf(1)!);
    expect(run.grips).toBe(0);
    plays(run, 0.1, ({ doing, on }) => doing === 'hangs' && on === 1);
    expect(run.grips).toBe(1);
    plays(run, 0.1, ({ doing }) => doing === 'flies');
    expect(run.grips).toBe(2);
    plays(run, 0.1, ({ doing }) => doing === 'hangs');
    expect([run.on, run.grips]).toEqual([2, 2]);
  });

  it('is green just where letting go carries him to the next', () => {
    const run = plays(startSwing(courseOf(1)!), 9, ({ doing, on, ahead }) => doing === 'hangs' && on === 1 && ahead?.isGood === true);
    const { course: { things }, on } = run;
    const angle = run.angles[on];
    expect(carries(things[on], things[on + 1], angle, MEASURES[1].reach, () => 3.6)).toBe(true);
    // At the very bottom of the swing it does not.
    expect(carries(things[on], things[on + 1], 0, MEASURES[1].reach, () => 3.6)).toBe(false);
  });

  it('never lets him fall: missed, his wings bring him to a thing, and the row is broken', () => {
    const run = plays(startSwing(courseOf(1)!), 0.1, ({ doing, on }) => doing === 'hangs' && on === 2);
    expect(run.combo).toBeGreaterThan(0);
    // Lets go, and takes nothing.
    let lowest = 9;
    for (let i = 0; i < 600 && run.misses === 0; i++) { run.tick(TICK, false); lowest = Math.min(lowest, run.y); }
    for (let i = 0; i < 600 && run.doing !== 'hangs'; i++) { run.tick(TICK, false); lowest = Math.min(lowest, run.y); }
    expect(run).toMatchObject({ misses: 1, combo: 0, doing: 'hangs' });
    expect(lowest).toBeGreaterThan(BODY.feet);
    // With nothing held he stays there, and once held and let go of he goes on.
    for (let i = 0; i < 120; i++) run.tick(TICK, false);
    expect(run.doing).toBe('hangs');
    expect(plays(run).result).toBeDefined();
  });

  it('is worth more for a later catch, which leaves time for a turn', () => {
    const course = courseOf(3)!;
    const late = startSwing(course);
    let good = 0;
    while (!late.result && late.time < 200) {
      good = late.ahead?.isGood ? good + TICK : 0;
      late.tick(TICK, late.doing === 'hangs' ? good <= 0.1 : late.doing === 'flies' ? late.isNear && late.spin > 2 * Math.PI * 0.95 : true);
    }
    const early = startSwing(course);
    good = 0;
    while (!early.result && early.time < 200) {
      good = early.ahead?.isGood ? good + TICK : 0;
      early.tick(TICK, early.doing !== 'hangs' || good <= 0.1);
    }
    expect(early.turns).toBe(0);
    expect(late.turns).toBeGreaterThan(0);
    expect(late.style).toBeGreaterThan(early.style);
  });

  it('warns, for most of a quarter of a second, before the next is out of reach', () => {
    const run = plays(startSwing(courseOf(1)!), 0.1, ({ doing }) => doing === 'flies');
    let [near, late, wasLate] = [0, 0, false];
    while (run.doing === 'flies') {
      if (run.isNear) near++;
      if (run.isLate) late++;
      if (run.isNear) wasLate = run.isLate;
      run.tick(TICK, false);
    }
    expect(wasLate).toBe(true);
    expect(late).toBeGreaterThanOrEqual(9);
    expect(late).toBeLessThanOrEqual(16);
    expect(near).toBeGreaterThan(late * 1.5);
  });

  it('is over for one who does nothing at all, or only holds on', () => {
    for (const isHeld of [false, true]) {
      const run = startSwing(courseOf(1)!);
      while (!run.result && run.time < 200) run.tick(TICK, isHeld);
      expect(run.result!.grade).toBe('badly');
      expect(run.time).toBeLessThan(GIVES.asleep + GIVES.after + run.course.things.length * 9);
    }
  });
});

describe('where a bow is seen from', () => {
  it('is on the side that is open, a cut away where there is stone between', () => {
    // Stone close by all round but towards +x.
    const cast = (_x: number, _y: number, _z: number, dx: number) => ({ distance: dx > 0.95 ? 9 : 0.4 });
    const level = { cast } as unknown as Level;
    const { x, z, isCut } = bowSeat(level, { x: 0, y: 0, z: 0 }, { x: -1.3, y: 0.5, z: 0 });
    expect(x).toBeGreaterThan(1);
    expect(Math.abs(z)).toBeLessThan(0.5);
    expect(isCut).toBe(false);
    expect(bowSeat(level, { x: 0, y: 0, z: 0 }, { x: 1.2, y: 0.5, z: -1.2 }).isCut).toBe(true);
  });
});
