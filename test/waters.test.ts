import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { watersIn } from '../src/castle/waters';
import { terrainFor } from '../src/castle/createCastle';
import { positionOf } from '../src/terrain/heightfield';
import type { SiteKind } from '../src/recipe/recipe';

const still = new THREE.Matrix4();

describe('the water near a castle', () => {
  const at = (siteKind: SiteKind) => {
    const terrain = terrainFor({ siteKind } as never, 5);
    return { terrain, waters: watersIn(terrain, still) };
  };

  it('is a river through a river site, on its surface, a place each few metres', () => {
    const { terrain: { field, riverDepth }, waters } = at('river');
    expect(waters.river.length).toBeGreaterThan(20);
    expect(waters.river.length).toBeLessThan(2500);
    // It runs through the middle, near enough to be heard from it.
    expect(Math.min(...waters.river.map(({ x, z }) => Math.hypot(x, z)))).toBeLessThan(8);
    const column = (value: number) => Math.round((value - positionOf(field, 0)) / field.spacing);
    for (const { x, y, z } of waters.river) {
      const i = column(-z) * field.size + column(x);
      expect(riverDepth[i]).toBeGreaterThan(0);
      expect(y).toBeCloseTo(field.heights[i] + riverDepth[i], 4);
    }
  });

  it('is the sea off a coast, and only the sea is', () => {
    expect(at('coast').waters.sea.length).toBeGreaterThan(5);
    expect(at('river').waters.sea).toEqual([]);
  });

  it('is still in a moat, which is murky, and turned with the plan', () => {
    const { terrain } = at('river');
    const murk = Float32Array.from(terrain.riverDepth, (depth) => depth * 5);
    const waters = watersIn({ ...terrain, murk }, still);
    expect(waters.river).toEqual([]);
    expect(waters.still.length).toBeGreaterThan(20);
    const turned = watersIn(terrain, new THREE.Matrix4().makeRotationY(Math.PI / 2));
    const [a, b] = [turned.river[0], watersIn(terrain, still).river[0]];
    expect(a.x).toBeCloseTo(b.z, 4);
    expect(a.z).toBeCloseTo(-b.x, 4);
  });
});
