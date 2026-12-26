// What stands in the castle's courts and before its gates: statues, fountains, hedges and paths (docs/GARDENS.md).
import * as THREE from 'three';
import { feature } from '../feature';
import { groundOf, layGardens, type Garden, type GardenPiece } from '../garden';
import { buildGarden } from '../gardenStone';
import { MeshMaker } from '../meshData';
import { isPaved } from '../paving';

declare module '../feature' {
  interface Made {
    /** Its shapes are in the castle's `outside`. */
    garden: Garden;
  }
}

/** A piece in the garden is met as a plain block round it, so that nobody is caught in a fountain's rim. Paths are walked on. */
export function gardenSolid(piece: GardenPiece): THREE.BufferGeometry[] {
  const { model: { kind, width, height }, at: [x, y], facing, fall = 0 } = piece;
  if (kind === 'Garden path') return [];
  const { from, to, radius } = groundOf(piece);
  const isLong = kind === 'Hedge' || kind === 'Stone bench';
  const block = isLong ? new THREE.BoxGeometry(Math.hypot(to[0] - from[0], to[1] - from[1]) + radius * 2, height, radius * 2)
    : kind === 'Statue' || kind === 'Pillar' || kind === 'Urn' || kind === 'Planter' ? new THREE.BoxGeometry(width, height, width) : new THREE.CylinderGeometry(width / 2, width / 2, height, 16);
  return [block.translate(0, height / 2, 0).rotateY(facing + Math.PI / 2).translate(x, -fall, -y)];
}

export const garden = feature({
  name: 'garden',

  make({ storeys, chance, standing, made: { doors, railings }, outsideAt, addOutside }) {
    const laid = layGardens({ storeys, chance, isPaved: (cell) => isPaved(storeys, cell), doors, railings, piers: standing });
    if (laid.pieces.length) {
      const others = new MeshMaker();
      buildGarden(laid.pieces, outsideAt, others);
      addOutside('garden', others);
    }
    return laid;
  },
  solids: ({ pieces }) => pieces.flatMap(gardenSolid),
});
