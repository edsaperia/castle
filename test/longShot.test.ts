import { SMUGGLED } from '../src/tavern/smuggled';
import * as THREE from 'three';
import { PLAN, TABLE } from '../src/tavern/places';
import { describe, expect, it } from 'vitest';
import { bottleShape, umbrellaOpen, LONG_SHOT_PIECES, LONG_SHOT_STAGES, longShotShape, luteShape, skisShape, umbrellaShape } from '../src/props/longShot';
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
    expect(LONG_SHOT_PIECES.map(({ carriedBy }) => carriedBy)).toEqual(['our dog', 'old fox', 'our mouse', 'our bat', 'whoever is left']);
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

describe('the long shot put together, piece by piece', () => {
  it('has more on it at each stage, in the order skis, line, bottle, umbrella, and is whole at the last', () => {
    const counts = [0, 1, 2, 3, 4].map((stage) => longShotShape(0, stage).getAttribute('position').count);
    for (let k = 1; k < counts.length; k++) expect(counts[k], `stage ${k}`).toBeGreaterThan(counts[k - 1]);
    expect(longShotShape(0, 4).getAttribute('position').count).toBe(longShotShape(0).getAttribute('position').count);
    expect([...LONG_SHOT_STAGES]).toEqual(['skis', 'line', 'bottle', 'umbrella']);
  });
});

describe.each(Object.entries(SMUGGLED))('the five about the %s beforehand', (_, spots) => {
  it('has all five there, each in a place of its own, on the floor, or a table, or the wall', () => {
    expect(Object.keys(spots).sort()).toEqual(['bottle', 'line', 'lute', 'skis', 'umbrella']);
    const places = Object.values(spots).map((s) => s.at);
    // No two within 0.4 m of each other: the nearest pair, lute and umbrella in the harbour, are √(0.45² + 0.3²) = 0.54 m apart.
    for (let a = 0; a < places.length; a++)
      for (let b = a + 1; b < places.length; b++)
        expect(Math.hypot(places[a][0] - places[b][0], places[a][2] - places[b][2])).toBeGreaterThan(0.4);
    // What leans stands on the floor; the line is hung; and the bottle is on something.
    for (const piece of ['skis', 'lute', 'umbrella'] as const) expect(spots[piece].at[1]).toBe(0);
    expect(spots.line.isHung).toBe(true);
    expect(spots.bottle.at[1]).toBeGreaterThanOrEqual(0.74);
  });
  it('has the bottle, if it is on the crew’s table, on that and off the plan', () => {
    const bottle = spots.bottle.at;
    if (Math.hypot(bottle[0], bottle[2]) > TABLE.radius) return expect(bottle[1]).toBeGreaterThan(1);
    // However the sheet is turned: further from the sheet's middle than its corners (half its diagonal,
    // √(0.47² + 0.33²) = 0.574 m) and its own radius, 0.04 m; nearer the table's middle than its edge (0.8 m) less that radius.
    expect(Math.hypot(bottle[0] - PLAN.at[0], bottle[2] - PLAN.at[1])).toBeGreaterThan(Math.hypot(PLAN.wide, PLAN.high) / 2 + 0.04);
    expect(Math.hypot(bottle[0], bottle[2])).toBeLessThan(TABLE.radius - 0.04);
  });
});

it('no two taverns have a piece of the five in the same place', () => {
  const all = Object.values(SMUGGLED);
  expect(all.length).toBeGreaterThanOrEqual(4);
  for (const piece of ['skis', 'lute', 'bottle', 'line', 'umbrella'] as const)
    all.forEach((one, i) => all.slice(i + 1).forEach((other) => {
      const [a, b] = [one[piece].at, other[piece].at];
      expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), piece).toBeGreaterThan(0.25);
    }));
});

describe('the umbrella that opens', () => {
  it('goes from furled about its shaft to a canopy a metre across, and keeps its length', () => {
    // Open, each rib 0.55 m at 1.22 rad to the shaft reaches 0.55 × sin 1.22 = 0.516 m out: 1.03 m across.
    const open = size(umbrellaOpen(1));
    expect(open.x).toBeGreaterThan(1.0);
    expect(open.x).toBeLessThan(1.1);
    // Furled, a rib's tip is 0.55 × sin 0.06 = 0.033 m out on one side, and the crook 0.09 + 0.011 = 0.101 m on the
    // other: 0.134 m across, and a little more for the rods' thickness.
    expect(size(umbrellaOpen(0)).x).toBeGreaterThan(0.13);
    expect(size(umbrellaOpen(0)).x).toBeLessThan(0.145);
    // From the ferrule to the top of the crook, 0.86 + 0.056 m, open or not.
    for (const k of [0, 0.5, 1]) expect(size(umbrellaOpen(k)).y).toBeCloseTo(0.916, 1);
    const shape = umbrellaOpen(0.5);
    expect(shape.getAttribute('color').count).toBe(shape.getAttribute('position').count);
  });
});
