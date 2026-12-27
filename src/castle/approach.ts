// The road up to the front gate, as plain data (docs/ENTRANCES.md): which way it bends, how it climbs, and where it has
// steps. It is laid over the land as it is, so it is worked out where the land is made.
import { planCellsOf } from '../architecture/planCells';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { entrancesOf, inFrame, outOfFrame, wayOut } from './entrances';

export interface Approach {
  halfWidth: number;
  /** Its middle line in plan, from the gate's end outwards, with its height over the castle's ground. The places are one tread apart. */
  path: { at: Point; height: number }[];
  /** Whether each piece, from one place to the next, is a level tread with a step at its outer end. The others slope. */
  isStep: boolean[];
  /** The place in `path` where two posts stand, at the end of the road's first bend. */
  posts: number;
  /** The place in `path` where the player starts. */
  start: number;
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
/** And one to the side that the climbing tower is on, from which it is seen on the way in. */
const TOWARDS_TOWER = 0.4;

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

/** Which side of the front gate a castle's climbing tower is on, if it has one: 1 is the way `along` grows. */
function sideOfTower(plan: FloorPlan): number | undefined {
  if (!plan.climbingTower) return undefined;
  const cells = planCellsOf(plan.floors[0].cuts);
  const aside = plan.climbingTower.cells.reduce((all, id) => all + inFrame(entrancesOf(plan)[0], ...(cells.get(id)!.centre as [number, number]))[0], 0);
  return Math.sign(aside);
}

/** Lays the road to the front gate, or none before a plain one. */
export function layApproach(plan: FloorPlan, land: Lie): Approach | null {
  const [entrance] = entrancesOf(plan);
  if (entrance.kind === 'plain') return null;
  const { places, heading, height } = wayOut(plan);
  const from = places.at(-1)!;
  const { barbican } = entrance;
  const towerSide = sideOfTower(plan);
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
      const cost = moved + wet * 3 - bend * (BEND_WORTH * (barbican ? 0.4 : 1) + (side === towerSide ? TOWARDS_TOWER : 0));
      if (!best || cost < best.cost) best = { cost, path: spots.map((at, i) => ({ at, height: heights[i] })) };
    }
  }
  return finished(best!.path.map(({ at }) => at), best!.path.map((one) => one.height), best!.path.length - 1, best!.path.length - 1);
}

function finished(places: readonly Point[], heights: number[], posts: number, start: number): Approach {
  const isStep = flights(heights);
  even(heights, isStep);
  return { halfWidth: 0.95, path: places.map((at, i) => ({ at, height: heights[i] })), isStep, posts, start };
}

/** The land beyond the first bend: also whether the road may go somewhere at all, and the trees. */
export interface Country extends Lie { isOpen(x: number, y: number): boolean; trees: readonly Point[] }

/** The whole road is no longer than this: 40 seconds at the fast pace, less the way in from its end to the gate. */
export const LONGEST_ROAD = 52;
/** The player starts so many treads from its end, for it to go on behind them. */
const BEHIND_START = 6;
/** The way on is looked for on a net of places this far apart. */
const NET = 1.5;
/** And it goes on this far at least past its first bend, if it can. */
const SHORTEST = 18;
/** A wood is where this many trees stand within this distance. */
const WOOD = { trees: 9, within: 4.5 };
/** What each tree near its end is worth, in units of way. */
const DEEPER = 1.5;
/** Water and stone are kept this far off on every side, for the road to be rounded off without touching them. */
const AROUND = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]] as const;
/** No bend past the first is tighter than this, to its middle: the inner ends of its steps would meet. */
const SHARPEST = 3;
/** What each unit of climb costs, as units of way. */
const CLIMB_COSTS = 7;

/**
 * Carries a road on from its first bend, round what is steep or wet, into the nearest wood that it can reach in good time.
 * With no wood near enough it goes as far as it may.
 */
export function carryOn(first: Approach, { heightAt, isWet, isOpen, trees }: Country): Approach {
  const [from, before] = [first.path.at(-1)!.at, first.path.at(-6)!.at];
  const budget = LONGEST_ROAD - first.path.length * TREAD;
  const reach = Math.ceil(budget / NET);
  const across = 2 * reach + 1;
  const size = Math.hypot(from[0] - before[0], from[1] - before[1]);
  const heading: Point = [(from[0] - before[0]) / size, (from[1] - before[1]) / size];
  const placeOf = (i: number): Point => [from[0] + ((i % across) - reach) * NET, from[1] + (Math.floor(i / across) - reach) * NET];
  const height = new Float32Array(across * across).map((_, i) => heightAt(...(placeOf(i) as [number, number])));
  const isShut = Uint8Array.from(height, (_, i) => {
    const [x, y] = placeOf(i);
    const back = (x - from[0]) * heading[0] + (y - from[1]) * heading[1];
    // It never turns back at once, nor runs beside its own first bend.
    const isBack = back < 0.4 * Math.hypot(x - from[0], y - from[1]) - 0.1 && Math.hypot(x - from[0], y - from[1]) < 7;
    return isBack || AROUND.some(([dx, dy]) => isWet(x + dx, y + dy) || !isOpen(x + dx, y + dy)) || first.path.slice(0, -8).some(({ at }) => Math.hypot(at[0] - x, at[1] - y) < 4) ? 1 : 0;
  });
  const start = reach * across + reach;
  const [cost, way, cameFrom] = [new Float32Array(across * across).fill(Infinity), new Float32Array(across * across), new Int32Array(across * across).fill(-1)];
  cost[start] = 0;
  isShut[start] = 0;
  // Dijkstra's search, with the places waiting in buckets by their cost.
  const buckets: number[][] = [[start]];
  const done = new Uint8Array(across * across);
  for (let b = 0; b < buckets.length; b++) {
    for (const i of buckets[b] ?? []) {
      if (done[i]) continue;
      done[i] = 1;
      const [column, row] = [i % across, Math.floor(i / across)];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const [c, r] = [column + dx, row + dy];
          if (dx === 0 && dy === 0 || c < 0 || r < 0 || c >= across || r >= across) continue;
          const next = r * across + c;
          if (isShut[next] || done[next]) continue;
          const step = Math.hypot(dx, dy) * NET;
          const rise = Math.abs(height[next] - height[i]) / step;
          const total = cost[i] + step * (1 + CLIMB_COSTS * rise * rise * 4);
          if (total >= cost[next] || way[i] + step > budget) continue;
          [cost[next], way[next], cameFrom[next]] = [total, way[i] + step, i];
          (buckets[Math.max(b, Math.floor(total * 2))] ??= []).push(next);
        }
      }
    }
  }
  const nearby = trees.filter(([x, y]) => Math.hypot(x - from[0], y - from[1]) < budget + WOOD.within);
  let [best, least] = [start, Infinity];
  for (let i = 0; i < cost.length; i++) {
    if (!done[i] || way[i] < SHORTEST) continue;
    const [x, y] = placeOf(i);
    let near = 0;
    for (const [tx, ty] of nearby) if (Math.abs(tx - x) < WOOD.within && Math.abs(ty - y) < WOOD.within && Math.hypot(tx - x, ty - y) < WOOD.within) near++;
    // In a wood the nearest is best, or a little deeper where it is thicker, and otherwise the furthest, with what trees there are.
    const worth = near >= WOOD.trees ? cost[i] - DEEPER * near : 1000 + cost[i] - 2 * way[i] - 4 * near;
    if (worth < least) [best, least] = [i, worth];
  }
  if (best === start) return withDryStart(first, isWet);
  const net: Point[] = [];
  for (let i = best; i !== start; i = cameFrom[i]) net.push(placeOf(i));
  net.push(from);
  net.reverse();
  const places = [...first.path.map(({ at }) => at), ...smoothed(net, heading)];
  // As far on again as it was steep: heights are evened over the whole road at once.
  const heights = grade(places.map(([x, y]) => heightAt(x, y)), first.path[0].height);
  return finished(places, heights, first.path.length - 1, Math.max(first.path.length, places.length - 1 - BEHIND_START));
}

/** Water is kept this far from where the player starts, on every side. */
const DRY_START = 0.8;

/**
 * The road as it is, but with the player starting at the last place on it that is dry all round: a first bend with no way
 * on from it may run down into a lake, where the player would start in the water and be shut in by it.
 */
function withDryStart(road: Approach, isWet: Lie['isWet']): Approach {
  const isDry = ([x, y]: Point) => !isWet(x, y) && AROUND.every(([dx, dy]) => !isWet(x + (dx * DRY_START) / 2, y + (dy * DRY_START) / 2));
  let start = road.start;
  while (start > 0 && !isDry(road.path[start].at)) start--;
  return { ...road, start };
}

/** Places one tread apart along a net's corners, rounded off, that leave the first along `heading`. */
function smoothed(net: readonly Point[], heading: Point): Point[] {
  const mean = (at: number) => {
    const near = net.slice(Math.max(0, at - 2), at + 3);
    return [0, 1].map((k) => near.reduce((all, one) => all + one[k], 0) / near.length) as unknown as Point;
  };
  let line: Point[] = [net[0], sum(net[0], heading, 3), ...net.map((_, i) => mean(i)).filter((_, i) => i >= 5 && i % 3 === 2 && i < net.length - 2), net.at(-1)!];
  // Each corner is cut off, and what is left cut again.
  for (let round = 0; round < 4; round++) {
    line = [line[0], ...line.slice(1).flatMap((q, i) => { const p = line[i]; return [sum(p, sum(q, p, -1), 0.25), sum(p, sum(q, p, -1), 0.75)]; }), line.at(-1)!];
  }
  const places = treads(line);
  // Then what still turns too sharply is drawn in, a little at a time. The places before the first keep it leaving along `heading`.
  const held = [sum(net[0], heading, -TREAD), net[0]];
  const all = [...held, ...places];
  for (let round = 0; round < 400; round++) {
    let isRound = true;
    for (let i = held.length; i < all.length - 1; i++) {
      const [p, at, q] = [all[i - 1], all[i], all[i + 1]];
      const off: Point = [(p[0] + q[0]) / 2 - at[0], (p[1] + q[1]) / 2 - at[1]];
      // On a round bend a place lies this far outside the line between those either side of it.
      if (Math.hypot(...off) <= Math.hypot(q[0] - p[0], q[1] - p[1]) ** 2 / (8 * SHARPEST)) continue;
      isRound = false;
      all[i] = sum(at, off, 0.6);
    }
    if (isRound) break;
  }
  return treads(all.slice(1));
}

/** Places one tread apart along a line, without its first. */
function treads(line: readonly Point[]): Point[] {
  const places: Point[] = [];
  let [last, gone] = [line[0], 0];
  for (const next of line.slice(1)) {
    let left = Math.hypot(next[0] - last[0], next[1] - last[1]);
    while (gone + left >= TREAD) {
      const share = (TREAD - gone) / left;
      last = sum(last, sum(next, last, -1), share);
      left = Math.hypot(next[0] - last[0], next[1] - last[1]);
      gone = 0;
      places.push(last);
    }
    gone += left;
    last = next;
  }
  return places;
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
