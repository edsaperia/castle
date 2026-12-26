import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { clothSheet, housesOf, pictureBox, tailEdge, type ClothPicture } from '../src/materials/flags';
import { ClothMaker } from '../src/props/cloths';

/** The places of a shape's corners that move with the wind in one way: 1 flies from a pole, and 2 or more hangs. */
function cornersOf(geometry: THREE.BufferGeometry, isKind: (moves: number) => boolean) {
  const [position, cloth] = [geometry.getAttribute('position'), geometry.getAttribute('cloth')];
  return Array.from({ length: position.count }, (_, i) => i).filter((i) => isKind(cloth.getW(i)))
    .map((i) => ({ x: position.getX(i), y: position.getY(i), z: position.getZ(i), along: cloth.getX(i), total: cloth.getY(i) }));
}
const range = (values: number[]) => [Math.min(...values), Math.max(...values)];
const near = (value: number) => expect.closeTo(value, 5);

describe('the shape of a banner', () => {
  // 0.6 wide with one middle: 0.03 down to its rod, and 1.8 of cloth.
  const banner = new ClothMaker().hang({ at: new THREE.Vector3(5, 4, -1), facing: new THREE.Vector3(0, 0, 1), width: 0.6, middles: 1, house: 0, tail: 'forked', phase: 0 }).build();
  const cloth = cornersOf(banner, (moves) => moves > 1.5);

  it('is as wide and as long as its fit, a rod’s length off its wall', () => {
    expect(range(cloth.map(({ x }) => x))).toEqual([near(4.7), near(5.3)]);
    expect(range(cloth.map(({ y }) => y))).toEqual([near(4 - 0.03 - 1.8), near(3.97)]);
    expect(range(cloth.map(({ z }) => z))).toEqual([near(-0.93), near(-0.93)]);
  });

  it('knows how far down each corner is, which is how much it moves', () => {
    for (const { y, along, total } of cloth) {
      expect(along).toBeCloseTo(3.97 - y, 5);
      expect(total).toBeCloseTo(1.8, 5);
    }
  });

  it('is forked: its foot is highest in the middle, 0.8 of half a tail over its points', () => {
    const foot = (x: number) => Math.min(...cloth.filter((corner) => Math.abs(corner.x - x) < 1e-4).map(({ y }) => y));
    expect(foot(5) - foot(4.7)).toBeCloseTo(0.8 * 0.3, 5);
  });
});

describe('the shape of a flag and a pennant', () => {
  const flown = (kind: 'Flag' | 'Pennant') => cornersOf(new ClothMaker().fly({ kind, at: new THREE.Vector3(1, 2, 3), pole: 2, width: 1.5, height: 0.4, house: 0, phase: 0 }).build(), (moves) => moves === 1);
  const highAt = (corners: ReturnType<typeof flown>, along: number) => {
    const [low, high] = range(corners.filter((corner) => Math.abs(corner.along - along) < 1e-4).map(({ y }) => y));
    return high - low;
  };

  it('hang from the top of their poles, 4 up, to be blown out along their length', () => {
    for (const kind of ['Flag', 'Pennant'] as const) {
      const corners = flown(kind);
      expect(range(corners.map(({ y }) => y))).toEqual([near(3.6), near(4)]);
      expect(range(corners.map(({ along }) => along))).toEqual([0, near(1.5)]);
      expect(new Set(corners.map(({ x, z }) => `${x} ${z}`))).toEqual(new Set(['1 3']));
    }
  });

  it('a pennant tapers to an eighth, and a flag not at all', () => {
    expect(highAt(flown('Pennant'), 0)).toBeCloseTo(0.4, 5);
    expect(highAt(flown('Pennant'), 0.75)).toBeCloseTo(0.225, 5);
    expect(highAt(flown('Pennant'), 1.5)).toBeCloseTo(0.05, 5);
    expect(highAt(flown('Flag'), 1.5)).toBeCloseTo(0.4, 5);
  });

  it('any number of cloths is one shape', () => {
    const maker = new ClothMaker();
    const one = { at: new THREE.Vector3(), pole: 2, width: 1.5, height: 1, house: 1, phase: 0 };
    maker.fly({ ...one, kind: 'Flag' }).fly({ ...one, kind: 'Pennant' });
    const both = maker.build();
    const alone = new ClothMaker().fly({ ...one, kind: 'Flag' }).build();
    expect(both.getIndex()!.count).toBeGreaterThan(alone.getIndex()!.count);
    // Every corner of every cloth has all it needs to be drawn with the others.
    for (const name of ['normal', 'uv', 'cloth', 'cornerLight']) expect(both.getAttribute(name).count).toBe(both.getAttribute('position').count);
  });
});

describe('heraldry', () => {
  it('cuts a banner’s foot in one of three ways', () => {
    // -1 is the very foot of the tail, and 1 its top.
    expect([0, 0.5, 1].map((x) => tailEdge('forked', x))).toEqual([near(-0.2), near(-0.6), near(-1)]);
    expect([0, -0.5, -1].map((x) => tailEdge('pointed', x))).toEqual([near(-1), near(-0.6), near(-0.2)]);
    expect([0, 1 / 3, 2 / 3, 1].map((x) => tailEdge('three points', x))).toEqual([near(-1), near(-0.6), near(-1), near(-0.6)]);
  });

  it('gives a castle three houses, each with its own field and figure, the same for the same seed', () => {
    for (let seed = 0; seed < 60; seed++) {
      const houses = housesOf(seed);
      expect(houses).toHaveLength(3);
      expect(new Set(houses.map(({ field }) => field.join())).size).toBe(3);
      expect(new Set(houses.map(({ figure }) => figure)).size).toBe(3);
      for (const { field, second } of houses) expect(second).not.toEqual(field);
      expect(housesOf(seed)).toEqual(houses);
    }
    expect(new Set(Array.from({ length: 60 }, (_, seed) => housesOf(seed)[0].field.join())).size).toBe(5);
  });

  it('paints every house’s cloths on one sheet, none on another', () => {
    const PICTURES: ClothPicture[] = ['head', 'middle', 'other middle', 'tail', 'flag', 'pennant'];
    const boxes = [0, 1, 2].flatMap((house) => PICTURES.map((picture) => pictureBox(picture, house)));
    boxes.forEach(([left, bottom, width, height], i) => {
      expect(Math.min(left, bottom)).toBeGreaterThanOrEqual(0);
      expect(Math.max(left + width, bottom + height)).toBeLessThanOrEqual(1);
      for (const [l, b, w, h] of boxes.slice(i + 1)) expect(left + width <= l || l + w <= left || bottom + height <= b || b + h <= bottom).toBe(true);
    });
    const sheet = clothSheet(4);
    expect(clothSheet(4).colour).toEqual(sheet.colour);
    expect(clothSheet(5).colour).not.toEqual(sheet.colour);
    // Each flag has a hem of its own house's metal.
    housesOf(4).forEach(({ metal, field }, house) => {
      const [left, bottom, width, height] = pictureBox('flag', house);
      // The hem, a hundredth of the way in from the end furthest from the pole.
      const i = (Math.floor((bottom + height / 2) * sheet.height) * sheet.width + Math.floor((left + width * 0.99) * sheet.width)) * 4;
      const off = (colour: readonly number[]) => Math.hypot(...colour.map((channel, c) => channel - sheet.colour[i + c]));
      expect(off(metal)).toBeLessThan(off(field) / 2);
    });
  });
});
