// The rooms the castle's work is done in: its kitchen, stable and store rooms (docs/FURNITURE.md).
import { feature } from '../feature';
import { chooseWorkRooms, type WorkRooms } from '../workRooms';

declare module '../feature' {
  interface Made { workRooms: WorkRooms }
}

export const workRooms = feature({ name: 'workRooms', make: chooseWorkRooms });
