import { describe, expect, it } from 'vitest';
import { NOTHING_DONE, SLACK } from '../src/deeds/deed';
import { BONKS, parOf, startBonk } from '../src/minigames/bonk/bonk';
import { along, guardAt, lasts, leadOff, lengthOf } from '../src/minigames/bonk/lead';
import { BONK, LEADING } from '../src/minigames/bonk/measures';
import { patience } from '../src/minigames/bonk/patience';
import { pressed } from '../src/minigames/pressed';
import { shotOf } from '../src/minigames/bonk/shot';
import { metres } from '../src/scale';
import { saysNow } from '../src/minigames/bonk/words';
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
      expect(run.happenings.map(({ kind }) => kind).filter((kind) => ['unsure', 'gone'].includes(kind))).toEqual([]);
      expect(run.isFreed).toBe(true);
      expect(run.time).toBeLessThan(parOf(run.lead) + BONK.falls + 4);
    }
  });
  it('is mostly lost by whoever runs at him, and always by whoever stands and watches', () => {
    expect(runs('runner').filter(({ isFreed }) => isFreed).length).toBeLessThanOrEqual(2);
    expect(runs('idle').every(({ isFreed }) => isFreed === false)).toBe(true);
  });
});

describe('the shot of the three of them', () => {
  const people = [{ x: 0, y: 0, z: 0 }, { x: 0.5, y: 0, z: 0 }];
  it('is from where nothing that stands about fills the picture or hides one of them', () => {
    const { x, z } = shotOf(OPEN, people, 0)!;
    // A suit of armour just before where it would be from.
    const armour = { x: x * 0.8, y: 0, z: z * 0.8 };
    const seen = shotOf(OPEN, people, 0, false, [armour])!;
    expect(Math.hypot(seen.x - armour.x, seen.z - armour.z)).toBeGreaterThan(metres(1.3));
    // Nor halfway to them.
    const half = { x: 0.25 + (x - 0.25) * 0.4, y: 0, z: z * 0.4 };
    const past = shotOf(OPEN, people, 0, false, [half])!;
    for (const one of people) {
      // The nearest that the line from the camera to them comes to it.
      const near = Math.min(...Array.from({ length: 101 }, (_, i) => Math.hypot(past.x + (one.x - past.x) * i / 100 - half.x, past.z + (one.z - past.z) * i / 100 - half.z)));
      expect(near).toBeGreaterThan(metres(0.34));
    }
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
  it('has its button at the back of his helmet, only from behind him and in reach, and a little past it once it is there', () => {
    const run = startBonk(leadOff(WAY, 1, 3), OPEN);
    while (run.isLooking) run.tick(1 / 60, NOTHING);
    expect(run.deeds).toEqual([]);
    // Pressed all the same, as by a thumb that is late, it does nothing, and he hears nothing.
    run.tick(1 / 60, { ...NOTHING, press: true, deeds: new Map([[BONKS, { ...NOTHING_DONE, isPressed: true }]]) });
    expect([run.swungFor, run.happenings]).toEqual([undefined, []]);
    const ask = patience(run);
    while (!run.deeds.length) run.tick(1 / 60, ask());
    const [{ at, far, word }] = run.deeds;
    expect(at).toMatchObject({ x: run.guard.x, z: run.guard.z });
    expect(word).toBe('Bonk');
    expect(far).toBeGreaterThan(1);
    expect(far).toBeLessThanOrEqual(SLACK);
    run.tick(1 / 60, { ...NOTHING, deeds: pressed(run.deeds, BONKS) });
    expect(run.swungFor).toBeDefined();
  });
  it('says when he is about to look, and when he does', () => {
    const lead = leadOff(WAY, 1, 3);
    const run = startBonk(lead, OPEN);
    const said: string[] = [];
    while (run.time < lasts(lead) - 1 && !run.result) {
      run.tick(1 / 60, NOTHING);
      const now = run.looks;
      if (now && said.at(-1) !== now) said.push(now);
      // Looking back, he is turned to where he came from; about to, he is not yet.
      if (now === 'back') expect(saysNow(run)).toMatch(/looking back/);
      if (!now) expect(saysNow(run) ?? '').not.toMatch(/look(ing)? back\./);
    }
    expect(said.length).toBeGreaterThan(5);
    said.forEach((one, i) => expect(one).toBe(i % 2 ? 'back' : 'soon'));
  });
  it('begins with whoever comes facing him, wherever the way bends', () => {
    const run = startBonk(leadOff([{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 1, y: 0, z: 14 }], 1, 3), OPEN);
    while (run.isLooking) run.tick(1 / 60, NOTHING);
    const { player: { x, z, yaw }, guard } = run;
    const far = Math.hypot(guard.x - x, guard.z - z);
    expect(-Math.sin(yaw) * far).toBeCloseTo(guard.x - x, 1);
    expect(-Math.cos(yaw) * far).toBeCloseTo(guard.z - z, 1);
  });
  it('puts the friend down on their own feet, and the guard to sleep', () => {
    const run = playBonk(startBonk(leadOff(WAY, 1, 3), OPEN), 'patient');
    expect(run.guard).toMatchObject({ state: 'stunned', down: 1, act: { clip: 'asleep' } });
    expect(run.friend).toMatchObject({ isHeld: false, y: 0 });
    expect(run.result!.clean).toBe(1);
  });
});
