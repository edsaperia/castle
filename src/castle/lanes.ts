// The floor of a room that is kept clear to walk on, whatever stands in the room, as plain data (docs/FURNITURE.md): before
// each of its doorways, straight on from each doorway to every other, and through each neck of the room.
import { crawlsOf } from './crawled';
import { direction, leftOf } from '../architecture/plan';
import type { Room } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { strip, type Footprint } from './footprint';
import { wayThrough } from './measures';
import type { Storeys } from './storeys';

/** Half the width of a lane, 0.64 m in all: the player is 0.5 m wide. */
const LANE = 0.16;
/** The floor kept clear before a door, or a way with none. */
const BEFORE_WAY = 0.5;
/** And before bars, to come up to them and look through. */
const BEFORE_GRILLE = 0.85;
/** How far to each side of a neck its lane goes. */
const THROUGH_NECK = 0.25;

export interface Lanes {
  /** Before each doorway, as wide as the way through it. */
  doorways: Footprint[];
  /** Through each place where the room is one cell's side wide, with floor beyond it that can be come to no other way. */
  necks: Footprint[];
  /** From each doorway to every other, straight from one side of a cell to the next. */
  between: Footprint[];
}

/** What is kept clear before a mousehole that is used: 1.3 m out of the wall's middle, and 40 cm to each side. */
const BEFORE_HOLE = 0.65;
const HALF_HOLE = 0.2;
const middleOf = (from: Point, to: Point): Point => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];

export function lanesOf(storeys: Storeys, room: Pick<Room, 'floor' | 'cells'> & Partial<Pick<Room, 'id'>>): Lanes {
  const { floor } = room;
  const cells = storeys.levelCells(room);
  const own = new Set(cells);
  const doorways: Footprint[] = [];
  /** The room's ways, by the cell they are in. */
  const ways: { cell: string; at: Point }[] = [];
  for (const id of cells) {
    for (const side of storeys.cells.get(id)!.sides) {
      const stand = storeys.roundFloor(floor, id, side);
      if (stand.kind !== 'wall' || !stand.opening) continue;
      const [at, n] = [middleOf(side.from, side.to), leftOf(direction(side.from, side.to))];
      const isGrille = stand.opening.toLowerCase().endsWith('grille');
      const deep = isGrille ? BEFORE_GRILLE : BEFORE_WAY;
      doorways.push(strip(at, [at[0] + n[0] * deep, at[1] + n[1] * deep], wayThrough(stand.opening, side.length).width / 2 + 0.03));
      if (!isGrille) ways.push({ cell: id, at });
    }
  }

  // And before a mousehole that somebody is to go in or come out by.
  for (const { at: [x, y], out: [dx, dy], floor: on, room: id } of crawlsOf(storeys).ends) if (on === floor && room.id === id) doorways.push(strip([x, y], [x + dx * BEFORE_HOLE, y + dy * BEFORE_HOLE], HALF_HOLE));

  /** Where one goes on from each cell to another of the room. */
  const next = new Map<string, { cell: string; at: Point }[]>(cells.map((id) => [id, []]));
  for (const { floor: on, kind, between: [one, other], edge } of storeys.plan.openings) {
    if (on !== floor || kind !== 'open' || !own.has(one) || !own.has(other)) continue;
    const at = middleOf(...edge);
    next.get(one)!.push({ cell: other, at });
    next.get(other)!.push({ cell: one, at });
  }
  /** The places passed on the shortest way from one cell to each that can be come to, but not between two of them if they are given. */
  const from = (first: string, shut?: readonly [string, string]) => {
    const passed = new Map<string, Point[]>([[first, []]]);
    for (const [here, places] of passed) {
      for (const { cell, at } of next.get(here)!) {
        if (passed.has(cell) || shut?.includes(here) && shut.includes(cell)) continue;
        passed.set(cell, [...places, at]);
      }
    }
    return passed;
  };

  const necks = cells.flatMap((id) => next.get(id)!.filter(({ cell }) => id < cell && !from(id, [id, cell]).has(cell)).map(({ cell, at }): Footprint => {
    const [x, y] = direction(storeys.cells.get(id)!.centre as Point, storeys.cells.get(cell)!.centre as Point);
    return strip([at[0] - x * THROUGH_NECK, at[1] - y * THROUGH_NECK], [at[0] + x * THROUGH_NECK, at[1] + y * THROUGH_NECK], LANE);
  }));

  const between: Footprint[] = [];
  ways.forEach(({ cell, at }, i) => {
    const passed = from(cell);
    for (const other of ways.slice(i + 1)) {
      const places = passed.get(other.cell);
      if (!places) continue;
      const all = [at, ...places, other.at];
      for (let k = 1; k < all.length; k++) if (Math.hypot(all[k][0] - all[k - 1][0], all[k][1] - all[k - 1][1]) > 1e-6) between.push(strip(all[k - 1], all[k], LANE));
    }
  });
  return { doorways, necks, between };
}
