import { drain, gatherFlow, NEIGHBOURS } from './drainage';
import { positionOf, type Heightfield } from './heightfield';
import type { CastleSite } from './site';

/** Land, in square units, that must drain through a point before there is a river there. */
const SPRING = 1500;

export interface Rivers {
  /** How deep the water is at each point of a river's bed; 0 elsewhere. It includes the parts that lie under lakes. */
  depth: Float32Array;
  /** How many points drain through each point. */
  flow: Float32Array;
}

/**
 * Finds where the water gathers and cuts a bed there. Rivers deepen as they grow, so a bed never goes uphill on
 * its way to a lake, to the sea or, without one, to the map's edge. Rain within `dryReach` of the site's middle feeds
 * no river: a site on a rock would have one pouring off its top.
 */
export function cutRivers(field: Heightfield, site: CastleSite, dryReach = 0): Rivers {
  const { size, spacing, heights } = field;
  const { levels, order, outlet } = drain(field);
  // On a slope, water takes the steepest way down; across a hollow, the way out.
  const ways = outlet.slice();
  for (let i = 0; i < ways.length; i++) {
    if (ways[i] < 0) continue;
    let steepest = 0;
    for (let n = 0; n < 8; n++) {
      const next = i + NEIGHBOURS[n][1] * size + NEIGHBOURS[n][0];
      const drop = (levels[i] - levels[next]) * (n < 4 ? 1 : Math.SQRT1_2);
      if (drop > steepest) {
        steepest = drop;
        ways[i] = next;
      }
    }
  }
  const fromSite = (i: number) => Math.hypot(positionOf(field, i % size) - site.x, positionOf(field, Math.floor(i / size)) - site.y);
  const flow = gatherFlow(order, ways, heights.map((_, i) => (fromSite(i) < dryReach ? 0 : 1)));
  const depth = new Float32Array(size * size);
  const bed = heights.slice();
  // Cuts a bed `below` the ground at a point, or, where a hollow is to be filled, below its water: under a lake
  // only the shallows are cut, enough to let the water out.
  const cut = (i: number, ground: number, below: number, water: number) => {
    bed[i] = Math.min(bed[i], ground - below);
    depth[i] = Math.max(depth[i], water);
  };
  const isOnSite = (i: number) => fromSite(i) <= site.radius + 3;

  for (let i = 0; i < flow.length; i++) {
    const next = ways[i];
    const land = flow[i] * spacing * spacing;
    if (land < SPRING || next < 0 || isOnSite(i) || isOnSite(next)) continue;
    const strength = Math.min(1, (land / SPRING - 1) / 12);
    const below = 0.9 + 0.9 * strength;
    const water = 0.45 + 0.6 * strength;
    cut(i, levels[i], below, water);
    const column = i % size;
    const row = (i - column) / size;
    const nextColumn = next % size;
    const nextRow = (next - nextColumn) / size;
    if (column !== nextColumn && row !== nextRow) {
      // A diagonal step takes the lower corner with it, so that the river is never broken between points.
      const corners = [row * size + nextColumn, nextRow * size + column];
      const corner = heights[corners[0]] <= heights[corners[1]] ? corners[0] : corners[1];
      cut(corner, (levels[i] + levels[next]) / 2, below, water);
    }
    if (strength > 0.5) {
      // A large river is wider.
      for (const beside of [i + 1, i + size]) cut(beside, levels[i], below, water);
    }
  }
  // Banks slope down to the water.
  for (let row = 1; row < size - 1; row++) {
    for (let column = 1; column < size - 1; column++) {
      const i = row * size + column;
      if (depth[i] > 0) continue;
      for (let n = 0; n < 8; n++) {
        const beside = i + NEIGHBOURS[n][1] * size + NEIGHBOURS[n][0];
        if (depth[beside] === 0) continue;
        const bank = bed[beside] + depth[beside] + 0.25 + (n < 4 ? 0 : 0.2);
        heights[i] = Math.min(heights[i], heights[i] * 0.5 + bank * 0.5);
      }
    }
  }
  for (let i = 0; i < bed.length; i++) if (depth[i] > 0) heights[i] = bed[i];
  return { depth, flow };
}
