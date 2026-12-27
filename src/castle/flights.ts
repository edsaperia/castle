// The flights of an open stairwell: broad steps along two sides of it with a level corner between, each storey, and the
// landings and balustrades that go with them.
import { direction, leftOf } from '../architecture/plan';
import type { Point } from '../grid/grid';
import { FLOOR, HALF_WALL } from './measures';
import type { Frame } from './halfWall';
import type { MeshMaker, Place } from './meshData';

/** A tilted square's half side. */
export const HALF_CELL = (Math.SQRT2 * (1 + Math.SQRT2)) / 4;
/** The stone under a step or a landing. */
const DEEP = 0.16;
/** Steps on each side; a flight goes along two. */
const STEPS = 10;

/** Puts up a balustrade from one place to another, both at its foot. */
export type Guard = (from: Place, to: Place) => void;

/** Where a balustrade stands on a square cell's side towards `out`, from its middle. */
const EDGE = HALF_CELL - 0.06;

/**
 * One storey's climb, over three square cells round a corner, from the floor at `base` to the next. The middle of the
 * stairwell is on the side of the corner that both runs are nearest. `isInOpen` is for one with no walls to hold it.
 */
export function openFlight(maker: MeshMaker, guard: Guard, [first, corner, last]: readonly [Point, Point, Point], middle: Point, base: number, isInOpen: boolean) {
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
    for (const side of isInOpen ? [-1, 1] : [inner]) guard(at(-HALF_CELL, side * EDGE, low + step / 2), at(HALF_CELL, side * EDGE, low + rise + step / 2));
  };
  run(first, direction(first, corner), base);
  const halfWay = base + FLOOR / 2;
  slab(maker, corner, direction(first, corner), halfWay);
  run(last, direction(corner, last), halfWay);
  if (!isInOpen) return;
  // The corner's two outer sides.
  const [on, aside] = [direction(first, corner), direction(last, corner)];
  for (const out of [on, aside]) guardSide(guard, corner, out, halfWay);
}

/** The level floor inside a sunken hall's door, past the piers beside it, and how far short of the cell's far side the steps end. */
const INSIDE_DOOR = 0.25;
const SHORT_OF_END = 0.06;

/**
 * The steps down into a sunken hall over one square cell, from a door in the side it is seen from: `ends` says at each
 * end of that side whether the steps' own side there is open to the hall.
 */
export function sunkenSteps(maker: MeshMaker, guard: Guard, { at, length }: Frame, depth: number, ends: readonly [boolean, boolean]) {
  const count = Math.round((depth * STEPS * 2) / FLOOR);
  const [rise, tread] = [depth / count, (length - INSIDE_DOOR - SHORT_OF_END) / (count - 1)];
  const noseOf = (i: number) => INSIDE_DOOR + i * tread;
  const level = (from: number, to: number, z: number) => maker.face('Carved stone', [at(0, from, z), at(length, from, z), at(length, to, z), at(0, to, z)]);
  const cheeks = (from: number, to: number, z: number) => {
    if (ends[0]) maker.face('Ashlar wall', [at(0, to, -depth), at(0, from, -depth), at(0, from, z), at(0, to, z)]);
    if (ends[1]) maker.face('Ashlar wall', [at(length, to, -depth), at(length, from, -depth), at(length, from, z), at(length, to, z)].reverse());
  };
  level(0, INSIDE_DOOR, 0);
  cheeks(0, INSIDE_DOOR, 0);
  for (let i = 0; i < count; i++) {
    const [nose, z] = [noseOf(i), -(i + 1) * rise];
    maker.face('Carved stone', [at(length, nose, z), at(0, nose, z), at(0, nose, z + rise), at(length, nose, z + rise)]);
    level(nose, i < count - 1 ? noseOf(i + 1) : length, i < count - 1 ? z : -depth);
    if (i < count - 1) cheeks(nose, noseOf(i + 1), z);
  }
  ends.forEach((isOpen, k) => {
    const along = k === 0 ? HALF_CELL - EDGE : length - HALF_CELL + EDGE;
    if (isOpen) guard(at(along, INSIDE_DOOR, -rise / 2), at(along, noseOf(count - 1), -depth + rise / 2));
  });
}

/** A balustrade along one side of a square cell, the side towards `out`. */
export function guardSide(guard: Guard, [x, y]: Point, out: Point, height: number) {
  const n = leftOf(out);
  const at = (side: number): Place => [x + out[0] * EDGE + n[0] * side, y + out[1] * EDGE + n[1] * side, height];
  guard(at(-HALF_CELL), at(HALF_CELL));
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
