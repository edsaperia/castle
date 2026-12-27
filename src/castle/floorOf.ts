// What each room of a castle has for a floor.
import type { Room } from '../floorplan/floorPlan';
import type { WorkRooms } from './workRooms';

export type FloorMaterial = 'Flagstone floor' | 'Chequered tile floor' | 'Plank floor' | 'Slab floor';

/** `chance` is the castle's own (chance.ts). */
export function floorOf(room: Room, workRooms: WorkRooms, chance: (name: string) => number): FloorMaterial {
  // Work is done on stone.
  if (workRooms.has(room.id)) return 'Flagstone floor';
  switch (room.kind) {
    case 'topRoom': case 'greatHall': return 'Chequered tile floor';
    case 'destinationRoom': return chance(`floor ${room.id}`) < 0.5 ? 'Chequered tile floor' : 'Slab floor';
    // Large square stones, all of a size (`slabs.ts`), mostly in the larger ones: some of them may be false.
    case 'chamber': { const by = chance(`floor ${room.id}`); return by < (room.cells.length > 2 ? 0.2 : 0.6) ? 'Plank floor' : by < 0.85 ? 'Slab floor' : 'Flagstone floor'; }
    case 'towerRoom': return chance(`floor ${room.id}`) < 0.65 ? 'Plank floor' : 'Flagstone floor';
    default: return 'Flagstone floor';
  }
}
