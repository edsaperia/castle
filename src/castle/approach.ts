// The road up to the front gate, as plain data (docs/ENTRANCES.md): which way it bends, how it climbs, and where it has
// steps. It is laid over the land as it is, so it is worked out where the land is made.
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { entrancesOf, outOfFrame, wayOut } from './entrances';

export interface Approach {
  halfWidth: number;
  /** Its middle line in plan, from the gate's end outwards, with its height over the castle's ground. The places are one tread apart. */
  path: { at: Point; height: number }[];
  /** Whether each piece, from one place to the next, is a level tread with a step at its outer end. The others slope. */
  isStep: boolean[];
}

/** The land as the road finds it: its height over the castle's ground, and whether water stands there. */
export interface Lie { heightAt(x: number, y: number): number; isWet(x: number, y: number): boolean }

export const TREAD = 0.45;
/** No step is higher than this: the player can take 0.2. */
export const HIGHEST_STEP = 0.165;
/** A piece that climbs more than this is a step: a slope of 1 in 5. */
const STEEP = 0.09;
/** The road bends away to one side by up to this much, over this distance. */
const BENDS = [58, 48, 38, 28, 18, 8, 0].map((degrees) => (degrees * Math.PI) / 180);
const LONG = 15;
/** It is this near level over a few treads, however the land lies: heights are taken over so many places either way. */
const EVENED = 4;
/** What a bend is worth, against a unit of ground cut or filled at each place. */
const BEND_WORTH = 0.55;

const sum = (a: Point, b: Point, k = 1): Point => [a[0] + b[0] * k, a[1] + b[1] * k];

/** Places one tread apart along a curve from `from`, which leaves it along `heading` and comes to `to` along `arriving`. */
function curve(from: Point, heading: Point, to: Point, arriving: Point): Point[] {
  const pull = LONG * 0.36;
  const [b, c] = [sum(from, heading, pull), sum(to, arriving, -pull)];
  const at = (t: number): Point => [0, 1].map((k) => (1 - t) ** 3 * from[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t ** 2 * c[k] + t ** 3 * to[k]) as unknown as Point;
  const places = [from];
  let last = from;
  for (let i = 1; i <= 400; i++) {
    const next = at(i / 400);
    const gone = Math.hypot(next[0] - last[0], next[1] - last[1]);
    if (gone >= TREAD) places.push(last = next);
  }
  return places;
}

/** Heights along a road over land of these heights, that starts at `start` and never climbs faster than its steps can. */
export function grade(land: readonly number[], start: number): number[] {
  const heights: number[] = [];
  land.forEach((_, i) => {
    const near = land.slice(Math.max(0, i - EVENED), i + EVENED + 1);
    const wanted = near.reduce((all, one) => all + one, 0) / near.length;
    const before = heights[i - 1];
    // It leaves the gate level for two treads.
    heights.push(i < 3 ? start : Math.min(before + HIGHEST_STEP, Math.max(before - HIGHEST_STEP, wanted)));
  });
  return heights;
}

/** Which pieces are steps: where it is steep, in flights of three at least, and with no gap of one or two within a flight. */
export function flights(heights: readonly number[]): boolean[] {
  const isStep = heights.slice(1).map((height, i) => Math.abs(height - heights[i]) > STEEP);
  const fill = (value: boolean, most: number) => {
    for (let i = 0; i < isStep.length;) {
      let end = i;
      while (end < isStep.length && isStep[end] === isStep[i]) end++;
      if (isStep[i] !== value && end - i <= most && (value ? i > 0 && end < isStep.length : true)) isStep.fill(value, i, end);
      i = end;
    }
  };
  fill(true, 2);
  fill(false, 2);
  return isStep;
}

/** Makes the steps of each flight alike. */
function even(heights: number[], isStep: readonly boolean[]) {
  for (let i = 0; i < isStep.length;) {
    let end = i;
    while (end < isStep.length && isStep[end] === isStep[i]) end++;
    const [first, last] = [heights[i], heights[end]];
    if (isStep[i]) for (let k = i; k <= end; k++) heights[k] = first + ((last - first) * (k - i)) / (end - i);
    i = end;
  }
}

/** Lays the road to the front gate, or none before a plain one. */
export function layApproach(plan: FloorPlan, land: Lie): Approach | null {
  const [entrance] = entrancesOf(plan);
  if (entrance.kind === 'plain') return null;
  const { places, heading, height } = wayOut(plan);
  const from = places.at(-1)!;
  const { barbican } = entrance;
  let best: { cost: number; path: Approach['path'] } | undefined;
  for (const bend of BENDS) {
    for (const side of barbican ? [barbican.side] : bend === 0 ? [1] : [-1, 1]) {
      const towards: Point = [Math.sin(bend) * side, Math.cos(bend)];
      const to = sum(from, towards, LONG);
      // It winds: it comes to its foot bending back the other way a little.
      const turned = bend * 0.45;
      const line = curve(from, heading, to, [Math.sin(turned) * side, Math.cos(turned)]);
      const spots = line.map(([u, v]) => outOfFrame(entrance, u, v));
      const own = spots.map(([x, y]) => land.heightAt(x, y));
      const heights = grade(own, height);
      const moved = own.reduce((all, one, i) => all + (one - heights[i]) ** 2, 0) / own.length;
      const wet = spots.filter(([x, y]) => land.isWet(x, y)).length;
      const cost = moved + wet * 3 - bend * BEND_WORTH * (barbican ? 0.4 : 1);
      if (!best || cost < best.cost) best = { cost, path: spots.map((at, i) => ({ at, height: heights[i] })) };
    }
  }
  const heights = best!.path.map((one) => one.height);
  const isStep = flights(heights);
  even(heights, isStep);
  return { halfWidth: 0.95, path: best!.path.map(({ at }, i) => ({ at, height: heights[i] })), isStep };
}

/** How near a place is to the middle of the road, how high the road is there, and how many treads that is from the gate's end. */
export function onRoad({ path }: Approach, x: number, y: number): { away: number; height: number; along: number } {
  let best = { away: Infinity, height: 0, along: 0 };
  for (let i = 1; i < path.length; i++) {
    const [{ at: p, height: low }, { at: q, height: high }] = [path[i - 1], path[i]];
    const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
    const share = Math.min(1, Math.max(0, ((x - p[0]) * ex + (y - p[1]) * ey) / (ex * ex + ey * ey)));
    const away = Math.hypot(x - p[0] - ex * share, y - p[1] - ey * share);
    if (away < best.away) best = { away, height: low + (high - low) * share, along: i - 1 + share };
  }
  return best;
}
