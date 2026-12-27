import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bottleShape, LONG_SHOT_PIECES, longShotShape, luteShape, skisShape, umbrellaShape } from '../src/props/longShot';
import { METRES_PER_UNIT } from '../src/scale';

/** A shape's size in metres, across, up and along. */
function size(geometry: THREE.BufferGeometry): THREE.Vector3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!.getSize(new THREE.Vector3()).multiplyScalar(METRES_PER_UNIT);
}

describe('the long shot', () => {
  it('is five things of their own true sizes', () => {
    // Skis 1.7 m long and their poles 1.3 m, leaning a little: about 1.7 m high. A lute about 0.95 m from bowl to pegs.
    // A wine bottle 0.335 m with its wax. A furled umbrella about 0.95 m.
    expect(size(skisShape()).y).toBeGreaterThan(1.6);
    expect(size(skisShape()).y).toBeLessThan(1.8);
    expect(Math.max(...size(luteShape()).toArray())).toBeGreaterThan(0.85);
    expect(Math.max(...size(luteShape()).toArray())).toBeLessThan(1.05);
    expect(size(bottleShape()).y).toBeCloseTo(0.335, 3);
    expect(size(umbrellaShape()).y).toBeGreaterThan(0.85);
    expect(size(umbrellaShape()).y).toBeLessThan(1.0);
    expect(LONG_SHOT_PIECES.map(({ carriedBy }) => carriedBy)).toEqual(['Dog', 'Fox', 'Mouse', 'Bat', 'whoever is left']);
  });

  it('put together, is as wide as the two skis less their overlap, and its string draws back as it is wound', () => {
    // Each ski reaches 0.55 + 0.88 m from the middle; wound fully, the tips sweep back by 0.22 rad: across, about
    // 2 × 1.43 × cos 0.22 = 2.79 m, and no more than the two skis end to end, 3.4 m.
    const wound = size(longShotShape(1));
    expect(wound.x).toBeGreaterThan(2.6);
    expect(wound.x).toBeLessThan(3.0);
    // Unwound, the skis lie straight: 2 × 1.43 = 2.86 m at least, and wider than wound.
    expect(size(longShotShape(0)).x).toBeGreaterThan(wound.x);
    // Every vertex has a colour, so that the whole of it is drawn at once.
    const shape = longShotShape(1);
    expect(shape.getAttribute('color').count).toBe(shape.getAttribute('position').count);
  });
});
