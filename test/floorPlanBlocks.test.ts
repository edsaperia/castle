import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
import { DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { buildBlocks } from '../src/render/floorPlanBlocks';

describe('the floor plan as blocks', () => {
  it('has solid blocks on every floor, each between its own floor and the next, inside the footprint', () => {
    for (const recipe of [{}, { floors: 6, symmetry: 'mirror', pathsToTopRoom: 5 }, { symmetry: 'quarterTurn', pathsToTopRoom: 4, curtainWall: 'concentric' }, { floors: 6, walkways: 'many', cloisters: 1 }] as const) {
      const plan = createFloorPlan(recipe, 3);
      const blocks = buildBlocks(plan);
      expect(blocks).toHaveLength(plan.recipe.floors);
      blocks.forEach(({ under, highest }, i) => {
        for (const geometry of [under, highest]) {
          geometry.computeBoundingBox();
          const { min, max } = geometry.boundingBox!;
          expect(geometry.getAttribute('position').count).toBeGreaterThan(1000);
          // A storey is 2 high, and its floor slab hangs a little under it.
          expect(min.z).toBeGreaterThan(i * 2 - 0.2);
          expect(max.z).toBeLessThan(i * 2 + 2.01);
          for (const side of [min.x, min.y, max.x, max.y]) expect(Math.abs(side)).toBeLessThan(24);
        }
      });
    }
  });

  it('goes down as far as the castle does, with the floors of sunken halls and the shafts of light wells in the ground', () => {
    const plan = firstPlan({ ...DEMO_RECIPE, siteKind: 'valley', floorsBelow: 2 }, 1);
    const blocks = buildBlocks(plan);
    expect(blocks.map(({ floor }) => floor)).toEqual(Array.from({ length: plan.floors.length + 2 }, (_, i) => i - 1));
    const lowestOf = (floor: number) => { const { under } = blocks.find((one) => one.floor === floor)!; under.computeBoundingBox(); return under.boundingBox!.min.z; };
    expect([-1, 0].map((floor) => Math.round(lowestOf(floor) * 100) / 100)).toEqual([-4.12, -2.12]);
    // Half a storey down, and its slab under that.
    expect(plan.underground!.sunkenHalls.length).toBeGreaterThan(0);
    expect(lowestOf(1)).toBeCloseTo(-1.12, 5);
    // Over the middle of a light well there is nothing.
    const [{ at: [x, y] }] = plan.underground!.lightWells;
    const mesh = new THREE.Mesh(blocks.find(({ floor }) => floor === 1)!.under, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const down = (px: number, py: number) => new THREE.Raycaster(new THREE.Vector3(px, py, 1), new THREE.Vector3(0, 0, -1)).intersectObject(mesh).length;
    expect(down(x, y)).toBe(0);
    expect(down(x + 0.6 * Math.SQRT1_2, y + 0.6 * Math.SQRT1_2)).toBeGreaterThan(0);
  });
});
