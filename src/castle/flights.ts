// The flights of an open stairwell: broad steps along two sides of it with a level corner between, each storey, and the
// landings and balustrades that go with them.
import { direction, leftOf } from '../architecture/plan';
import type { Point } from '../grid/grid';
import { FLOOR, HALF_WALL, PARAPET } from './measures';
import type { MeshMaker, Place } from './meshData';

/** A tilted square's half side. */
export const HALF_CELL = (Math.SQRT2 * (1 + Math.SQRT2)) / 4;
/** The stone under a step or a landing. */
const DEEP = 0.16;
/** Steps on each side; a flight goes along two. */
const STEPS = 10;
const RAIL = { half: 0.045, high: 0.07, baluster: 0.024, apart: 0.19 };

/** A row of balusters under a rail, from one place to another, sloping between them if they differ in height. */
export function balustrade(maker: MeshMaker, from: Place, to: Place) {
  const [p, q]: [Point, Point] = [[from[0], from[1]], [to[0], to[1]]];
  const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const [d, n] = [direction(p, q), leftOf(direction(p, q))];
  const slope = (to[2] - from[2]) / length;
  const at = (s: number, side: number, up: number): Place => [p[0] + d[0] * s + n[0] * side, p[1] + d[1] * s + n[1] * side, from[2] + slope * s + up];
  /** A bar along the whole of it, seen all round. */
  const rail = (half: number, low: number, high: number) => {
    maker.face('Carved stone', [at(length, half, low), at(0, half, low), at(0, half, high), at(length, half, high)]);
    maker.face('Carved stone', [at(0, -half, low), at(length, -half, low), at(length, -half, high), at(0, -half, high)]);
    maker.face('Carved stone', [at(0, -half, high), at(length, -half, high), at(length, half, high), at(0, half, high)]);
    maker.face('Carved stone', [at(0, half, low), at(length, half, low), at(length, -half, low), at(0, -half, low)]);
    maker.face('Carved stone', [at(0, half, low), at(0, -half, low), at(0, -half, high), at(0, half, high)]);
    maker.face('Carved stone', [at(length, -half, low), at(length, half, low), at(length, half, high), at(length, -half, high)]);
  };
  rail(RAIL.half, PARAPET - RAIL.high, PARAPET);
  rail(RAIL.half, 0, 0.05);
  const count = Math.max(1, Math.round(length / RAIL.apart) - 1);
  const thick = RAIL.baluster;
  for (let i = 1; i <= count; i++) {
    const s = (length * i) / (count + 1);
    // On its corner, as a square seen from the side is the thinner.
    const corners = [[-thick, 0], [0, -thick], [thick, 0], [0, thick]] as const;
    corners.forEach(([a, b], k) => {
      const [e, f] = corners[(k + 1) % 4];
      maker.face('Carved stone', [at(s + a, b, 0.05), at(s + e, f, 0.05), at(s + e, f, PARAPET - RAIL.high), at(s + a, b, PARAPET - RAIL.high)]);
    });
  }
}

/** Where a balustrade stands on a square cell's side towards `out`, from its middle. */
const EDGE = HALF_CELL - 0.06;

/**
 * One storey's climb, over three square cells round a corner, from the floor at `base` to the next. The middle of the
 * stairwell is on the side of the corner that both runs are nearest. `isInOpen` is for one with no walls to hold it.
 */
export function openFlight(maker: MeshMaker, [first, corner, last]: readonly [Point, Point, Point], middle: Point, base: number, isInOpen: boolean) {
  const run = (centre: Point, way: Point, low: number) => {
    // Towards the middle, and away from it.
    const left = leftOf(way);
    const inner = (middle[0] - centre[0]) * left[0] + (middle[1] - centre[1]) * left[1] > 0 ? 1 : -1;
    const outer = -inner * (isInOpen ? HALF_CELL : HALF_CELL - HALF_WALL);
    const [near, far] = inner > 0 ? [outer, HALF_CELL] : [-HALF_CELL, outer];
    const at = (s: number, side: number, z: number): Place => [centre[0] + way[0] * s + left[0] * side, centre[1] + way[1] * s + left[1] * side, z];
    const rise = FLOOR / 2;
    const tread = (2 * HALF_CELL) / STEPS;
    for (let i = 0; i < STEPS; i++) {
      const [s, t] = [-HALF_CELL + i * tread, -HALF_CELL + (i + 1) * tread];
      const [below, top] = [low + (i * rise) / STEPS, low + ((i + 1) * rise) / STEPS];
      maker.face('Carved stone', [at(s, far, below), at(s, near, below), at(s, near, top), at(s, far, top)]);
      maker.face('Carved stone', [at(s, far, top), at(s, near, top), at(t, near, top), at(t, far, top)]);
      const foot = (z: number) => z - DEEP;
      // Its two ends, down to the slope beneath.
      maker.face('Carved stone', [at(t, far, foot(top)), at(s, far, foot(below)), at(s, far, top), at(t, far, top)]);
      maker.face('Carved stone', [at(s, near, foot(below)), at(t, near, foot(top)), at(t, near, top), at(s, near, top)]);
    }
    maker.face('Carved stone', [at(-HALF_CELL, near, low - DEEP), at(-HALF_CELL, far, low - DEEP), at(HALF_CELL, far, low + rise - DEEP), at(HALF_CELL, near, low + rise - DEEP)]);
    // On the noses of the steps.
    const step = rise / STEPS;
    for (const side of isInOpen ? [-1, 1] : [inner]) balustrade(maker, at(-HALF_CELL, side * EDGE, low + step / 2), at(HALF_CELL, side * EDGE, low + rise + step / 2));
  };
  run(first, direction(first, corner), base);
  const halfWay = base + FLOOR / 2;
  slab(maker, corner, direction(first, corner), halfWay);
  run(last, direction(corner, last), halfWay);
  if (!isInOpen) return;
  // The corner's two outer sides.
  const [on, aside] = [direction(first, corner), direction(last, corner)];
  for (const out of [on, aside]) guardSide(maker, corner, out, halfWay);
}

/** A balustrade along one side of a square cell, the side towards `out`. */
export function guardSide(maker: MeshMaker, [x, y]: Point, out: Point, height: number) {
  const n = leftOf(out);
  const at = (side: number): Place => [x + out[0] * EDGE + n[0] * side, y + out[1] * EDGE + n[1] * side, height];
  balustrade(maker, at(-HALF_CELL), at(HALF_CELL));
}

/** A level square of stone over a whole cell, with its top at `height`. Walls round it cover its edges. */
export function slab(maker: MeshMaker, centre: Point, way: Point, height: number) {
  const n = leftOf(way);
  const half = HALF_CELL;
  const corners = [[-half, -half], [half, -half], [half, half], [-half, half]].map(([s, t]): Point => [centre[0] + way[0] * s + n[0] * t, centre[1] + way[1] * s + n[1] * t]);
  maker.face('Flagstone floor', corners.map(([x, y]): Place => [x, y, height]));
  maker.face('Carved stone', corners.map(([x, y]): Place => [x, y, height - DEEP]).reverse());
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % 4];
    maker.face('Carved stone', [[...p, height - DEEP], [...q, height - DEEP], [...q, height], [...p, height]]);
  });
}
