import { describe, expect, it } from 'vitest';
import { createHoleEyes, HOLE_EYES, holeSpots, type HoleSpot } from '../src/castle/holeEyes';
import { HALF_WALL } from '../src/castle/measures';

// A hole at the middle, which looks along +z.
const SPOT: HoleSpot = { room: 'study', x: 0, y: 0, z: 0, out: [0, 1] };
/** Somebody stands there for so long, or goes at that pace without getting anywhere, and what comes of it. */
function stands(z: number, seconds: number, who = 'fox', { pace = 0, y = 0, eyes = createHoleEyes([SPOT]) } = {}) {
  const heard = [];
  let [widest, stooped] = [0, 0];
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    heard.push(...eyes.advance(1 / 60, { x: 0, y, z, vx: pace, vz: 0 }, who));
    widest = Math.max(widest, eyes.open[0]?.open ?? 0);
    if (eyes.isStooping) stooped += 1 / 60;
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

  it('let Mouse stoop and look for 2.6 seconds, and then are gone', () => {
    const { eyes, stooped, heard, widest, now } = stands(0.4, 5, 'mouse');
    expect(stooped).toBeCloseTo(2.6, 1);
    expect([widest, now, heard.length]).toEqual([1, 0, 1]);
    expect(stands(0.4, 1, 'mouse', { eyes }).stooped).toBe(0);
    // Not while she walks by.
    expect(stands(0.4, 1, 'mouse', { pace: 0.7 }).stooped).toBe(0);
  });

  it('are on the face of the wall that the hole is in', () => {
    expect(holeSpots([{ room: 'study', floor: 2, wall: 'w', at: [3, 5], out: [0, 1] }])).toEqual([{ room: 'study', x: 3, y: 2, z: -(5 + HALF_WALL), out: [0, -1] }]);
  });
});
