import { drain, gatherFlow, NEIGHBOURS, type Drainage } from './drainage';
import { positionOf, valueAt, type Heightfield } from './heightfield';
import { smoothstep } from './noise';
import { FURTHEST, SITE_RADIUS, levelSite, type CastleSite, type Place } from './site';

/** The two kinds of site with water running through: level with its banks, or far down between cliffs. */
export type ChannelKind = 'river' | 'gorge';

/** The straight stretch of river or gorge that runs through a castle site, right across it and through its middle. */
export interface Channel {
  /** The way the water runs, on the map, in radians. */
  angle: number;
  /** Half its width at the top: the ground is level outside it. */
  halfWidth: number;
  /** The height of the water, and of the bed under it, as they pass the middle. */
  water: number;
  bed: number;
}

/** Half the width at the top. Both are a little under five of the castle's cells across. */
const HALF_WIDTH = 4.2;
/** How far the ground stands above the water. */
export const BANK: Record<ChannelKind, number> = { river: 1, gorge: 8 };
/** The rise over run of the sides. */
const STEEPNESS: Record<ChannelKind, number> = { river: 1.6, gorge: 4 };
/** How far below the land's own water level the water runs, and its bed: as `cutRivers` makes them for a large river. */
export const LARGE_RIVER = { below: 1.8, water: 1.05 };
/** The channel is straight this far out from the site's middle, and joins the river's own bed at the second distance. */
const STRAIGHT = SITE_RADIUS + 4;
const JOIN = SITE_RADIUS + 26;
/** Half the width where it joins the river. */
const OWN_HALF_WIDTH = 1.6;
/** How far the raised ground takes to run out into the land around. */
const APRON = 26;

/** Land, in square units, that drains through the river chosen, at the least, where there is one. */
const WANTED_LAND = 3000;

/** What `cutRivers` needs to know of a channel that is there already. */
export interface CutChannel {
  /** How deep the water is at each point of the channel; -1 outside it. */
  depth: Float32Array;
  /** The point where its river springs, or comes in over the map's edge. */
  spring: number;
}

/** The way water takes from each point: down the steepest slope or, across a hollow, the way out. -1 at the outlets. */
export function waysDown({ size }: Heightfield, { levels, outlet }: Drainage): Int32Array {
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
  return ways;
}

/** The point upstream of each: of those that drain into it, the one with the most water. -1 at a spring. */
function waysUp(ways: Int32Array, flow: Float32Array): Int32Array {
  const up = new Int32Array(ways.length).fill(-1);
  ways.forEach((next, i) => { if (next >= 0 && (up[next] < 0 || flow[i] > flow[up[next]])) up[next] = i; });
  return up;
}

/** Follows a river from a point until it is `JOIN` away for good, or null if it ends or turns about too long before that. */
function follow(from: number, ways: Int32Array, distance: (i: number) => number): number | null {
  let at = from;
  for (let steps = 0; steps < 200; steps++) {
    at = ways[at];
    if (at < 0) return null;
    if (distance(at) >= JOIN) return at;
  }
  return null;
}

const direction = (from: Place, to: Place): Place => {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
};

interface Reach { middle: number; from: number; to: number }

/** The stretch of river near the map's middle that runs straightest through the most level land. */
function chooseReach(field: Heightfield, { levels }: Drainage, ways: Int32Array, flow: Float32Array): Reach | null {
  const { size, spacing } = field;
  const place = (i: number): Place => ({ x: positionOf(field, i % size), y: positionOf(field, Math.floor(i / size)) });
  const up = waysUp(ways, flow);
  let best: { reach: Reach; score: number } | null = null;
  for (let i = 0; i < flow.length; i++) {
    const here = place(i);
    const away = Math.hypot(here.x, here.y);
    // Without a large river the best brook will do.
    const land = flow[i] * spacing * spacing;
    if (away > FURTHEST || land < WANTED_LAND / 6) continue;
    const distance = (other: number) => { const there = place(other); return Math.hypot(there.x - here.x, there.y - here.y); };
    const [from, to] = [follow(i, up, distance), follow(i, ways, distance)];
    if (from === null || to === null) continue;
    const [into, out] = [direction(place(from), here), direction(here, place(to))];
    const straight = into.x * out.x + into.y * out.y;
    let rough = 0;
    for (let k = 0; k < 24; k++) {
      const [angle, r] = [k * 2.4, SITE_RADIUS * Math.sqrt((k + 0.5) / 24)];
      rough += Math.abs(valueAt(field, levels, here.x + r * Math.cos(angle), here.y + r * Math.sin(angle)) - levels[i]) / 24;
    }
    // Where water stands in a hollow it is a lake, not a river.
    const standing = [from, i, to].filter((point) => levels[point] > field.heights[point]).length;
    const score = 30 * straight - 8 * standing - 1.2 * rough - 1.5 * (levels[from] - levels[to]) - 0.05 * away - 20 * Math.max(0, 1 - land / WANTED_LAND);
    if (!best || score > best.score) best = { reach: { middle: i, from, to }, score };
  }
  return best && best.reach;
}

/** Points along the channel's middle line, half a unit apart or less, with how high the land's own water stands at each. */
function layCourse(start: Place, end: Place, site: Place, along: Place, [first, middle, last]: number[]) {
  const course: { x: number; y: number; level: number; halfWidth: number }[] = [];
  const steps = 80;
  const straight = (t: number): Place => ({ x: site.x + along.x * t, y: site.y + along.y * t });
  const bend = (from: Place, to: Place, out: boolean) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    for (let k = 0; k <= steps; k++) {
      const s = k / steps;
      // A Bézier curve with one handle: it leaves the straight stretch without a corner.
      const corner = out ? { x: from.x + along.x * length * 0.5, y: from.y + along.y * length * 0.5 } : { x: to.x - along.x * length * 0.5, y: to.y - along.y * length * 0.5 };
      const [p, q, r] = [(1 - s) ** 2, 2 * s * (1 - s), s * s];
      const near = out ? 1 - s : s;
      course.push({
        x: from.x * p + corner.x * q + to.x * r, y: from.y * p + corner.y * q + to.y * r,
        level: out ? middle + (last - middle) * s : first + (middle - first) * s,
        halfWidth: OWN_HALF_WIDTH + (HALF_WIDTH - OWN_HALF_WIDTH) * smoothstep(0, 0.8, near),
      });
    }
  };
  bend(start, straight(-STRAIGHT), false);
  for (let t = -STRAIGHT; t <= STRAIGHT; t += 0.5) course.push({ ...straight(t), level: middle, halfWidth: HALF_WIDTH });
  bend(straight(STRAIGHT), end, true);
  return course;
}

/**
 * Makes a site with a river or a gorge through its middle. It takes a stretch of the map's own river, so the water
 * comes in from the land on one side and runs on down the other, and straightens and widens it. The land beside it is
 * levelled: at the water's edge for a river, and high above it for a gorge.
 */
export function makeChannelSite(field: Heightfield, kind: ChannelKind): { site: CastleSite; cut: CutChannel } {
  const { size, heights } = field;
  const drainage = drain(field);
  const ways = waysDown(field, drainage);
  const flow = gatherFlow(drainage.order, ways);
  const reach = chooseReach(field, drainage, ways, flow);
  if (!reach) throw new Error('This land has no river near its middle.');
  const place = (i: number): Place => ({ x: positionOf(field, i % size), y: positionOf(field, Math.floor(i / size)) });
  const [start, end] = [place(reach.from), place(reach.to)];
  const along = direction(start, end);
  // The middle of the way between its ends lies nearer to a straight line than the river itself, which bends.
  const river = place(reach.middle);
  const middle = { x: (river.x + (start.x + end.x) / 2) / 2, y: (river.y + (start.y + end.y) / 2) / 2 };
  const { levels } = drainage;
  const stands = [reach.from, reach.middle, reach.to].map((i) => levels[i]);
  const surface = LARGE_RIVER.water - LARGE_RIVER.below;

  const ground = stands[1] + surface + BANK[kind];
  const site = levelSite(field, middle, meanAround(field, middle), ground, APRON);
  const course = layCourse(start, end, middle, along, stands);

  const depth = new Float32Array(size * size).fill(-1);
  const furthest = JOIN + 14;
  for (let i = 0; i < heights.length; i++) {
    const { x, y } = place(i);
    if (Math.abs(x - middle.x) > furthest || Math.abs(y - middle.y) > furthest) continue;
    let nearest = { squared: Infinity, at: course[0] };
    for (const at of course) {
      const squared = (at.x - x) ** 2 + (at.y - y) ** 2;
      if (squared < nearest.squared) nearest = { squared, at };
    }
    const { level, halfWidth } = nearest.at;
    const from = Math.sqrt(nearest.squared);
    const [bed, water] = [level - LARGE_RIVER.below, level + surface];
    // How high the sides would reach if they went on up from the bed for ever, coming out at the top `halfWidth` away.
    const high = Math.max(0.5, BANK[kind] + LARGE_RIVER.water);
    const run = Math.min(halfWidth - 1.2, high / STEEPNESS[kind]);
    const side = bed + Math.max(0, from - (halfWidth - run)) * (high / run);
    if (side < water) {
      heights[i] = side;
      depth[i] = water - side;
    } else {
      // A low bank keeps the water in where the land beside it is lower.
      heights[i] = Math.max(Math.min(heights[i], side), Math.min(side, water + 0.3 - Math.max(0, from - halfWidth - 1.5) * 0.4));
    }
  }
  // Where the river itself springs, or comes in over the edge.
  const up = waysUp(ways, flow);
  let spring = reach.from;
  while (up[spring] >= 0 && flow[up[spring]] * field.spacing ** 2 > WANTED_LAND / 6) spring = up[spring];
  const channel: Channel = { angle: Math.atan2(along.y, along.x), halfWidth: HALF_WIDTH, water: stands[1] + surface, bed: stands[1] - LARGE_RIVER.below };
  return { site: { ...site, channel }, cut: { depth, spring } };
}

function meanAround(field: Heightfield, { x, y }: Place): number {
  let [sum, count] = [0, 0];
  for (let dx = -SITE_RADIUS; dx <= SITE_RADIUS; dx += 3) {
    for (let dy = -SITE_RADIUS; dy <= SITE_RADIUS; dy += 3) {
      if (Math.hypot(dx, dy) > SITE_RADIUS) continue;
      sum += valueAt(field, field.heights, x + dx, y + dy);
      count++;
    }
  }
  return sum / count;
}
