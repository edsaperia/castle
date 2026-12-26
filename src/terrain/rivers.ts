import { waysDown, type CutChannel } from './channel';
import { drain, gatherFlow, NEIGHBOURS } from './drainage';
import { positionOf, type Heightfield } from './heightfield';
import type { CastleSite } from './site';

/** Land, in square units, that must drain through a point before there is a river there. */
const SPRING = 1500;
/** A river of this many times as much land is as large as they get. */
const LARGE = 13;
/** A hollow of this many points is sure to be a lake still when a way out has been cut for it. */
const SURE_LAKE = 120;

export interface Rivers {
  /** How deep the water is at each point of a river's bed; 0 elsewhere. It includes the parts that lie under lakes. */
  depth: Float32Array;
  /** How many points drain through each point. */
  flow: Float32Array;
}

/**
 * Finds where the water gathers and cuts a bed there. Rivers deepen as they grow, so a bed never goes uphill on
 * its way to a lake, to the sea or, without one, to the map's edge. Rain within `dryReach` of the site's middle feeds
 * no river: a site on a rock would have one pouring off its top. A channel already cut is left as it is, and the river
 * through it is a large one all the way from its spring.
 */
export function cutRivers(field: Heightfield, site: CastleSite, dryReach = 0, channel?: CutChannel): Rivers {
  const { size, spacing, heights } = field;
  const drainage = drain(field);
  const { levels, order } = drainage;
  const ways = waysDown(field, drainage);
  const fromSite = (i: number) => Math.hypot(positionOf(field, i % size) - site.x, positionOf(field, Math.floor(i / size)) - site.y);
  const rain = heights.map((_, i) => (fromSite(i) < dryReach ? 0 : 1));
  if (channel) rain[channel.spring] += (LARGE * SPRING) / spacing ** 2;
  const flow = gatherFlow(order, ways, rain);
  const depth = new Float32Array(size * size);
  const isInChannel = (i: number) => channel !== undefined && channel.depth[i] >= 0;
  const bed = heights.slice();
  // Cuts a bed `below` the ground at a point, or, where a hollow is to be filled, below its water: under a lake
  // only the shallows are cut, enough to let the water out.
  const cut = (i: number, ground: number, below: number, water: number) => {
    if (isInChannel(i)) return;
    bed[i] = Math.min(bed[i], ground - below);
    depth[i] = Math.max(depth[i], water);
  };
  const isOnSite = (i: number) => fromSite(i) <= site.radius + 3;

  // Beside a channel the site is low, and a brook could come down to it only to stop: one that would cross it is left
  // out, as far up as the last lake.
  const isLost = new Uint8Array(size * size);
  if (channel) {
    const isLake = largeHollows(field, levels);
    for (const i of order) {
      if (isInChannel(i)) continue;
      if (isOnSite(i) || (!isLake[i] && ways[i] >= 0 && isLost[ways[i]])) isLost[i] = 1;
    }
  }

  for (let i = 0; i < flow.length; i++) {
    const next = ways[i];
    const land = flow[i] * spacing * spacing;
    if (land < SPRING || next < 0 || isOnSite(i) || isOnSite(next) || isLost[i]) continue;
    const strength = Math.min(1, (land / SPRING - 1) / (LARGE - 1));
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
      if (depth[i] > 0 || isInChannel(i)) continue;
      for (let n = 0; n < 8; n++) {
        const beside = i + NEIGHBOURS[n][1] * size + NEIGHBOURS[n][0];
        if (depth[beside] === 0) continue;
        const bank = bed[beside] + depth[beside] + 0.25 + (n < 4 ? 0 : 0.2);
        heights[i] = Math.min(heights[i], heights[i] * 0.5 + bank * 0.5);
      }
    }
  }
  for (let i = 0; i < bed.length; i++) if (depth[i] > 0) heights[i] = bed[i];
  channel?.depth.forEach((water, i) => { if (water >= 0) depth[i] = water; });
  return { depth, flow };
}

/** Marks the points of every hollow that is sure to hold a lake. Smaller ones may be filled with soil. */
function largeHollows({ size, heights }: Heightfield, levels: Float32Array): Uint8Array {
  const marks = new Uint8Array(size * size);
  const seen = new Uint8Array(size * size);
  const isUnder = (i: number) => levels[i] > heights[i];
  for (let first = 0; first < seen.length; first++) {
    if (seen[first] || !isUnder(first)) continue;
    const members = [first];
    seen[first] = 1;
    for (const i of members) {
      const column = i % size;
      const row = (i - column) / size;
      for (const [dc, dr] of NEIGHBOURS) {
        const [c, r] = [column + dc, row + dr];
        const next = r * size + c;
        if (c < 0 || r < 0 || c >= size || r >= size || seen[next] || !isUnder(next)) continue;
        seen[next] = 1;
        members.push(next);
      }
    }
    if (members.length >= SURE_LAKE) for (const i of members) marks[i] = 1;
  }
  return marks;
}
