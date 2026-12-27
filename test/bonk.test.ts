import { describe, expect, it } from 'vitest';
import { parOf, startBonk } from '../src/minigames/bonk/bonk';
import { along, guardAt, lasts, leadOff, lengthOf } from '../src/minigames/bonk/lead';
import { BONK, LEADING } from '../src/minigames/bonk/measures';
import { ROUNDS } from '../src/minigames/frame';
import type { Level } from '../src/player/level';
import { playBonk } from './helpers/bonkers';

/** Bare ground without an end. */
const OPEN: Level = { surfaceBelow: (_x, _z, top, bottom) => (top >= 0 && bottom <= 0 ? 0 : undefined), nearest: () => undefined, cast: () => undefined };
/** A way of 30 m with a bend in it. */
const WAY = [{ x: 0, y: 0, z: 0 }, { x: 8, y: 0, z: 0 }, { x: 8, y: 0, z: 7 }];
const SEEDS = [1, 2, 3, 4, 5, 6];

describe('a guard who leads somebody off', () => {
  const lead = leadOff(WAY, 1, 3);
  it('goes along the way without a jump, never back, and says so long before he looks', () => {
    let [before, stoppedAt] = [guardAt(lead, 0), 0];
    for (let t = 0; t < lasts(lead); t += 1 / 60) {
      const now = guardAt(lead, t);
      expect(now.gone).toBeGreaterThanOrEqual(before.gone - 1e-9);
      expect(now.gone - before.gone).toBeLessThan(LEADING[1].pace / 50);
      expect(Math.abs(now.turned - before.turned)).toBeLessThan(0.05);
      if (now.isStopped && !before.isStopped) stoppedAt = t;
      if (now.turned > 0 && before.turned === 0) expect(t - stoppedAt).toBeGreaterThan(BONK.stops - 0.05);
      before = now;
    }
    expect(guardAt(lead, lasts(lead) + 0.1).isDone).toBe(true);
    expect(before.gone).toBeCloseTo(lengthOf(WAY), 1);
  });
  it('follows the bends', () => expect(along(WAY, 10)).toMatchObject({ x: 8, z: 2 }));
});

describe.each(ROUNDS)('the bonk, round %i', (round) => {
  const runs = (kind: Parameters<typeof playBonk>[1]) => SEEDS.map((seed) => playBonk(startBonk(leadOff(WAY, round, seed), OPEN), kind));
  it('is done, unheard and in good time, by whoever closes in just after he has looked', () => {
    for (const run of runs('patient')) {
      expect(run.happenings.map(({ kind }) => kind).filter((kind) => ['unsure', 'swung wide', 'gone'].includes(kind))).toEqual([]);
      expect(run.isFreed).toBe(true);
      expect(run.time).toBeLessThan(parOf(run.lead) + BONK.falls + 4);
    }
  });
  it('is mostly lost by whoever runs at him, and always by whoever stands and watches', () => {
    expect(runs('runner').filter(({ isFreed }) => isFreed).length).toBeLessThanOrEqual(2);
    expect(runs('idle').every(({ isFreed }) => isFreed === false)).toBe(true);
  });
});

describe('bonking', () => {
  const NOTHING = { right: 0, up: 0, press: false, isHeld: false };
  it('opens with a look at the two of them, who walk on, and which pushing the stick ends', () => {
    const [waits, goes] = [0, 1].map((up) => {
      const run = startBonk(leadOff(WAY, 1, 3), OPEN);
      const { x, z } = run.player;
      while (run.isLooking) {
        run.tick(1 / 60, { ...NOTHING, up });
        expect(run.player).toMatchObject({ x, z });
      }
      return run;
    });
    expect(waits.time).toBeCloseTo(BONK.looksFor, 1);
    expect(goes.time).toBeCloseTo(BONK.looksLeast, 1);
    expect(waits.guard.x).toBeGreaterThan(goes.guard.x + 0.2);
  });
  it('from too far off is a miss, which he hears, and does nothing else', () => {
    const run = startBonk(leadOff(WAY, 1, 3), OPEN);
    while (run.isLooking) run.tick(1 / 60, NOTHING);
    run.tick(1 / 60, { ...NOTHING, press: true });
    expect(run.happenings.map(({ kind }) => kind)).toEqual(['swung wide', 'stops']);
    expect(run.guard.down).toBe(0);
  });
  it('puts the friend down on their own feet, and the guard to sleep', () => {
    const run = playBonk(startBonk(leadOff(WAY, 1, 3), OPEN), 'patient');
    expect(run.guard).toMatchObject({ state: 'stunned', down: 1, act: { clip: 'asleep' } });
    expect(run.friend).toMatchObject({ isHeld: false, y: 0 });
    expect(run.result!.clean).toBe(1);
  });
});
