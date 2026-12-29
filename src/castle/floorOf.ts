// What each room of a castle has for a floor.
import type { FloorPlan, Room } from '../floorplan/floorPlan';
import { waysLooksOf, type Look } from './waysLooks';
import type { WorkRooms } from './workRooms';

export type FloorMaterial = 'Flagstone floor' | 'Chequered tile floor' | 'Plank floor' | 'Slab floor';

/** A chamber of so many cells or more is nearly as often as not a hall of chequered tiles. */
const HALL = 5;

/** A corridor of a grand castle's way has a floor by its look (#213): boards under the portraits and the tapestries, stone under the arms and the banners. */
const LOOK_FLOORS: Record<Look, FloorMaterial> = { portraits: 'Plank floor', tapestries: 'Plank floor', arms: 'Flagstone floor', banners: 'Flagstone floor' };

/** `chance` is the castle's own (chance.ts). A poor house has no coloured tiles, but plain flags in their place (#213). */
export function floorOf(room: Room, workRooms: WorkRooms, chance: (name: string) => number, plan: FloorPlan): FloorMaterial {
  const floor = ownFloorOf(room, workRooms, chance, plan);
  return floor === 'Chequered tile floor' && plan.recipe.means === 'poor' ? 'Flagstone floor' : floor;
}
function ownFloorOf(room: Room, workRooms: WorkRooms, chance: (name: string) => number, plan: FloorPlan): FloorMaterial {
  // Work is done on stone.
  if (workRooms.has(room.id)) return 'Flagstone floor';
  // A corridor of a grand castle's way has the floor of its look.
  const look = room.kind === 'corridor' ? waysLooksOf(plan, chance, new Set(workRooms.keys())).get(room.id) : undefined;
  if (look) return LOOK_FLOORS[look];
  switch (room.kind) {
    case 'topRoom': case 'greatHall': case 'gateHall': return 'Chequered tile floor';
    case 'destinationRoom': return chance(`floor ${room.id}`) < 0.5 ? 'Chequered tile floor' : 'Slab floor';
    // Large square stones, all of a size (`slabs.ts`), mostly in the larger ones: some of them may be false.
    case 'chamber': {
      if (room.floor > 0 && room.cells.length >= HALL && chance(`hall ${room.id}`) < 0.45) return 'Chequered tile floor';
      const by = chance(`floor ${room.id}`);
      return by < (room.cells.length > 2 ? 0.2 : 0.6) ? 'Plank floor' : by < 0.85 ? 'Slab floor' : 'Flagstone floor';
    }
    case 'towerRoom': return chance(`floor ${room.id}`) < 0.65 ? 'Plank floor' : 'Flagstone floor';
    default: return 'Flagstone floor';
  }
}
