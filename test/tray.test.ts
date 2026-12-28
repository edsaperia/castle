import { describe, expect, it } from 'vitest';
import { NOTHING_ASKED, ROUNDS, type Asked } from '../src/minigames/frame';
import { at, STEP, type Course, type CoursePoint } from '../src/minigames/tray/course';
import { fallen, laden } from '../src/heist/ride';
import { byGreatness } from '../src/heist/loot';
import { riding, type LaidTray } from '../src/minigames/tray/onPage';
import type { ThingKind } from '../src/play/carry';
import { LOOT } from '../src/minigames/tray/measures';
import { startTray, type TrayRun } from '../src/minigames/tray/run';
import { createRng } from '../src/rng';
import { sledger } from './helpers/sledgers';

/** A course drawn by hand: level, down, and round bends, 60 units of it, with a metre to either side. */
function drawn(): Course {
  const points: CoursePoint[] = [];
  let [x, y, z, way] = [0, 10, 0, 0];
  for (let i = 0; i < 60 / STEP; i++) {
    const s = i * STEP;
    const bend = s % 20 > 12 && s % 20 < 14 ? 0.8 * (s % 40 > 20 ? 1 : -1) : 0;
    const drop = s % 20 > 15 && s % 20 < 18 ? 0.6 : 0;
    points.push({ x, y, z, dx: Math.cos(way), dz: Math.sin(way), bend, drop, left: 0.45, right: 0.45 });
    [x, y, z, way] = [x + Math.cos(way) * STEP, y - drop * STEP, z + Math.sin(way) * STEP, way + bend * STEP];
  }
  return { points, length: (points.length - 1) * STEP, drops: 10 - y };
}
const course = drawn();
const ride = (run: TrayRun, asks: () => Partial<Asked>, most = 120): TrayRun => {
  for (let k = 0; k < 60 * most && !run.result; k++) run.tick(1 / 60, { ...NOTHING_ASKED, ...asks() });
  return run;
};

describe('a course', () => {
  it('has the right of its line to the right of the way it goes', () => {
    const middle = at(course, 5);
    const right = at(course, 5, 0.4);
    // Along +x, with y up, right is +z.
    expect([right.x - middle.x, right.z - middle.z].map((one) => one.toFixed(3))).toEqual(['0.000', '0.400']);
  });
});

describe('the tray', () => {
  it('waits to be wound up, and goes the faster for it', () => {
    const paces = [0.05, 0.5, 0.85, 1.3].map((held) => {
      const run = startTray(course, 1, 1);
      for (let t = 0; t < 1; t += 1 / 60) run.tick(1 / 60, NOTHING_ASKED);
      expect(run.isOff).toBe(false);
      for (let t = 0; t < held; t += 1 / 60) run.tick(1 / 60, { ...NOTHING_ASKED, isHeld: true });
      run.tick(1 / 60, NOTHING_ASKED);
      return run.pace;
    });
    expect([...paces].sort((a, b) => a - b)).toEqual(paces);
    expect(new Set(paces).size).toBe(4);
  });

  it('is seen in a wider picture the faster it goes, and the page is told to draw it so', () => {
    const run = startTray(course, 1, 1);
    const film = { every: 1, shots: course.points.filter((_, i) => i % Math.round(1 / STEP) === 0).map(({ x, y, z, dx, dz }) => ({ x: x - dx, y: y + 1, z: z - dz })) };
    const playing = riding(course, film, run);
    const seen = [playing.camera(1 / 60)];
    const asks = sledger(run);
    for (let k = 0; k < 6000 && !run.result; k++) { playing.tick(1 / 60, { ...NOTHING_ASKED, ...asks() }); seen.push(playing.camera(1 / 60)); }
    expect(seen[0].zoom).toBe(1);
    expect(Math.min(...seen.map(({ zoom }) => zoom!))).toBeLessThan(0.8);
    expect(seen.every(({ isWide }) => isWide)).toBe(true);
  });

  it('is thrown out of a bend by it, turns sharper with her paws dug in, and shoots out as they are let go', () => {
    const at12 = (asks: (run: TrayRun) => Partial<Asked>) => {
      const run = startTray({ ...course, points: course.points.map((point) => ({ ...point, left: 9, right: 9 })) }, 1, 1);
      run.tick(1 / 60, { ...NOTHING_ASKED, isHeld: true });
      for (let k = 0; k < 6000 && run.s < 14.5; k++) run.tick(1 / 60, { ...NOTHING_ASKED, ...(run.s > 11.8 ? asks(run) : {}) });
      return run;
    };
    // It bends to the left, and throws her to the right.
    expect(at12(() => ({})).u).toBeGreaterThan(0.1);
    const [leant, dug] = [at12(() => ({ right: -1 })), at12((run) => ({ right: -1, isHeld: run.s < 14 }))];
    expect(dug.u).toBeLessThan(leant.u);
    expect(dug.happenings.some(({ kind }) => kind === 'shoots')).toBe(true);
    expect(dug.pace).toBeGreaterThan(leant.pace);
  });

  it('always ends, whatever is asked, even nothing', () => {
    for (const round of ROUNDS) {
      const run = ride(startTray(course, round, 3), () => ({ isHeld: false, press: true }));
      expect(run.result, `round ${round}`).toBeDefined();
      expect(run.loot).toBeGreaterThanOrEqual(0);
      const rng = createRng(round);
      const wild = ride(startTray(course, round, 3), () => ({ right: rng() > 0.5 ? 1 : -1, isHeld: rng() > 0.4 }));
      expect(wild.endedAt, `round ${round}, ridden wildly`).toBeDefined();
      expect(ride(startTray(course, round, 3), () => ({ right: 1, isHeld: true })).endedAt, `round ${round}, held all the way`).toBeDefined();
    }
  });

  it('loses a piece for each hard knock, the least of a heist’s things first, and never the crown', () => {
    const game = { name: 'tray' as const, round: 5 as const, seed: 1, room: 'a', laid: { course, round: 5, seed: 1 } };
    const own = laden(game, ['Crown', 'Silver ewer', 'Goblet']);
    const { loot } = own.laid as LaidTray;
    expect(loot!.at(-1)).toBe('Crown');
    expect(byGreatness(loot![0] as ThingKind, loot![1] as ThingKind)).toBeGreaterThanOrEqual(0);
    expect(fallen(own, 2)).toEqual(loot!.slice(0, 2));
    // Straight into every wall and stack there is.
    const run = startTray(course, 5, 1, 3, true);
    ride(run, () => ({ right: run.things.find(({ kind, s }) => kind === 'barrels' && s > run.s)?.u ?? 0 > run.u ? 1 : -1, press: !run.isOff }));
    expect(run.hits).toBeGreaterThan(2);
    expect([run.loot, run.result!.mistakes]).toEqual([1, 2]);
    expect(laden(game, [])).toBe(game);
  });

  it('has no wall that is safe all the way, once there are barrels', () => {
    for (const right of [-1, 1]) {
      const hits = [1, 2, 3, 4].map((seed) => { const run = startTray(course, 5, seed); ride(run, () => ({ right, press: !run.isOff })); return run.hits; });
      expect(Math.min(...hits), right < 0 ? 'the left' : 'the right').toBeGreaterThan(0);
    }
  });

  it('can be ridden with all the loot aboard in every round, past every stack of barrels', () => {
    for (const round of ROUNDS) for (const seed of [1, 2, 3, 4]) {
      const run = startTray(course, round, seed);
      ride(run, sledger(run));
      expect(run.happenings.some(({ kind }) => kind === 'barrels'), `round ${round}, seed ${seed}`).toBe(false);
      expect(run.loot, `round ${round}, seed ${seed}`).toBe(LOOT);
      expect(run.result!.grade).not.toBe('badly');
    }
  });
});
