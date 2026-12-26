// What stands in the plots beside the road up to the front gate (docs/GROUNDS.md). The plots are laid with the land (`ground.ts`).
import { feature } from '../feature';
import type { GardenPiece } from '../garden';
import { buildGarden } from '../gardenStone';
import { gardenSolid } from './garden';

declare module '../feature' {
  interface MadeOnLand { 'plot pieces': readonly GardenPiece[] }
}

export const plotPieces = feature({
  name: 'plot pieces',

  land: {
    make: ({ ground }) => ground.plotPieces,
    shapes: (maker, pieces) => buildGarden(pieces, () => maker, maker),
    solids: (pieces) => pieces.flatMap(gardenSolid),
  },
});
