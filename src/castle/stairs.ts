// The castle's stairs, in a room's own cells: the sketches' spiral stair, and a straight flight from wall to wall.
import { NEWEL_RADIUS, spiralSteps, STRAIGHT_STEPS } from '../architecture/stairs';
import { along, direction, facesTowards, leftOf } from '../architecture/plan';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { FLOOR, HALF_WALL, PARAPET } from './measures';
import { pier, plainPier } from './halfWall';
import type { MeshMaker, Place } from './meshData';
import type { PlanCell, Side } from './storeys';

/** The side of a spiral stair's octagon that its doors are on, for the turn from this floor. */
export function landingOf({ openings }: Pick<FloorPlan, 'openings'>, floor: number, { cell, centre }: PlanCell): number {
  const { edge: [p, q] } = openings.find((opening) => opening.floor === floor && opening.between.includes(cell.id))!;
  const out: Point = [(p[0] + q[0]) / 2 - centre[0], (p[1] + q[1]) / 2 - centre[1]];
  const size = Math.hypot(...out);
  return cell.outline.findIndex((_, i) => facesTowards(cell.outline, i, [out[0] / size, out[1] / size]));
}

/** Over the floor at `base`, once round to the floor above. `landing` is the side of the octagon its doors are on. With `goesOn`, another turn begins at its upper landing. */
export function spiralFlight(maker: MeshMaker, octagon: readonly Point[], centre: Point, landing: number, base: number, goesOn = false) {
  const { steps, landing: top } = spiralSteps(octagon, centre, landing);
  const riser = steps[0].top;
  for (const step of [...steps, top]) {
    const [low, high] = [base + Math.max(0, step.top - riser - 0.07), base + step.top];
    // Anticlockwise: along the wall, in to the newel, round it, and out again.
    const outline = [...step.outline].reverse();
    const at = (z: number) => outline.map(([x, y]): Place => [x, y, z]);
    maker.face('Carved stone', at(high));
    if (step.top > riser) maker.face('Carved stone', at(low).reverse());
    // Its two ends: the riser, and the back over the steps below.
    for (const i of [1, 4]) {
      const [p, q] = [outline[i], outline[(i + 1) % outline.length]];
      maker.face('Carved stone', [[...p, low], [...q, low], [...q, high], [...p, high]]);
    }
  }
  const newel = { at: centre, from: 0, to: 2 * Math.PI };
  pier(maker, 'Carved stone', newel, base, plainPier(NEWEL_RADIUS, 0, FLOOR + PARAPET + 0.12, true));
  // A low wall along the open side of the upper landing, over the stair's own first steps; but not across the next turn's.
  if (goesOn) return;
  const [inner, outer] = [top.outline[2], top.outline[3]];
  guard(maker, inner, outer, base + FLOOR);
}

/** A thin low wall between two places, down to the underside of the landing it guards. */
function guard(maker: MeshMaker, p: Point, q: Point, base: number) {
  const n = leftOf(direction(p, q));
  const half = 0.035;
  const at = ([x, y]: Point, side: number, z: number): Place => [x + n[0] * side, y + n[1] * side, base + z];
  const [low, high] = [-0.16, PARAPET];
  maker.face('Carved stone', [at(q, half, low), at(p, half, low), at(p, half, high), at(q, half, high)]);
  maker.face('Carved stone', [at(p, -half, low), at(q, -half, low), at(q, -half, high), at(p, -half, high)]);
  maker.face('Carved stone', [at(p, -half, high), at(q, -half, high), at(q, half, high), at(p, half, high)]);
}

/** A straight flight over two cells, from the middle of the edge at its foot to the middle of the edge at its head. */
export function straightFlight(maker: MeshMaker, foot: Point, head: Point, width: number, base: number) {
  const d = direction(foot, head);
  const n = leftOf(d);
  const half = width / 2 - HALF_WALL;
  const at = (k: number, side: number, z: number): Place => {
    const [x, y] = along(foot, head, k);
    return [x + n[0] * side, y + n[1] * side, base + z];
  };
  for (let i = 0; i < STRAIGHT_STEPS; i++) {
    const [near, far] = [i / STRAIGHT_STEPS, (i + 1) / STRAIGHT_STEPS];
    const [low, high] = [near * FLOOR, far * FLOOR];
    maker.face('Carved stone', [at(near, half, low), at(near, -half, low), at(near, -half, high), at(near, half, high)]);
    maker.face('Carved stone', [at(near, half, high), at(near, -half, high), at(far, -half, high), at(far, half, high)]);
  }
}

/** The height of the step of a spiral stair's turn from this floor that is before a side of its octagon, if a step is. */
export function stepBefore(plan: FloorPlan, cell: PlanCell, floor: number, side: Side): number | undefined {
  if (!plan.stairs.some(({ kind, bottom }) => kind === 'spiral' && bottom.floor === floor && bottom.cell === cell.id)) return undefined;
  const { centre } = cell;
  const angleOf = ([x, y]: Point) => Math.atan2(y - centre[1], x - centre[0]);
  const at = angleOf([(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2]);
  const off = (angle: number) => Math.abs(Math.atan2(Math.sin(angle - at), Math.cos(angle - at)));
  const { steps } = spiralSteps(cell.cell.outline, centre, landingOf(plan, floor, cell));
  const [nearest] = steps.map(({ top, outline: [, middle] }) => ({ top, by: off(angleOf(middle)) })).sort((a, b) => a.by - b.by);
  // Before the landing's own wall there is no step.
  return nearest.by < 0.2 ? nearest.top : undefined;
}
