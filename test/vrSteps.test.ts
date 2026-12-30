import { describe, expect, it } from 'vitest';
import { createStick, floorPointedAt } from '../src/vr/steps';

const HALL = { width: 4.5, length: 6.5 };

describe('pointing at the floor', () => {
  it('finds where the ray lands', () => {
    expect(floorPointedAt({ x: 0, y: 1, z: 0 }, { x: 0.5, y: -0.5, z: 0 }, HALL, 0.25)).toEqual({ x: 1, z: 0 });
  });
  it('stops short of the walls', () => {
    expect(floorPointedAt({ x: 0, y: 1, z: 0 }, { x: 0, y: -0.1, z: -1 }, HALL, 0.25)).toEqual({ x: 0, z: -3 });
  });
  it('finds nothing pointing level or up', () => {
    expect(floorPointedAt({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, HALL, 0.25)).toBeUndefined();
    expect(floorPointedAt({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }, HALL, 0.25)).toBeUndefined();
  });
});

describe('a stick', () => {
  it('turns once for each push', () => {
    const stick = createStick();
    expect([1, 1, 0, -1].map((x) => stick(x, 0).turn)).toEqual([1, 0, 0, -1]);
  });
  it('moves the sun on for as long as it is held forward', () => {
    const stick = createStick();
    expect([stick(0, -1).sun, stick(0.2, -1).sun, stick(0, 1).sun, stick(0, 0.1).sun]).toEqual([1, 1, -1, 0]);
  });
});
