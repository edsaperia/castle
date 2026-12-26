// What stands and hangs in the castle's rooms: tables, tapestries and pictures (docs/FURNISHINGS.md), arms (docs/ARMS.md),
// and the furniture of its chambers (docs/FURNITURE.md).
import { clearOfDoors, leavesOf } from '../doors';
import { feature } from '../feature';
import { furnish, type RoomFurnishings } from '../furnish';

declare module '../feature' {
  interface Made { furnishings: RoomFurnishings }
}

export const furnishings = feature({
  name: 'furnishings',

  make({ storeys, chance, hasVault, hasWindow, made: { lamps, doors, chapel } }) {
    const { candles, ...own } = furnish({ storeys, chance, hasVault, hasWindow, lamps, leavesIn: leavesOf(doors), apart: new Set(chapel.chapels.map(({ room }) => room)) });
    return { ...clearOfDoors(own, doors), candles };
  },
  props: (own) => own,
  lights: ({ candles }) => candles,
});
