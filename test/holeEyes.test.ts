import { describe, expect, it } from 'vitest';
import { createHoleEyes, HOLE_EYES, holeSpots, peepFrom, type HoleSpot } from '../src/castle/holeEyes';
import { HALF_WALL } from '../src/castle/measures';
import type { Level } from '../src/player/level';

// A hole at the middle, which looks along +z.
const SPOT: HoleSpot = { room: 'study', x: 0, y: 0, z: 0, out: [0, 1], isHome: true };
/** Somebody stands there for so long, or goes at that pace without getting anywhere, and what comes of it. */
function stands(z: number, seconds: number, who = 'fox', { pace = 0, y = 0, yaw = 0, eyes = createHoleEyes([SPOT]) } = {}) {
  const heard = [];
  let [widest, stooped] = [0, 0];
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    heard.push(...eyes.advance(1 / 60, { x: 0, y, z, vx: pace, vz: 0, yaw }, who));
    widest = Math.max(widest, eyes.open[0]?.open ?? 0);
    if (eyes.stoopsTo) stooped += 1 / 60;
  }
  return { eyes, heard, widest, stooped, now: eyes.open[0]?.open ?? 0 };
}

describe('the eyes in a mousehole', () => {
  it('open for one who comes near, on its own side of the wall and on its own floor', () => {
    expect(stands(1, 1).now).toBe(1);
    expect(stands(1, 0.3).widest).toBe(0);
    expect(stands(HOLE_EYES.near + 0.05, 1).widest).toBe(0);
    expect(stands(-1, 1).widest).toBe(0);
    expect(stands(1, 1, 'fox', { y: 2 }).widest).toBe(0);
  });

  it('blink, and shut again when one goes away', () => {
    const { eyes } = stands(1, 2.29);
    expect(eyes.open[0].open).toBeLessThan(0.5);
    expect(stands(1, 1, 'fox', { eyes }).now).toBe(1);
    expect(stands(5, 0.5, 'fox', { eyes }).now).toBe(0);
    expect(stands(1, 1, 'fox', { eyes }).now).toBe(1);
  });

  it('are gone for good from one who comes close or runs, and are heard to go once', () => {
    for (const [z, pace] of [[0.3, 0], [1, 1.7]]) {
      const { eyes, heard, now } = stands(z, 2, 'dachshund', { pace });
      expect([now, heard.length]).toEqual([0, 1]);
      expect(stands(1, 2, 'fox', { eyes }).widest).toBe(0);
    }
  });

  it('let Mouse stoop and look for 3.4 seconds, and then are gone', () => {
    const { eyes, stooped, heard, widest, now } = stands(0.4, 5, 'mouse');
    expect(stooped).toBeCloseTo(3.4, 1);
    expect([widest, now, heard.length]).toEqual([1, 0, 1]);
    expect(stands(0.4, 1, 'mouse', { eyes }).stooped).toBe(0);
    // Not with her back to it, nor while she walks by.
    expect(stands(0.4, 1, 'mouse', { yaw: Math.PI }).stooped).toBe(0);
    const passed = createHoleEyes([SPOT]);
    // By at 0.4 off, from 0.5 on one side to 0.5 on the other in a second, looking at the wall.
    let stoops = 0;
    for (let i = 0; i <= 60; i++) { passed.advance(1 / 60, { x: i / 60 - 0.5, y: 0, z: 0.4, vx: 1, vz: 0, yaw: 0 }, 'mouse'); if (passed.stoopsTo) stoops++; }
    expect(stoops).toBe(0);
    expect(passed.takeTried()).toBeUndefined();
  });

  it('answer Mouse at whichever hole she tries, at once: pushing at it or standing before it, with somebody at home or nobody (#429)', () => {
    for (const isHome of [true, false]) for (const push of [0, 0.7, 1.7]) {
      const eyes = createHoleEyes([{ ...SPOT, isHome }]);
      // 0.4 s before it, and a picture more. Pushing at the wall is a pace that gets her nowhere.
      let at = Infinity;
      for (let i = 1; i <= 120; i++) { eyes.advance(1 / 60, { x: 0, y: 0, z: 0.25, vx: 0, vz: -push, yaw: 0 }, 'mouse'); if (eyes.takeTried()) at = Math.min(at, i / 60); }
      expect(at, `${isHome} ${push}`).toBeLessThan(0.45);
    }
  });

  it('answer her a step aside of it too, facing its wall', () => {
    const eyes = createHoleEyes([{ ...SPOT, isHome: false }]);
    // 0.13 off the wall, as near as she can come to it, and 0.2 aside: the hole is 57 degrees off the way she looks.
    for (let i = 0; i < 30; i++) eyes.advance(1 / 60, { x: 0.2, y: 0, z: 0.13, vx: 0, vz: -0.7, yaw: 0 }, 'mouse');
    expect(eyes.takeTried()).toBeDefined();
  });

  it('answer her once for each time that she comes, and she looks 1.3 seconds into one where nobody is', () => {
    const eyes = createHoleEyes([{ ...SPOT, isHome: false }]);
    const { stooped, widest, heard } = stands(0.4, 5, 'mouse', { eyes });
    expect(stooped).toBeCloseTo(1.3, 1);
    expect([widest, heard.length]).toEqual([0, 0]);
    expect(eyes.takeTried()).toMatchObject({ room: 'study' });
    stands(0.4, 5, 'mouse', { eyes });
    expect(eyes.takeTried()).toBeUndefined();
    stands(2, 0.2, 'mouse', { eyes });
    stands(0.4, 1, 'mouse', { eyes });
    expect(eyes.takeTried()).toBeDefined();
  });

  it('say nothing to the others, and leave a hole that is her way now to that', () => {
    const eyes = createHoleEyes([{ ...SPOT, isHome: false }]);
    stands(0.4, 2, 'fox', { eyes });
    expect(eyes.takeTried()).toBeUndefined();
    for (let i = 0; i < 120; i++) eyes.advance(1 / 60, { x: 0, y: 0, z: 0.4, vx: 0, vz: 0, yaw: 0 }, 'mouse', () => true);
    expect([eyes.takeTried(), eyes.stoopsTo]).toEqual([undefined, undefined]);
  });

  it('are on the face of the wall that the hole is in', () => {
    expect(holeSpots([{ room: 'study', floor: 2, wall: 'w', at: [3, 5], out: [0, 1], isHome: true }, { room: 'attic', floor: 2, wall: 'v', at: [0, 0], out: [0, 1], isHome: false }])).toEqual([{ room: 'study', x: 3, y: 2, z: -(5 + HALF_WALL), out: [0, -1], isHome: true }, { room: 'attic', x: 0, y: 2, z: expect.closeTo(-HALF_WALL, 9), out: [0, -1], isHome: false }]);
  });

  it('are seen from low beside the hole, on whichever side is clear, and what is drawn from the height of an eye', () => {
    // Something stands on the side of +x.
    const open: Level = { surfaceBelow: () => 0, nearest: () => undefined, cast: () => undefined };
    const blocked: Level = { ...open, nearest: (x) => (x > 0 ? { distance: 0, dx: 0, dz: 0 } : undefined) };
    const [one, other] = [peepFrom(open, SPOT)!, peepFrom(blocked, { ...SPOT })!];
    // 1.1 m out, 1.1 m aside and 0.5 m up.
    expect([one.stand.x, one.stand.y, one.stand.z]).toEqual([expect.closeTo(0.55, 9), expect.closeTo(0.25, 9), expect.closeTo(0.55, 9)]);
    expect(other.stand.x).toBeCloseTo(-0.55, 9);
    expect(one.sightFrom.y).toBeCloseTo(0.8, 9);
    expect(peepFrom({ ...open, nearest: () => ({ distance: 0, dx: 0, dz: 0 }) }, { ...SPOT })).toBeUndefined();
  });
});
