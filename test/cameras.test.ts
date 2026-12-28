// The sums the minigames' own cameras share (#267, item 7).
import { describe, expect, it } from 'vitest';
import type { Cast } from '../src/play/bolts';
import { overShoulder, roomBehind } from '../src/minigames/cameras';

describe('over the shoulder', () => {
  it('is so far back along the look, so far to the right, and so high over the eye', () => {
    const shoulder = { behind: 2, right: 1, above: 0.5 };
    // Looking along -z (yaw 0, level): back is +z, the right is +x.
    const level = overShoulder({ x: 0, y: 1, z: 0 }, 0, 0, shoulder);
    expect(level.x).toBeCloseTo(1, 12);
    expect(level.y).toBeCloseTo(1.5, 12);
    expect(level.z).toBeCloseTo(2, 12);
    // Turned a quarter to the left (yaw π/2, looking along -x): back is +x, the right is -z.
    const turned = overShoulder({ x: 0, y: 1, z: 0 }, Math.PI / 2, 0, shoulder);
    expect([turned.x, turned.y, turned.z].map((n) => Number(n.toFixed(12)))).toEqual([2, 1.5, -1]);
    // Looking up 30°: the camera is lower by half of 2, and nearer by 2 less its cosine.
    const up = overShoulder({ x: 0, y: 1, z: 0 }, 0, Math.PI / 6, shoulder);
    expect(up.y).toBeCloseTo(1 - 1 + 0.5, 12);
    expect(up.z).toBeCloseTo(2 * Math.cos(Math.PI / 6), 12);
  });
});

describe('the room behind', () => {
  const asked: number[] = [];
  const wallAt = (distance: number | undefined): Cast => (_from, _way, far) => { asked.push(far); return distance === undefined || distance > far ? undefined : { distance, nx: 0, ny: 0, nz: 1 }; };
  const [from, way] = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }];

  it('is as far as is wanted where nothing is in the way, and the cast looks that far and the spare beyond', () => {
    expect(roomBehind(wallAt(undefined), from, way, 1.5, 0.2)).toBe(1.5);
    expect(asked.at(-1)).toBeCloseTo(1.7, 12);
  });

  it('keeps the spare off a wall, and is nothing where the wall is nearer than that', () => {
    expect(roomBehind(wallAt(1), from, way, 1.5, 0.2)).toBeCloseTo(0.8, 12);
    expect(roomBehind(wallAt(1.65), from, way, 1.5, 0.2)).toBeCloseTo(1.45, 12);
    // A wall only just beyond what the cast looks for is not met.
    expect(roomBehind(wallAt(1.75), from, way, 1.5, 0.2)).toBe(1.5);
    expect(roomBehind(wallAt(0.1), from, way, 1.5, 0.2)).toBe(0);
  });
});
