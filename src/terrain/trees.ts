import type { Rng } from '../rng';
import { heightAt, positionOf, valueAt, type Heightfield } from './heightfield';
import { smoothstep, type Noise } from './noise';
import type { CastleSite } from './site';

export interface Tree {
  x: number;
  y: number;
  /** The height of the ground under it. */
  ground: number;
  /** From its foot to its tip. */
  height: number;
}

/** Trees grow on no slope steeper than this, in rise over run. */
export const STEEPEST_FOR_TREES = 0.8;
/** One place is tried in each square of this side. */
const TREE_GAP = 1.9;

/** No tree grows within this height of the sea: that is the beach. */
const SALT = 1.5;

export interface TreeGround {
  field: Heightfield;
  slope: Float32Array;
  moisture: Float32Array;
  snow: Float32Array;
  isWater: (i: number) => boolean;
  treeLine: number;
  site: CastleSite;
}

export function plantTrees({ field, slope, moisture, snow, isWater, treeLine, site }: TreeGround, noise: Noise, rng: Rng): Tree[] {
  const { size, spacing, heights, seaLevel = -Infinity } = field;
  const canGrow = (i: number) =>
    !isWater(i) && snow[i] === 0 && slope[i] <= STEEPEST_FOR_TREES && heights[i] <= treeLine && heights[i] > seaLevel + SALT;
  const trees: Tree[] = [];
  const start = positionOf(field, 0);
  const across = Math.floor(((size - 1) * spacing) / TREE_GAP);
  for (let v = 0; v < across; v++) {
    for (let u = 0; u < across; u++) {
      const x = start + (u + rng()) * TREE_GAP;
      const y = start + (v + rng()) * TREE_GAP;
      const chance = rng();
      const growth = rng();
      if (Math.hypot(x - site.x, y - site.y) < site.radius + 4) continue;
      const i = Math.floor((y - start) / spacing) * size + Math.floor((x - start) / spacing);
      // All four points around it, so that no tree leans over water or snow.
      if (!canGrow(i) || !canGrow(i + 1) || !canGrow(i + size) || !canGrow(i + size + 1)) continue;
      const ground = heightAt(field, x, y);
      const damp = valueAt(field, moisture, x, y);
      const high = 1 - smoothstep(treeLine * 0.6, treeLine, ground);
      const steep = 1 - smoothstep(STEEPEST_FOR_TREES * 0.55, STEEPEST_FOR_TREES, slope[i]);
      // Woods and clearings: damp ground is wooded, and the noise moves the woods' edges about.
      const wood = smoothstep(0.38, 0.68, damp + noise(x * 0.022, y * 0.022) * 0.45 + noise(x * 0.09, y * 0.09) * 0.12);
      if (chance > (wood * 0.9 + 0.012) * high * steep) continue;
      trees.push({ x, y, ground, height: (2.2 + growth * 1.9) * (0.65 + 0.35 * high) });
    }
  }
  return trees;
}
