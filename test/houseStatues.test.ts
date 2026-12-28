// The houses' own animals in stone (docs/GARDENS.md, *A house's statues*): carved from their guards' model files, on the plinths of the garden's large statues.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { findOf } from '../src/castle/features/houseStatues';
import type { GardenPiece } from '../src/castle/garden';
import { settle } from '../src/castle/wish';
import { readModel, type Model } from '../src/crew/storybook/readModel';
import { OF_THE_HOUSE, PLINTH_SHARE } from '../src/gardenFitting';
import { GUARD_MODELS } from '../src/guards/storybook/houses';
import { HOUSE_NAMES, isInStone, type HouseName } from '../src/houses';
import { atHisHabit, carvedGuard, proud, weathered } from '../src/props/carved';
import { gardenShapes } from '../src/props/garden';

const HOUSES = Object.keys(GUARD_MODELS) as HouseName[];
const modelOf = (house: HouseName): Model => { const file = readFileSync(new URL(`../src/guards/storybook/${house}.glb`, import.meta.url)); return readModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer); };
const boxOf = (...shapes: THREE.BufferGeometry[]) => shapes.reduce((box, shape) => box.union(new THREE.Box3().setFromBufferAttribute(shape.getAttribute('position') as THREE.BufferAttribute)), new THREE.Box3());

it('every house whose guards have a model file has its animal in stone, and no other', () => {
  expect(HOUSE_NAMES.filter(isInStone)).toEqual(HOUSE_NAMES.filter((house) => HOUSES.includes(house)));
  expect(isInStone('none')).toBe(false);
});

describe.each(HOUSES)('the statue of %s', (house) => {
  let model: Model;
  beforeAll(() => { model = modelOf(house); });

  it('stands on its feet with its head on its body, and has nothing thin in its paws', () => {
    const { body, head } = carvedGuard(model, proud(house));
    const [low, high] = [boxOf(body), boxOf(head)];
    expect(low.min.y).toBeCloseTo(0, 1);
    expect(high.min.y).toBeLessThan(low.max.y);
    expect(high.max.y).toBeGreaterThan(low.max.y);
    const own = boxOf(body, head);
    // His halberd is of his body's file, and is left out.
    for (const thing of ['halberd', 'lantern']) expect(carvedGuard(model, { ...proud(house), keeps: [thing] }).body.getAttribute('position').count).toBeGreaterThan(body.getAttribute('position').count);
    expect(own.max.x - own.min.x).toBeLessThan(own.max.y * 0.7);
    // Few enough for a phone.
    expect((body.getAttribute('position').count + head.getAttribute('position').count) / 3).toBeLessThan(3600);
  });
  it('is weathered the same each time, and mossier in autumn than in summer', () => {
    const green = (season: 'summer' | 'autumn') => { const colours = weathered(carvedGuard(model, atHisHabit).head, season, 1).getAttribute('color').array; let sum = 0; for (let i = 0; i < colours.length; i += 3) sum += colours[i + 1] - colours[i + 2]; return sum; };
    expect(green('autumn')).toBe(green('autumn'));
    expect(green('autumn')).toBeGreaterThan(green('summer'));
  });
});

describe('the large statues of Foxhall 3', () => {
  let dressed: DressedCastle;
  beforeAll(() => { dressed = dressCastle(planFor(settle(castleNamed('foxhall')!.recipe, 3), 3, true).plan); }, 60_000);

  it('are of its house, each a plinth for him to stand on', () => {
    const statues = dressed.garden.pieces.filter(({ model }) => model.kind === 'Statue');
    expect(statues.length).toBeGreaterThan(1);
    for (const { model } of statues) {
      expect(model.design).toBe(OF_THE_HOUSE);
      expect(boxOf(...gardenShapes(model).values()).max.y).toBeCloseTo(model.height * PLINTH_SHARE);
    }
  });
  it('are one at his habit and the rest proud', () => {
    const [near, wide, last] = [0.6, 0.72, 0.6].map((width) => ({ model: { width } }) as GardenPiece);
    expect([findOf([near, wide, last], []), findOf([near, last], []), findOf([near], [wide]), findOf([], [])]).toEqual([wide, last, wide, undefined]);
  });
});
