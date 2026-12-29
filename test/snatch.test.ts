// The snatch (docs/minigames/snatch.md): Bat goes round by himself, and a press as the light is green sends him down, first for the
// keys and then to the lock. Its rules by hand, and players that are scripts.
import { describe, expect, it } from 'vitest';
import { NOTHING_DONE } from '../src/deeds/deed';
import { NOTHING_ASKED, ROUNDS } from '../src/minigames/frame';
import { pressed } from '../src/minigames/pressed';
import { onRing, type Snatch } from '../src/minigames/snatch/lay';
import { HELP, MEASURES, SWOOP } from '../src/minigames/snatch/measures';
import { parOf, startSnatch, SWOOPS, type SnatchRun } from '../src/minigames/snatch/snatch';
import { resultWords, saysNow, taskOf } from '../src/minigames/snatch/words';
import { snatcher, SNATCHERS } from './helpers/snatchers';

const TICK = 1 / 60;
/** Pressed at any moment, though its button should be gone: what comes of it is asked here. */
const PRESS = { ...NOTHING_ASKED, deeds: new Map([[SWOOPS, { ...NOTHING_DONE, isPressed: true }]]) };
/** A ring of radius 0.5 round the middle, with the keys 1.25 off along x and the door 1.25 off along z: acos(0.5 / 1.25) = 1.1593 to either side. */
const ring = (round: Snatch['round'] = 1, way: 1 | -1 = 1): Snatch => {
  const aside = Math.acos(0.4);
  const aim = (towards: number) => ({ at: { x: Math.cos(towards) * 1.25, y: 1, z: Math.sin(towards) * 1.25 }, thing: { x: Math.cos(towards) * 1.5, y: 0.8, z: Math.sin(towards) * 1.5 }, leaves: towards - way * aside, joins: towards + way * aside });
  return { round, seed: 1, cell: 0, middle: { x: 0, y: 1.2, z: 0 }, radius: 0.5, way, keys: aim(0), lock: aim(Math.PI / 2), ends: { x: 0, y: 0, z: 0.9, yaw: Math.PI }, seat: { x: -1.5, y: 1, z: -1.5, yaw: 0, pitch: 0 } };
};
const until = (run: SnatchRun, is: () => boolean, limit = 60) => { while (!is() && run.time < limit) run.tick(TICK, NOTHING_ASKED); return run.time < limit; };

describe('the snatch', () => {
  it('goes round by itself, facing the way it goes, whichever way that is', () => {
    for (const way of [1, -1] as const) {
      const run = startSnatch(ring(1, way));
      until(run, () => run.part === 'round');
      for (let i = 0; i < 30; i++) run.tick(TICK, NOTHING_ASKED);
      const before = run.at;
      run.tick(TICK, NOTHING_ASKED);
      expect(Math.hypot(run.at.x, run.at.z)).toBeCloseTo(0.5, 6);
      const [dx, dz] = [run.at.x - before.x, run.at.z - before.z];
      const far = Math.hypot(dx, dz);
      expect(far / TICK).toBeCloseTo(MEASURES[1].speed, 1);
      expect((-Math.sin(run.yaw) * dx - Math.cos(run.yaw) * dz) / far).toBeGreaterThan(0.97);
    }
  });

  it('has its light where the way on is straight at the keys', () => {
    const own = ring();
    const { x, z } = onRing(own, own.keys.leaves);
    // Going round at that place, along (-sin, cos) of its angle, is towards the keys.
    const [dx, dz] = [own.keys.at.x - x, own.keys.at.z - z];
    const far = Math.hypot(dx, dz);
    expect(-Math.sin(own.keys.leaves) * dx / far + Math.cos(own.keys.leaves) * dz / far).toBeCloseTo(1, 6);
  });

  it('takes the keys and opens the door with two presses in time', () => {
    const run = startSnatch(ring());
    expect(until(run, () => run.isGreen)).toBe(true);
    run.tick(TICK, PRESS);
    expect(run.part).toBe('down');
    expect(until(run, () => run.hasKeys)).toBe(true);
    expect(run.door).toBe(0);
    expect(until(run, () => run.isGreen)).toBe(true);
    run.tick(TICK, PRESS);
    expect(until(run, () => run.result !== undefined)).toBe(true);
    expect(run.door).toBe(1);
    expect(run.happenings.map(({ kind }) => kind)).toEqual(['swoops', 'takes the keys', 'swoops', 'turns the key', 'opens', 'lands']);
    expect(run.result).toMatchObject({ mistakes: 0, noises: 0 });
    expect(run.at.x).toBeCloseTo(0, 6);
    expect(run.at.z).toBeCloseTo(0.9, 6);
  });

  it('has its button on the keys before the light and just after it, its ring closing till then, and then on the lock', () => {
    const run = startSnatch(ring());
    const things: unknown[] = [];
    while (!run.result && run.time < 60) {
      const [one] = run.deeds;
      if (one && one.at !== things.at(-1)) things.push(one.at);
      // While it is green there is always something to press; and the ring is closed as he is at the light.
      if (run.isGreen) expect((one.gesture as { in: number }).in).toBeLessThanOrEqual(MEASURES[1].near + 1e-9);
      if (run.part !== 'round') expect(run.deeds).toEqual([]);
      run.tick(TICK, run.isGreen ? { ...NOTHING_ASKED, deeds: pressed(run.deeds, SWOOPS) } : NOTHING_ASKED);
    }
    expect(things).toEqual([run.snatch.keys.thing, run.snatch.lock.thing]);
    // Pressed too soon, it is gone till he has been past.
    const hasty = startSnatch(ring());
    until(hasty, () => hasty.deeds.length > 0);
    hasty.tick(TICK, PRESS);
    expect([hasty.misses, hasty.deeds]).toEqual([1, []]);
    expect(until(hasty, () => hasty.deeds.length > 0)).toBe(true);
  });

  it('only goes round again for a press too soon or too late, and says which', () => {
    const run = startSnatch(ring());
    until(run, () => run.part === 'round' && run.near > 0.3 && !run.isGreen);
    run.tick(TICK, PRESS);
    expect(run.happenings.at(-1)!.kind).toBe('too soon');
    expect(saysNow(run)).toBe('Too soon. Round again.');
    // Pressed again before it has been past, it is not heeded.
    run.tick(TICK, PRESS);
    expect(run.misses).toBe(1);
    until(run, () => run.isGreen);
    until(run, () => !run.isGreen);
    for (let i = 0; i < 12; i++) run.tick(TICK, NOTHING_ASKED);
    run.tick(TICK, PRESS);
    expect(run.happenings.at(-1)!.kind).toBe('too late');
    expect(run.hasKeys).toBe(false);
    expect(run.part).toBe('round');
  });

  it('is never stuck: the light stays longer after two misses, and after four he goes by himself', () => {
    const lit = (misses: number) => {
      const run = startSnatch(ring(3));
      while (run.misses < misses) { until(run, () => run.part === 'round' && !run.isGreen && run.near > 0.1 && run.near < 0.5); run.tick(TICK, PRESS); until(run, () => run.isGreen); until(run, () => !run.isGreen); }
      until(run, () => run.isGreen);
      const from = run.time;
      until(run, () => !run.isGreen || run.part !== 'round');
      return { took: run.time - from, run };
    };
    expect(lit(HELP.after).took / lit(0).took).toBeCloseTo(HELP.longer, 0);
    const { run } = lit(HELP.alone);
    expect(run.happenings.some(({ kind }) => kind === 'goes alone')).toBe(true);
  });

  it('rolls right over on his way back up, and is level again', () => {
    const run = startSnatch(ring());
    until(run, () => run.isGreen);
    run.tick(TICK, PRESS);
    until(run, () => run.part === 'back');
    let most = 0;
    while (run.part === 'back') { run.tick(TICK, NOTHING_ASKED); most = Math.max(most, Math.abs(run.left)); }
    expect(most).toBeGreaterThan(1.8 * Math.PI);
    expect(Math.abs(run.left)).toBeLessThan(0.7);
  });

  it('moves without a jump', () => {
    const run = startSnatch(ring(5));
    const plays = snatcher(SNATCHERS.practised, 3);
    let before = run.at;
    while (!run.result && run.time < 60) {
      run.tick(TICK, plays(run));
      expect(Math.hypot(run.at.x - before.x, run.at.y - before.y, run.at.z - before.z), `${run.part} at ${run.time.toFixed(2)}`).toBeLessThan(0.16);
      before = run.at;
    }
    expect(run.result).toBeDefined();
  });

  it('is done by every kind of player, the better ones sooner, and about on its par by a practised one', () => {
    const mean = (kind: keyof typeof SNATCHERS, round: Snatch['round']) => {
      const all = Array.from({ length: 30 }, (_, i) => { const run = startSnatch(ring(round)); const plays = snatcher(SNATCHERS[kind], i + 1); while (!run.result && run.time < 200) run.tick(TICK, plays(run)); return run.result!.seconds; });
      return all.reduce((sum, one) => sum + one, 0) / all.length;
    };
    for (const round of ROUNDS) {
      const [master, practised, middling, poor] = (['master', 'practised', 'middling', 'poor'] as const).map((kind) => mean(kind, round));
      expect(master).toBeLessThanOrEqual(practised);
      expect(practised).toBeLessThanOrEqual(middling);
      expect(middling).toBeLessThanOrEqual(poor);
      expect(practised / parOf(ring(round))).toBeGreaterThan(0.7);
      expect(practised / parOf(ring(round))).toBeLessThan(1.4);
      expect(poor).toBeLessThan(45);
    }
  });

  it('has words for each part of it', () => {
    expect(taskOf({ hasKeys: false }, 'our dog')).toBe('Swoop for the keys.');
    expect(taskOf({ hasKeys: true }, 'our dog')).toBe('Swoop at the lock, and let our dog out.');
    expect(resultWords({ mistakes: 0, clean: 2 } as never)).toContain('Twice in passing');
    expect(SWOOP.least).toBeGreaterThan(0.3);
  });
});
