// Where the piers stand that carry what is built over open air: at the corners of its cells, from under it down to the first
// thing that can carry them. The stone is built by them (`features/bridgePiers.ts`), and who climbs a wall keeps clear.
import type { Room } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { isBuilt, pointKey, type Storeys } from './storeys';
import { isLanding } from './wells';

/** Each storey of each pier, once. `isCarried` says what needs none, for a vault carries it. */
export function* piersUnder(storeys: Storeys, rooms: readonly Room[], isCarried: (floor: number, cell: string) => boolean = () => false): Generator<{ at: Point; floor: number }, undefined> {
  const cellsAt = new Map<string, string[]>();
  for (const { id, sides } of storeys.cells.values()) {
    // Its sides are divided at its neighbours' corners, which can be on the middle of its own.
    for (const { from: p } of sides) cellsAt.set(pointKey(p), [...(cellsAt.get(pointKey(p)) ?? []), id]);
  }
  const done = new Set<string>();
  for (const room of rooms.filter(({ floor }) => floor > 1)) {
    for (const id of room.cells) {
      if (isBuilt(storeys.at(room.floor - 1, id)) || isCarried(room.floor - 1, id) || isLanding(storeys.plan, room.floor, id)) continue;
      for (const at of storeys.cells.get(id)!.cell.outline) {
        for (let floor = room.floor - 1; floor >= 1; floor--) {
          const key = `${floor} ${pointKey(at)}`;
          if (done.has(key) || cellsAt.get(pointKey(at))!.some((beside) => isBuilt(storeys.at(floor, beside)))) break;
          done.add(key);
          yield { at, floor };
        }
      }
    }
  }
}
