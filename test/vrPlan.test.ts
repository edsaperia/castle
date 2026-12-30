import { describe, expect, it } from 'vitest';
import { GALLERY, standAt, walkBy, type Place } from '../src/vr/plan';

const walked = (from: Place, x: number, z: number, times: number) => {
  let at = from;
  for (let i = 0; i < times; i++) at = walkBy(at, { x, z });
  return at;
};

describe('walking about the church', () => {
  it('goes up either stair to the gallery and round it to the other', () => {
    for (const side of [-1, 1]) {
      let at = walked({ x: side * 4.7, y: 0, z: -5 }, 0, -0.05, 260);
      expect(at.y).toBe(GALLERY.height);
      at = walked(at, 0, -0.05, 460);
      at = walked(at, -side * 0.05, 0, 190);
      expect(at.y).toBe(GALLERY.height);
      at = walked(at, 0, 0.05, 700);
      expect(at.y).toBe(0);
      expect(at.x * side).toBeLessThan(-3.5);
    }
  });
  it('stops at the gallery\'s railing, and at the walls', () => {
    const up = { x: 4.7, y: GALLERY.height, z: -30 };
    expect(walked(up, -0.05, 0, 200)).toMatchObject({ y: GALLERY.height });
    expect(walked(up, -0.05, 0, 200).x).toBeGreaterThan(3.5);
    expect(walked({ x: 0, y: 0, z: 0 }, 0.05, 0, 900).x).toBeLessThan(18);
    expect(walked({ x: 0, y: 0, z: 0 }, 0, 0.05, 900).z).toBeLessThan(17);
  });
  it('goes under the gallery, and not through a stair', () => {
    expect(standAt(4.7, -30, 0)).toBe(0);
    expect(standAt(4.7, -12, 0)).toBeUndefined();
    expect(walked({ x: 0, y: 0, z: -12 }, 0.05, 0, 200).x).toBeLessThan(3.5);
  });
});
