// What goes from the picture for standing between the camera and whoever is played: a vase, a suit of armour (seeThrough.ts).
import { describe, expect, it } from 'vitest';
import { goneNext, isBetween } from '../src/castle/seeThrough';
import { FALLS } from '../src/clatter/kinds';
import { metres } from '../src/scale';

describe('a thing that stands in a room', () => {
  // The camera 2.8 m behind an eye 1.6 m up, a little over it, as it usually is.
  const [camera, player] = [{ x: 0, y: metres(2.1), z: metres(2.8) }, { x: 0, y: metres(1.6), z: 0 }];
  const vase = (x: number, z: number, y = 0) => ({ x: metres(x), y, z: metres(z), radius: FALLS.vase.radius, top: y + FALLS.vase.height });

  it('is in the way between the two, or right before the camera', () => {
    expect(isBetween(vase(0, 0.8), camera, player)).toBe(true);
    expect(isBetween(vase(0.2, 0.6), camera, player)).toBe(true);
    expect(isBetween({ ...vase(0, 2.8), top: metres(2.2) }, camera, player)).toBe(true);
  });

  it('is not beside them, before the player, on another floor, or once it lies in pieces', () => {
    expect(isBetween(vase(0.6, 0.8), camera, player)).toBe(false);
    // As near as a body comes to one that it walks at.
    expect(isBetween(vase(0, -0.5), camera, player)).toBe(false);
    expect(isBetween(vase(0, 0.8, metres(4)), camera, player)).toBe(false);
    expect(isBetween({ ...vase(0, 0.8), top: metres(0.2) }, camera, player)).toBe(false);
  });

  it('goes in some eight pictures and comes back in as many, and never in one', () => {
    let gone = 0;
    let pictures = 0;
    while (gone < 1 && pictures < 100) [gone, pictures] = [goneNext(gone, true, 1 / 60), pictures + 1];
    expect(pictures).toBeGreaterThan(5);
    expect(pictures).toBeLessThan(12);
    while (gone > 0 && pictures < 100) [gone, pictures] = [goneNext(gone, false, 1 / 60), pictures + 1];
    expect(pictures).toBeLessThan(24);
  });
});
