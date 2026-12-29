import * as THREE from 'three';
import { INTRO, resultWords, saysNow } from '../src/minigames/paw/words';
import type { MinigameResult } from '../src/minigames/frame';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import type { OpenCastle } from '../src/castle/createCastle';
import type { Playing } from '../src/minigames/minigame';
import { paw as pawGame, pawing } from '../src/minigames/paw/onPage';
import { LEAVE_AFTER } from '../src/minigames/play';
import { NOTHING_ASKED, ROUNDS } from '../src/minigames/frame';
import { BREATH, LEAVE_AFTER as LEAVES_PAW, PAW, WHISKER } from '../src/minigames/paw/measures';
import { parOf, startPaw, type PawRun } from '../src/minigames/paw/paw';
import { findTable, placeAt, type Table } from '../src/minigames/paw/place';
import type { MinigameStage } from '../src/minigames/stage';
import { bentWire, onWire } from '../src/minigames/paw/wire';
import { OUT } from '../src/minigames/paw/measures';
import { fits } from '../src/play/body';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { paws, pawOut, TICK } from './helpers/paws';

const HOLD = { ...NOTHING_ASKED, isHeld: true };
const pass = (run: PawRun, seconds: number, asked = NOTHING_ASKED) => { for (let i = 0; i < Math.round(seconds / TICK); i++) run.tick(TICK, asked); };
const kinds = (run: PawRun) => run.happenings.map(({ kind }) => kind);

describe('the steady paw', () => {
  const table: Table = { round: 1, seed: 1, room: 'chamber-1', wall: { x: 0, y: 0, z: 0 }, out: { x: 0, z: 1 } };
  const castle = { dressed: { plan: { seed: 1 } } } as unknown as OpenCastle;

  it('hangs quietly on the hook as he breathes, and clinks when it is held up through a breath', () => {
    const left = startPaw(1, 3);
    pass(left, PAW[1].still + BREATH.in + 0.2);
    expect(left.heave).toBe(1);
    expect(left.clinks).toBe(0);
    const held = startPaw(1, 3);
    pass(held, PAW[1].still - 0.1, HOLD);
    expect(held.clinks).toBe(0);
    pass(held, BREATH.in + 0.3, HOLD);
    expect(held.clinks).toBeGreaterThan(0);
    expect(held.roused).toBeGreaterThan(0);
  });

  it('gives whoever lifts the ring for the first time, in the first castle, a whole stillness for it', () => {
    const late = (round: 1 | 2) => {
      const run = startPaw(round, 7);
      const step = (isHeld: boolean) => run.tick(TICK, isHeld ? HOLD : NOTHING_ASKED);
      while (run.nears === 0) step(false);
      step(true);
      return run.nears;
    };
    expect(late(1)).toBe(0);
    expect(late(2)).toBeGreaterThan(0);
  });

  it('says that one thumb holds and the other steers, before and while it is held, and can be left sooner than another rough one (#429)', () => {
    const run = startPaw(1, 3);
    expect(saysNow(run)).toBe('One thumb holds, to lift the ring. The other steers it.');
    pass(run, 0.3, HOLD);
    expect(saysNow(run)).toMatch(/^Keep holding, and steer with the other thumb\./);
    expect(pawing(castle, table).leaveAfter).toBe(LEAVES_PAW);
    expect(LEAVES_PAW).toBeLessThan(LEAVE_AFTER / 2);
  });

  it('slides back to a dip when it is let go on a slope', () => {
    const run = startPaw(2, 5);
    // Up the first bend, along the middle of the way, and let go half way up it.
    const half = run.wire.dips[0] + (run.wire.dips[1] - run.wire.dips[0]) * 0.25;
    for (let i = 0; i < 200 && run.far < half; i++) {
      const to = run.placed(onWire(run.wire, run.far + 0.015));
      const [dx, dy] = [to.x - run.ring.x, to.y - run.ring.y];
      const size = Math.hypot(dx, dy) || 1;
      run.tick(TICK, { ...HOLD, right: dx / size, up: dy / size });
    }
    expect(run.far).toBeGreaterThanOrEqual(half);
    pass(run, 1.5);
    expect(Math.abs(run.far - run.wire.dips[0])).toBeLessThan(0.05);
    expect(run.dip).toBe(0);
  });

  it('gives a second for a ring let go just before the breath, and rouses him when it is scraped along', () => {
    // Brought to the next dip, and let go so long before his breath.
    const letGo = (before: number) => {
      const run = startPaw(1, 1);
      const to = run.wire.dips[1];
      for (let i = 0; i < 600 && (run.far < to - 0.004 || run.until > before); i++) {
        const at = run.placed(onWire(run.wire, Math.min(to, run.far + 0.015)));
        const [dx, dy] = [at.x - run.ring.x, at.y - run.ring.y];
        const push = Math.min(1, Math.hypot(dx, dy) / 0.01) / (Math.hypot(dx, dy) || 1);
        run.tick(TICK, { ...HOLD, right: dx * push, up: dy * push });
      }
      run.tick(TICK, NOTHING_ASKED);
      return run;
    };
    const [late, early] = [letGo(0.3), letGo(0.9)];
    expect([late.dip, late.whiskers, late.clinks]).toEqual([1, 1, 0]);
    expect([early.dip, early.whiskers, early.clinks]).toEqual([1, 0, 0]);
    expect(late.took).toBeLessThan(early.took + 0.6 - WHISKER.gives + 0.1);
    const scraped = startPaw(3, 2);
    pass(scraped, 3, { ...HOLD, up: 1 });
    expect(kinds(scraped)).toContain('stirred');
    // Kinder now: the ring is wider.
    expect(scraped.gap).toBeGreaterThan(PAW[3].gap);
    expect(scraped.isHeld).toBe(false);
  });

  it('leaves the keys with Fox only when the ring has come off the hook', () => {
    const played = pawGame.beginLaid!(castle, table)! as Playing & { run: PawRun };
    expect(played.leaves).toBeUndefined();
    const who = paws('master', 1);
    for (let i = 0; i < 60 * 60 && !played.result; i++) played.tick(TICK, who(played.run));
    expect(played.leaves).toMatchObject({ room: 'chamber-1', fact: 'has keys' });
    // Given up, or slept through, he has them still.
    const idle = pawGame.beginLaid!(castle, table)!;
    for (let i = 0; i < 60 * 120 && !idle.result; i++) idle.tick(TICK, NOTHING_ASKED);
    expect(idle.result).toBeDefined();
    expect(idle.leaves).toBeUndefined();
  });

  it('puts the hook, the ring and the paw away once it is over, however it went, and he sleeps on at his table', () => {
    const group = new THREE.Group();
    const stage: MinigameStage = { group, carried: { carriedAt: { value: new THREE.Vector3() }, carriedAhead: { value: new THREE.Vector3() }, carriedColour: { value: new THREE.Color() }, carriedNear: { value: 0 } }, leaf: () => undefined };
    const drawn = () => { let count = 0; group.traverseVisible((one) => { if (one instanceof THREE.Mesh) count++; }); return count; };
    for (const plays of [true, false]) {
      const played = pawGame.beginLaid!(castle, table)! as Playing & { run: PawRun };
      const who = paws('master', 1);
      const draw = () => played.draw(stage, TICK, { x: 0, y: 0, z: 0 });
      draw();
      expect(drawn()).toBeGreaterThan(10);
      for (let i = 0; i < 60 * 120 && !played.result; i++) played.tick(TICK, plays ? who(played.run) : NOTHING_ASKED);
      expect(played.leaves !== undefined).toBe(plays);
      draw();
      expect(drawn()).toBe(0);
      expect(played.stays).toHaveLength(1);
      expect(played.stays![0]).toMatchObject({ x: played.others[0].x, z: played.others[0].z });
      played.dispose();
    }
  });

  it('ends by itself when nothing is done', () => {
    const run = startPaw(1, 1);
    pass(run, parOf(1) * 4 + 3);
    expect(run.result?.grade).toBe('badly');
  });

  it.each(ROUNDS)('at round %i can be done without a clink, from dip to dip in one breath each, on every hook', (round) => {
    for (let seed = 1; seed <= 25; seed++) {
      expect(bentWire(round, seed).dips).toHaveLength(PAW[round].dips + 1);
      const run = pawOut(round, seed, paws('master', seed));
      expect([seed, run.isFree, run.clinks, run.result?.grade]).toEqual([seed, true, 0, 'well']);
    }
  });
});

describe('a sleeper in a castle', () => {
  let dressed: DressedCastle;
  let level: Level;
  beforeAll(() => { dressed = dressCastle(firstPlan({ floors: 3, pathsToTopRoom: 2, otherDestinationRooms: 3, symmetry: 'none', entrance: 'any' }, 3)); });
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });
  const find = (seed: number): Table | undefined => {
    const search = findTable(dressed.storeys, level, 1, seed);
    for (;;) { const { done, value } = search.next(); if (done) return value; }
  };
  it('has a bare wall for his table and room behind him, the same each time', () => {
    for (const seed of [1, 2, 3]) {
      const table = find(seed)!;
      expect(table).toBeDefined();
      expect(find(seed)).toEqual(table);
      for (const far of [OUT.guard, OUT.feet]) expect(fits(level, placeAt(table, far))).toBe(true);
    }
  });
});

describe('what Fox says of the steady paw, before and after (#161)', () => {
  const result = (grade: MinigameResult['grade'], mistakes: number, clean: number): MinigameResult => ({ quality: 1, grade, seconds: 9, par: 9, noises: 0, mistakes, clean });
  it('says first what is to be done and what for, and after, that the keys are ours, or what became of them', () => {
    expect(INTRO).toBe('Fast asleep, with our keys on his hook. Off they come, for the door ahead.');
    expect(resultWords(result('well', 0, 1), true, 0)).toBe('The keys are ours: not a clink, and by a whisker.');
    expect(resultWords(result('slowly', 1, 0), true, 2)).toBe('The keys are ours. He will say he dreamed it.');
    expect(resultWords(result('well', 0, 0), true, 0, 'crown')).toBe('The crown is ours: not a clink.');
    expect(resultWords(result('badly', 2, 0), false, 3)).toBe('He has rolled over on them. We’ll find another way.');
  });
});
