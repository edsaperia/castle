import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { parOf, startBank, type BankRun } from '../src/minigames/bank/bank';
import { BANK, BELL, SHOULDER, SHOWN, WHISKER } from '../src/minigames/bank/measures';
import { faceFor, pathOf, wayTo, type Shield } from '../src/minigames/bank/path';
import { bankIn, cameraAt, type Bank } from '../src/minigames/bank/place';
import { NOTHING_ASKED, ROUNDS, type Round } from '../src/minigames/frame';
import { castIn } from '../src/play/bolts';
import { fits } from '../src/play/body';
import { length, sub, type Vec } from '../src/play/vec';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { metres } from '../src/scale';
import { banker, bankOut, TICK } from './helpers/bankers';

const M = metres(1);
/** A bare hall 20 m long and 14 m wide with a wall jutting into it from one side: Fox on this side, a rope behind it. */
const hall = createMeshLevel([
  new THREE.BoxGeometry(20 * M, 6 * M, 14 * M).translate(0, 3 * M, 0),
  new THREE.BoxGeometry(1 * M, 6 * M, 7 * M).translate(0, 3 * M, 3.5 * M),
]);
const feet: Vec = { x: -5 * M, y: 0, z: 3 * M };
const eye: Vec = { ...feet, y: SHOULDER };
const rope = { x: 5 * M, z: 3 * M, foot: 1.55 * M, top: 3 * M, floor: 0 };
const middle: Vec = { x: rope.x, y: (rope.foot + rope.top) / 2, z: rope.z };
const at: Vec = { x: 0, y: 1.9 * M, z: -6.6 * M };
const shield: Shield = { at, faces: faceFor(eye, at, middle), size: 0.46 * M, out: { x: 0, y: 0, z: 1 }, turns: { by: 0, every: 1 } };
const table = (round: Round = 1, more: Partial<Bank> = {}): Bank => ({
  round, seed: 1, feet, yaw: 0, pitch: 0, room: 'hall', shields: [shield], ropes: [rope], bells: [], ways: [{ shields: [0], aim: at }], ...more,
});
const kinds = (run: BankRun) => run.happenings.map(({ kind }) => kind);

describe('the bank shot', () => {
  it('goes off a shield as a ball goes off a cushion, to a rope that no straight shot reaches', () => {
    const cast = castIn(hall);
    expect(cast(eye, wayTo(eye, middle), length(sub(middle, eye)))).toBeDefined();
    const legs = pathOf(table(), [0.2 * M], cast, eye, wayTo(eye, at), 0);
    expect(legs.map(({ ends }) => ends)).toEqual(['shield', 'rope']);
    // Aimed 3° to the side it leaves 3° to the side, and is 58 cm off after the 11 m on to the rope, for it had 11 to come.
    const aside = { ...at, x: at.x + 0.3 * M };
    expect(pathOf(table(), [0.2 * M], cast, eye, wayTo(eye, aside), 0).at(-1)!.ends).toBe('stone');
  });

  it('does nothing when let go beside a shield, and rides to the rope when let go on it', () => {
    const run = startBank(table(1, { yaw: 1 }), hall);
    for (let t = 0; t < SHOWN + 0.1; t += TICK) run.tick(TICK, NOTHING_ASKED);
    for (const isHeld of [true, true, false]) run.tick(TICK, { ...NOTHING_ASKED, isHeld });
    expect(kinds(run)).toEqual(['nothing there']);
    expect(run.misses).toBe(0);
    const played = bankOut(table(), hall, banker('master', 1));
    expect(kinds(played)).toEqual(['loosed', 'bounced', 'cut']);
    expect(played.result!.grade).toBe('well');
    // The dotted line goes with it: it hung in the air for the rest of a stranger's heist, and was taken for a way to follow.
    expect(played.line).toBeUndefined();
  });

  it('gives a second back for a bell passed by a whisker, and none for one well clear; a bell struck is heard', () => {
    // Half way from the shield to the rope, so far to the side of the bolt's way.
    const beside = (gap: number) => {
      const way = wayTo(at, middle);
      const long = length(sub(middle, at)) / 2;
      const off = (BELL + gap) / Math.hypot(way.x, way.z);
      return table(1, { bells: [{ x: at.x + way.x * long + way.z * off, y: at.y + way.y * long, z: at.z + way.z * long - way.x * off }] });
    };
    const near = bankOut(beside(0.05 * M), hall, banker('master', 1));
    const clear = bankOut(beside(0.5 * M), hall, banker('master', 1));
    expect([near.whiskers, clear.whiskers]).toEqual([1, 0]);
    // Time ran slow for it as well, which costs less than it gives.
    expect(near.took).toBeLessThan(clear.took - WHISKER.gives + WHISKER.lasts + 0.05);
    // In the way, it is struck each time, and the round ends all the same.
    const struck = bankOut(beside(-0.1 * M), hall, banker('master', 1));
    expect(struck.result!.noises).toBeGreaterThan(0);
    expect(struck.result!.grade).toBe('badly');
  });

  it('is kinder after misses, and ends by itself when nothing is done', () => {
    const run = startBank(table(5), hall);
    const shown = () => run.line?.shown ?? 0;
    const shoot = (aside: number) => {
      for (let i = 0; i < 900 && !run.flight; i++) {
        const from = cameraAt(eye, run.yaw, run.pitch);
        const side = Math.atan2(from.x - (at.x + aside), from.z - at.z) - run.yaw;
        const up = Math.atan2(at.y - from.y, Math.hypot(at.x - from.x, at.z - from.z)) - run.pitch;
        const isThere = i > 5 && Math.hypot(side, up) < 0.002;
        run.tick(TICK, { ...NOTHING_ASKED, right: Math.max(-1, Math.min(1, -side * 20)), up: Math.max(-1, Math.min(1, up * 20)), isHeld: !isThere });
      }
      for (let i = 0; i < 600 && run.flight; i++) run.tick(TICK, NOTHING_ASKED);
      run.tick(TICK, NOTHING_ASKED);
    };
    shoot(0.3 * M);
    const before = shown();
    shoot(0.3 * M);
    shoot(0.3 * M);
    expect(run.misses).toBe(3);
    expect(before).toBeCloseTo(BANK[5].line);
    expect(shown()).toBeGreaterThan(before + 0.5 * M);
    const idle = startBank(table(), hall);
    for (let t = 0; t < parOf(table()) * 4 + SHOWN + 1; t += TICK) idle.tick(TICK, NOTHING_ASKED);
    expect(idle.result?.grade).toBe('badly');
  });
});

describe('a bank shot in a castle', () => {
  let dressed: DressedCastle;
  let level: Level;
  beforeAll(() => { dressed = dressCastle(firstPlan({ floors: 3, pathsToTopRoom: 2, otherDestinationRooms: 3, symmetry: 'none', entrance: 'any' }, 3)); });
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });
  it.each(ROUNDS)('at round %i has its ropes out of sight, and every one can be cut', (round) => {
    const found = bankIn(dressed.storeys, level, round, 9)!;
    expect(found).toBeDefined();
    // One fewer where a castle has nowhere for all three.
    expect(found.ropes.length).toBeGreaterThanOrEqual(Math.min(2, BANK[round].bounces.length));
    expect(found.bells).toHaveLength(BANK[round].bells);
    expect(fits(level, found.feet)).toBe(true);
    const cast = castIn(level);
    const from = { ...found.feet, y: found.feet.y + SHOULDER };
    for (const { x, z, foot, top } of found.ropes) {
      const to = { x, y: (foot + top) / 2, z };
      expect(cast(from, wayTo(from, to), length(sub(to, from)))).toBeDefined();
    }
    const run = bankOut(found, level, banker('master', 1));
    expect(run.cutAt.every((when) => when !== undefined)).toBe(true);
    expect(run.misses).toBe(0);
  });
  it('is the same each time', () => {
    expect(bankIn(dressed.storeys, level, 1, 9)).toEqual(bankIn(dressed.storeys, level, 1, 9));
  });
});
