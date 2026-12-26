import { describe, expect, it } from 'vitest';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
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
});
