// A spiral stair in a tower, and a straight stair across a row of cells.
import type { Point } from '../grid/grid';
import { FLOOR_HEIGHT, WALL_THICKNESS } from './measures';
import { prism, upright, type Part, type UprightPoint } from './parts';
import { insetOutline } from './plan';

export interface Step {
  /** The height of the tread above the floor the stair starts from. */
  readonly top: number;
  readonly outline: readonly Point[];
}

export const NEWEL_RADIUS = 0.13;
const SPIRAL_STEPS_PER_SIDE = 3;

/** Where a ray from the centre leaves a convex outline. */
function rayEnd(outline: readonly Point[], centre: Point, angle: number): Point {
  const d: Point = [Math.cos(angle), Math.sin(angle)];
  let reach = Infinity;
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length];
    const e: Point = [q[0] - p[0], q[1] - p[1]];
    const cross = d[0] * e[1] - d[1] * e[0];
    if (cross > 1e-12) reach = Math.min(reach, ((p[0] - centre[0]) * e[1] - (p[1] - centre[1]) * e[0]) / cross);
  });
  return [centre[0] + d[0] * reach, centre[1] + d[1] * reach];
}

/**
 * One turn of a spiral stair in an octagon: a level landing on the side `landing`, where the doors are, then three
 * steps to each of the other seven sides, up to the next floor's landing.
 */
export function spiralSteps(octagon: readonly Point[], centre: Point, landing: number): { steps: Step[]; landing: Step } {
  const inner = insetOutline(octagon, WALL_THICKNESS);
  const corner = inner[(landing + 1) % inner.length];
  const start = Math.atan2(corner[1] - centre[1], corner[0] - centre[0]);
  const wedge = (from: number, to: number): Point[] => [
    ...[from, (from + to) / 2, to].map((angle): Point =>
      [centre[0] + NEWEL_RADIUS * Math.cos(angle), centre[1] + NEWEL_RADIUS * Math.sin(angle)]),
    rayEnd(inner, centre, to),
    rayEnd(inner, centre, from),
  ];
  const count = SPIRAL_STEPS_PER_SIDE * 7;
  const turn = Math.PI / 4 / SPIRAL_STEPS_PER_SIDE;
  // The step up from the last tread to the landing is one of the risers too.
  const riser = FLOOR_HEIGHT / (count + 1);
  return {
    steps: Array.from({ length: count }, (_, i) => ({ top: riser * (i + 1), outline: wedge(start + i * turn, start + (i + 1) * turn) })),
    landing: { top: FLOOR_HEIGHT, outline: wedge(start - Math.PI / 4, start) },
  };
}

export function spiralStair(octagon: readonly Point[], centre: Point, landing: number, base: number, turns = 1): Part[] {
  const parts: Part[] = [];
  for (let turn = 0; turn < turns; turn++) {
    const from = base + turn * FLOOR_HEIGHT;
    const flight = spiralSteps(octagon, centre, landing);
    const riser = flight.steps[0].top;
    for (const { top, outline } of [...flight.steps, flight.landing]) {
      parts.push({ tone: 'dressing', geometry: prism(outline, from + Math.max(0, top - riser - 0.06), from + top) });
    }
  }
  const newel = Array.from({ length: 16 }, (_, i): Point => {
    const angle = (i * Math.PI) / 8;
    return [centre[0] + NEWEL_RADIUS * Math.cos(angle), centre[1] + NEWEL_RADIUS * Math.sin(angle)];
  });
  parts.push({ tone: 'wall', geometry: prism(newel, base, base + turns * FLOOR_HEIGHT + 0.5) });
  return parts;
}

export const STRAIGHT_STEPS = 20;
export const STRAIGHT_WIDTH = 0.9;

/** The profile of a straight stair: [distance along, height] at each corner of its treads and risers. */
export function straightProfile(run: number): UprightPoint[] {
  const [tread, riser] = [run / STRAIGHT_STEPS, FLOOR_HEIGHT / STRAIGHT_STEPS];
  return Array.from({ length: STRAIGHT_STEPS }, (_, i): UprightPoint[] =>
    [[i * tread, i * riser], [i * tread, (i + 1) * riser]]).flat().concat([[run, FLOOR_HEIGHT]]);
}

/** One floor up from a to b, inside the wall that stands to the left of the line. The last tread is level with the landing. */
export function straightStair(a: Point, b: Point, base: number): Part[] {
  const run = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const slope = FLOOR_HEIGHT / run;
  const lift = (points: UprightPoint[]) => points.map(([s, z]): UprightPoint => [s, base + z]);
  const under = 0.26;
  const steps = lift([...straightProfile(run), [run, FLOOR_HEIGHT - under], [under / slope, 0]]);
  const [near, far] = [WALL_THICKNESS, WALL_THICKNESS + STRAIGHT_WIDTH];
  return [{ tone: 'dressing', geometry: upright(a, b, steps, { near, far }) }];
}
