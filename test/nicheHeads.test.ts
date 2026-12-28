// The house's animal in a spiral stair's niche (#213): its guard's head, carved in the round from his model file
// (src/castle/features/nicheHeads.ts), as large as goes in the niche.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HEAD_DEEP, headIn } from '../src/castle/features/nicheHeads';
import { HALF_WALL } from '../src/castle/measures';
import { readModel, type Model } from '../src/crew/storybook/readModel';
import { GUARD_MODELS } from '../src/guards/storybook/houses';
import type { HouseName } from '../src/houses';
import { NICHE_BACK } from '../src/nicheFitting';

const modelOf = (house: HouseName): Model => { const file = readFileSync(new URL(`../src/guards/storybook/${house}.glb`, import.meta.url)); return readModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer); };

describe.each(Object.keys(GUARD_MODELS) as HouseName[])('the head of %s in a niche', (house) => {
  it('stands on the niche\'s floor against its back, no larger than it, and out over the steps a hand\'s breadth at most', () => {
    const head = headIn(modelOf(house), house, { high: 0.26, wide: 0.4, deep: HEAD_DEEP });
    const box = new THREE.Box3().setFromBufferAttribute(head.getAttribute('position') as THREE.BufferAttribute);
    expect(box.min.y).toBeCloseTo(0, 6);
    expect(box.min.z).toBeCloseTo(0, 6);
    expect(box.max.y).toBeLessThan(0.26 + 1e-6);
    expect(box.max.x - box.min.x).toBeLessThan(0.4 + 1e-6);
    expect(box.max.x + box.min.x).toBeCloseTo(0, 6);
    // The niche is 0.065 deep: so far past the face of the wall, 20 cm.
    expect(box.max.z - (HALF_WALL - NICHE_BACK)).toBeLessThan(0.1 + 1e-6);
    // A head the size of a hand is lost in a niche, and one of thousands of triangles is too many for forty of them.
    expect(box.max.y).toBeGreaterThan(0.15);
    expect(head.getAttribute('position').count / 3).toBeLessThan(2000);
  });
});
