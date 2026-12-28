// The long shot's line at Foxhall (#276, docs/LONG_SHOT.md): straight through the whole castle on one floor, from a flat of
// the roof in at a window that looks on to it, and through room after room to a wall far inside, where the cord of the
// crown's case comes down. It may go out at a window on the way, over a court or a low roof, and in at another. Found on the castle as it was planned and roofed; what is in its way, somebody opens.
import type { Point } from '../grid/grid';
import { metres } from '../scale';
import type { RoofCell } from './roofs';
import { isIndoors, isRoom, type Storeys } from './storeys';

/** It is 45 m long at the least, with one to three walls to break open, and goes out over the open once at the most. */
export const LINE = { least: metres(45), walls: 3, windows: 2 } as const;
/** It goes from one space to the next no further than this from the middle of the side between them, and so keeps clear of the piers at the corners. */
const OFF_MIDDLE = 0.25;
/** The flat it is shot from goes out so far from the window, and is this near level with the window's floor. */
const FLAT = { long: 1.25, below: 0.3, step: 0.25 } as const;
/** A wall that is broken through is as wide as this, as `src/floorplan/forced.ts` has it. */
const WEAK = 1;
/** Looked at so often on the way. */
const STEP = 0.05;

/** What the line meets between two rooms. A `way` is a doorway or an arch that is there, in which a door or a grille may be shut; a `wall` has to be broken open; and it goes out or in by a `window`. */
export interface LineCrossing {
  readonly is: 'way' | 'wall' | 'window';
  readonly between: readonly [string, string];
  readonly rooms: readonly [string, string];
  /** How far along the line. */
  readonly far: number;
  readonly at: Point;
}

export interface TheLine {
  readonly floor: number;
  /** The window: the cell and the side of it, the room behind, and the cell of the flat outside. */
  readonly window: { readonly room: string; readonly cell: string; readonly side: number; readonly from: string; readonly at: Point };
  /** The way it goes from there, of length 1, and how far to the wall it ends at. */
  readonly way: Point;
  readonly long: number;
  readonly rooms: readonly string[];
  readonly crossings: readonly LineCrossing[];
  readonly end: { readonly room: string; readonly cell: string; readonly at: Point };
}

/** Every line of a castle from a flat of its roof, however long, to each wall that it could end at. */
export function linesThrough(storeys: Storeys, roofs: ReadonlyMap<string, RoofCell>): TheLine[] {
  const { plan } = storeys;
  const steps = new Set(plan.stairs.flatMap(({ bottom, top, over = [] }) => over.flatMap((cell) => [`${bottom.floor} ${cell}`, `${top.floor} ${cell}`])));
  const found: TheLine[] = [];
  for (const room of plan.rooms) {
    const { floor } = room;
    if (floor < 2 || room.openToSky || !isShotThrough(room.kind)) continue;
    for (const id of room.cells) storeys.cells.get(id)!.sides.forEach(({ from: p, to: q, length, beyond }, side) => {
      if (beyond === undefined || length < 0.99 || storeys.standing(floor, id, storeys.cells.get(id)!.sides[side]).kind !== 'wall') return;
      const at: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      // The inside of a cell lies to the left of its sides.
      const way: Point = [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
      for (let out = FLAT.step; out <= FLAT.long; out += FLAT.step) if (!isFlat(floor, at[0] - way[0] * out, at[1] - way[1] * out)) return;
      follow(room.id, id, side, beyond, floor, at, way);
    });
  }
  return found;

  /** Whether one can stand there, near level with a floor: on a walk, or on a roof where it is flat. */
  function isFlat(floor: number, x: number, y: number): boolean {
    const cell = storeys.cellAt(x, y);
    if (cell === undefined) return false;
    const there = storeys.at(floor, cell);
    if (isRoom(there)) return there.openToSky && there.floor === floor && there.kind !== 'courtyard';
    if (there !== undefined) return false;
    // The roof stands in the space of the storey below, and is highest just under this one; or it lies flat on this one.
    const [level, high] = [roofs.get(`${floor} ${cell}`), roofs.get(`${floor - 1} ${cell}`)];
    if (level) return level.kind === 'pitched' && Math.max(level.middle, ...level.rim) < 0.05;
    return high?.kind === 'pitched' && Math.min(high.middle, ...high.rim) > 2 - FLAT.below;
  }

  function follow(first: string, cell: string, side: number, from: string, floor: number, at: Point, way: Point) {
    const crossings: LineCrossing[] = [];
    const rooms = [first];
    let here = cell;
    let far = 0;
    const end = () => {
      if (far <= STEP) return;
      const to: Point = [at[0] + way[0] * far, at[1] + way[1] * far];
      found.push({ floor, window: { room: first, cell, side, from, at }, way, long: far, rooms: [...rooms], crossings: [...crossings], end: { room: rooms[rooms.length - 1], cell: here, at: to } });
    };
    for (let next = STEP; ; next += STEP) {
      const [x, y] = [at[0] + way[0] * next, at[1] + way[1] * next];
      const there = storeys.cellAt(x, y);
      if (there !== here || next === STEP) {
        if (there === undefined || steps.has(`${floor} ${there}`)) return isIndoors(storeys.at(floor, here)) ? end() : undefined;
        const [a, b] = [storeys.at(floor, here), storeys.at(floor, there)];
        const isOut = [here, there].map((cell) => !isIndoors(storeys.at(floor, cell)));
        if (isOut[0] && isOut[1]) {
          if (!isAir(floor, there)) return;
        } else if (isOut[0] || isOut[1]) {
          // Out at one window and in at another, over what is lower.
          const [inside, outside] = isOut[0] ? [there, here] : [here, there];
          const own = storeys.at(floor, inside);
          const pane = storeys.cells.get(inside)!.sides.find(({ beyond, from: p, to: q }) => beyond === outside && offSide([x, y], p, q) < 0.2);
          if (isOut[1]) end();
          if (!pane || !isAir(floor, outside) || pane.length < 0.99 || !isIndoors(own) || own.floor !== floor || !isShotThrough(own.kind) || own.kind === 'topRoom' && isOut[1]) return;
          const middle: Point = [(pane.from[0] + pane.to[0]) / 2, (pane.from[1] + pane.to[1]) / 2];
          if (Math.abs((middle[0] - at[0]) * way[1] - (middle[1] - at[1]) * way[0]) > OFF_MIDDLE) return;
          crossings.push({ is: 'window', between: [here, there], rooms: [isRoom(a) ? a.id : '', isRoom(b) ? b.id : ''], far: next, at: middle });
          if (isOut[0]) rooms.push(own.id);
        } else if (!isIndoors(a) || !isIndoors(b) || !isShotThrough(b.kind)) return end();
        else if (a !== b) {
          const between = storeys.cells.get(here)!.sides.find(({ beyond, from: p, to: q }) => beyond === there && offSide([x, y], p, q) < 0.2);
          if (!between) return end();
          const middle: Point = [(between.from[0] + between.to[0]) / 2, (between.from[1] + between.to[1]) / 2];
          const off = Math.abs((middle[0] - at[0]) * way[1] - (middle[1] - at[1]) * way[0]);
          const isWay = storeys.opening(floor, here, there) !== undefined;
          // A wall is broken through by somebody on the floor on either side of it.
          if (off > OFF_MIDDLE || !isWay && (between.length < WEAK || a.floor !== floor || b.floor !== floor || b.kind === 'topRoom')) return end();
          // It may end at any wall that it would have to be opened by.
          if (!isWay) end();
          crossings.push({ is: isWay ? 'way' : 'wall', between: [here, there], rooms: [a.id, b.id], far: next, at: middle });
          rooms.push(b.id);
        }
        here = there;
      }
      far = next;
    }
  }

  /** Open air at the height of the line: over the ground, a court or a roof that is no higher than this floor. */
  function isAir(floor: number, cell: string): boolean {
    const there = storeys.at(floor, cell);
    if (there === 'solid' || isRoom(there) && there.kind !== 'courtyard') return false;
    const roof = roofs.get(`${floor} ${cell}`);
    return !roof || roof.kind === 'pitched' && Math.max(roof.middle, ...roof.rim) < 0.3;
  }
}

/** A stair's newel or its steps stand in the way. */
const isShotThrough = (kind: string): boolean => kind !== 'stairTower' && kind !== 'straightStair';

const offSide = ([x, y]: Point, [px, py]: Point, [qx, qy]: Point): number => {
  const [ex, ey] = [qx - px, qy - py];
  const k = Math.min(1, Math.max(0, ((x - px) * ex + (y - py) * ey) / (ex * ex + ey * ey)));
  return Math.hypot(x - px - ex * k, y - py - ey * k);
};

/** How much of a line is within walls: all but what is over the open between two windows. */
export function indoorsOf({ long, crossings }: Pick<TheLine, 'long' | 'crossings'>): number {
  const panes = crossings.filter(({ is }) => is === 'window').map(({ far }) => far);
  return panes.reduce((left, far, i) => left + (i % 2 ? -far : far), long);
}

/** The line of a castle, if it has one: of those that will do the one that goes furthest within walls, and of two the same the one with fewer to open. */
export function theLine(storeys: Storeys, roofs: ReadonlyMap<string, RoofCell>): TheLine | undefined {
  const count = ({ crossings }: TheLine, what: LineCrossing['is']) => crossings.filter(({ is }) => is === what).length;
  const walls = (line: TheLine) => count(line, 'wall');
  return linesThrough(storeys, roofs).filter((line) => line.long >= LINE.least && walls(line) >= 1 && walls(line) <= LINE.walls && count(line, 'window') <= LINE.windows)
    .sort((a, b) => Math.round((indoorsOf(b) - indoorsOf(a)) * 10) || walls(a) - walls(b) || (`${a.floor} ${a.window.cell}` < `${b.floor} ${b.window.cell}` ? -1 : 1))[0];
}
