// How far it is on foot through a floor plan, from its cells alone: through rooms, doors and stairs, and along galleries.
// For whatever has to know how long a walk is before the castle is dressed. It knows no stairs up courts' walls, which no way
// of a heist goes by: a room that is `far` from nothing here may still be reached by one (docs/WALKWAYS.md, *Every room is reached*).
import { distance } from '../architecture/plan';
import { planCellsOf } from '../architecture/planCells';
import type { FloorPlan } from './floorPlan';

/** A spiral's flight is walked round: so much for each storey, besides how far apart its ends are. */
const STOREY = 4;

export interface OnFoot {
  /** The shortest way from any of some cells to any of others (`floor cell` each), in grid units, or undefined. `shut` are cells that it may not go through. */
  way(from: readonly string[], to: ReadonlySet<string>, shut?: ReadonlySet<string>): { long: number; cells: string[] } | undefined;
  /** How far every cell is from the nearest of some, in grid units, going through none of `shut`. */
  far(from: readonly string[], shut?: ReadonlySet<string>): ReadonlyMap<string, number>;
  /** The cells of a room, on the floor that it is entered on. */
  cellsOf(room: string): string[];
}

export function onFoot(plan: FloorPlan, more: readonly (readonly [string, string, number])[] = []): OnFoot {
  const cells = planCellsOf(plan.floors[0].cuts);
  const rooms = new Map(plan.rooms.map((room) => [room.id, room]));
  const joins = new Map<string, { to: string; long: number }[]>();
  const join = (a: string, b: string, long: number) => { for (const [from, to] of [[a, b], [b, a]]) joins.set(from, [...(joins.get(from) ?? []), { to, long }]); };
  const apart = (a: string, b: string) => distance(cells.get(a)!.centre, cells.get(b)!.centre);
  for (const { floor, between: [a, b] } of plan.openings) join(`${floor} ${a}`, `${floor} ${b}`, apart(a, b));
  for (const { bottom, top } of plan.stairs) join(`${bottom.floor} ${bottom.cell}`, `${top.floor} ${top.cell}`, STOREY + apart(bottom.cell, top.cell));
  for (const { doors } of plan.walkways) doors.forEach(({ floor, between: [a] }, i) => { for (const { floor: on, between: [b] } of doors.slice(i + 1)) join(`${floor} ${a}`, `${on} ${b}`, (on === floor ? 0 : STOREY) + apart(a, b)); });
  for (const [a, b, long] of more) join(a, b, long);
  return {
    cellsOf: (id) => { const room = rooms.get(id); return room ? room.cells.map((cell) => `${room.floor} ${cell}`) : []; },
    far(from, shut = new Set()) {
      const far = new Map(from.map((cell) => [cell, 0]));
      const open = new Set(from);
      while (open.size) {
        let here = '';
        for (const one of open) if (here === '' || far.get(one)! < far.get(here)!) here = one;
        open.delete(here);
        for (const { to, long } of joins.get(here) ?? []) {
          const by = far.get(here)! + long;
          if (shut.has(to) || by >= (far.get(to) ?? Infinity)) continue;
          far.set(to, by);
          open.add(to);
        }
      }
      return far;
    },
    way(from, to, shut = new Set()) {
      const far = new Map(from.map((cell) => [cell, 0]));
      const before = new Map<string, string>();
      const open = new Set(from);
      while (open.size) {
        let here = '';
        for (const one of open) if (here === '' || far.get(one)! < far.get(here)!) here = one;
        open.delete(here);
        if (to.has(here)) {
          const way = [here];
          for (let at = before.get(here); at !== undefined; at = before.get(at)) way.unshift(at);
          return { long: far.get(here)!, cells: way };
        }
        for (const { to: there, long } of joins.get(here) ?? []) {
          const by = far.get(here)! + long;
          if ((shut.has(there) && !to.has(there)) || by >= (far.get(there) ?? Infinity)) continue;
          far.set(there, by);
          before.set(there, here);
          open.add(there);
        }
      }
      return undefined;
    },
  };
}
