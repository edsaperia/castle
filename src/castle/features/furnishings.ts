// What stands and hangs in the castle's rooms: tables, tapestries and pictures (docs/FURNISHINGS.md), arms (docs/ARMS.md),
// and the furniture of its chambers and work rooms (docs/FURNITURE.md).
import { clearOfDoors, leavesOf } from '../doors';
import { leverSpots } from '../drawnBridges';
import { feature } from '../feature';
import { furnish, type RoomFurnishings } from '../furnish';

declare module '../feature' {
  interface Made { furnishings: RoomFurnishings }
}

export const furnishings = feature({
  name: 'furnishings',

  make({ storeys, chance, hasVault, hasWindow, workRooms, drawnBridges, niches, made: { lamps, doors, chapel } }) {
    const { candles, fires, ...own } = furnish({ storeys, chance, hasVault, hasWindow, lamps, workRooms, leavesIn: leavesOf(doors), atLevers: drawnBridges.flatMap(leverSpots), apart: new Set(chapel.chapels.map(({ room }) => room)), niches });
    const clear = clearOfDoors(own, doors);
    // In a castle that a heist is played in, its suits of armour can be knocked over (src/clatter/), which draws them and
    // meets the player for them.
    const pieces = clear.pieces.map((piece) => (storeys.plan.critical && clear.models[piece.model].kind === 'Suit of armour' ? { ...piece, block: null, isLoose: true as const } : piece));
    return { ...clear, pieces, candles, fires };
  },
  props: (own) => own,
  lights: ({ candles, fires }) => [...fires, ...candles],
});
