// A castle's floor plan as the lines of a blueprint, in the order its maker works: the curtain wall, the rooms floor by
// floor, the stairs, and the paths from the front gate to the great prize. Plain data, and no drawing.
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { wayThrough } from './measures';
import { isRoom, Storeys } from './storeys';

export type Line = readonly Point[];

export interface Blueprint {
  seed: number;
  /** How far the castle reaches on the sheet. */
  extent: { left: number; right: number; low: number; top: number };
  /** The castle's outer edge on the ground, each piece in turn round its middle. */
  outline: Line[];
  /** The walls of each floor's rooms, with gaps where the doors are, from the front gate outwards. */
  floors: Line[][];
  stairs: { floor: number; at: Point; radius: number }[];
  /** Each path from the front gate to the great prize. */
  paths: Line[];
  crown: Point;
}

/** Turns the plan so that its front gate, which faces down its diagonal, is at the foot of the sheet. */
export const upright = ([x, y]: Point): Point => [(x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2];
const middle = ([ax, ay]: Point, [bx, by]: Point): Point => [(ax + bx) / 2, (ay + by) / 2];

/** The walls of a floor's rooms, with gaps where the doors are. */
export function wallsOf(storeys: Storeys, floor: number): Line[] {
  const lines: Line[] = [];
  for (const { id, sides } of storeys.cells.values()) for (const side of sides) {
    const [here, there] = [storeys.at(floor, id), storeys.at(floor, side.beyond)];
    // Each wall once, from the side of a room, or of the cell whose name comes first where there is a room on both.
    if (!isRoom(here) || here === there || (isRoom(there) && id > side.beyond!)) continue;
    const stand = storeys.standing(floor, id, side);
    const [from, to] = [upright(side.from), upright(side.to)];
    if (stand.kind !== 'wall' || !stand.opening) {
      if (stand.kind !== 'clear' || !isRoom(there)) lines.push([from, to]);
      continue;
    }
    const gap = wayThrough(stand.opening, side.length).width / side.length / 2;
    const at = (share: number): Point => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
    lines.push([from, at(0.5 - gap)], [at(0.5 + gap), to]);
  }
  return lines;
}

export function blueprintOf(plan: FloorPlan): Blueprint {
  const storeys = new Storeys(plan);
  const gate = upright(middle(...plan.gate.edge));
  const outline: Line[] = [];
  const floors = plan.floors.map((_, i) => wallsOf(storeys, i + 1));
  const centreOf = (cell: string) => storeys.cells.get(cell)!.centre;

  for (const { id, sides } of storeys.cells.values()) {
    if (storeys.isInside(id)) for (const side of sides) if (!storeys.isInside(side.beyond)) outline.push([upright(side.from), upright(side.to)]);
  }
  const round = ([from, to]: Line) => { const [x, y] = middle(from, to); return Math.atan2(x, -y); };
  const fromGate = ([from, to]: Line) => { const [x, y] = middle(from, to); return Math.hypot(x - gate[0], y - gate[1]); };
  outline.sort((a, b) => round(a) - round(b));
  for (const lines of floors) lines.sort((a, b) => fromGate(a) - fromGate(b));

  const [xs, ys] = [0, 1].map((axis) => outline.flatMap((line) => line.map((p) => p[axis])));
  return {
    seed: plan.seed, extent: { left: Math.min(...xs), right: Math.max(...xs), low: Math.min(...ys), top: Math.max(...ys) }, outline, floors, crown: upright(plan.crown.at),
    stairs: plan.stairs.map(({ kind, bottom, top }) => ({
      floor: bottom.floor, radius: kind === 'spiral' ? 0.8 : 0.5, at: upright(middle(centreOf(bottom.cell), centreOf(top.cell))),
    })),
    paths: plan.routes.map((route) => [gate, ...route.flatMap(({ floor, cell }, i) => {
      // Up the flight of an open stairwell it goes round the corner, not across.
      const flight = route[i + 1]?.floor > floor && plan.stairs.find((stair) => stair.kind === 'flight' && stair.bottom.floor === floor && stair.bottom.cell === cell);
      return [cell, ...(flight ? flight.over! : [])].map((id) => upright(centreOf(id)));
    }), upright(plan.crown.at)]),
  };
}

export type Stage = { kind: 'outline' } | { kind: 'stairs' } | { kind: 'floor'; number: number; of: number } | { kind: 'path'; number: number; of: number };
/** When each stage is drawn, as shares of the whole. */
export interface StageTime { stage: Stage; from: number; to: number }

/** How the time is shared: the wall, all floors together, the stairs and all paths together. */
const SHARES = { outline: 0.16, floors: 0.46, stairs: 0.08, paths: 0.3 };

export function timetable({ floors, paths }: Pick<Blueprint, 'floors' | 'paths'>): StageTime[] {
  const stages: [Stage, number][] = [
    [{ kind: 'outline' }, SHARES.outline],
    ...floors.map((_, i): [Stage, number] => [{ kind: 'floor', number: i + 1, of: floors.length }, SHARES.floors / floors.length]),
    [{ kind: 'stairs' }, SHARES.stairs],
    ...paths.map((_, i): [Stage, number] => [{ kind: 'path', number: i + 1, of: paths.length }, SHARES.paths / paths.length]),
  ];
  let at = 0;
  return stages.map(([stage, share]) => ({ stage, from: at, to: (at += share) }));
}
