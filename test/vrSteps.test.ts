import { describe, expect, it } from 'vitest';
import { createTurner, hourAfter, stepOf } from '../src/vr/steps';

describe('the sun', () => {
  it('goes round in three minutes', () => {
    expect(hourAfter(14.5, 90)).toBeCloseTo(2.5);
    expect(hourAfter(14.5, 180)).toBeCloseTo(14.5);
  });
});

describe('walking', () => {
  const walked = (x: number, y: number, yaw: number) => {
    const step = stepOf({ x, y }, yaw, 1);
    return [step.x, step.z];
  };
  const near = (step: number[], [x, z]: number[]) => {
    expect(step[0]).toBeCloseTo(x);
    expect(step[1]).toBeCloseTo(z);
  };
  it('goes the way the player looks', () => {
    near(walked(0, -1, 0), [0, -3.5]);
    near(walked(0, -1, Math.PI / 2), [-3.5, 0]);
    near(walked(1, 0, 0), [3.5, 0]);
    near(walked(1, 0, Math.PI / 2), [0, -3.5]);
  });
  it('stays put with the stick at rest', () => near(walked(0.1, 0.05, 0), [0, 0]));
  it('is no faster on the slant', () => expect(Math.hypot(...walked(1, -1, 0.3))).toBeCloseTo(3.5));
});

describe('turning', () => {
  it('turns once for each push', () => {
    const turner = createTurner();
    expect([1, 1, 0, -1].map(turner)).toEqual([1, 0, 0, -1]);
  });
});
