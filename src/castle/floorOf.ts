// What each room of a castle has for a floor.
import type { Room } from '../floorplan/floorPlan';
import type { WorkRooms } from './workRooms';

export type FloorMaterial = 'Flagstone floor' | 'Chequered tile floor' | 'Plank floor';

/** A chamber of so many cells or more is as often as not a hall of chequered tiles. */
const HALL = 5;

/** `chance` is the castle's own (chance.ts). */
export function floorOf(room: Room, workRooms: WorkRooms, chance: (name: string) => number): FloorMaterial {
  // Work is done on stone.
  if (workRooms.has(room.id)) return 'Flagstone floor';
  switch (room.kind) {
    case 'topRoom': case 'greatHall': case 'gateHall': return 'Chequered tile floor';
    case 'destinationRoom': return chance(`floor ${room.id}`) < 0.6 ? 'Chequered tile floor' : 'Plank floor';
    case 'chamber': if (room.floor > 0 && room.cells.length >= HALL && chance(`hall ${room.id}`) < 0.55) return 'Chequered tile floor';
    // Or else as any small room.
    case 'towerRoom': return chance(`floor ${room.id}`) < 0.65 ? 'Plank floor' : 'Flagstone floor';
    default: return 'Flagstone floor';
  }
}
