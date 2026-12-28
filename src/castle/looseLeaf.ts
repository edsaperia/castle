// One leaf of a door that moves, for whoever swings it: the same shape and pictures as the castle's own doors, lit as they
// are, but drawn by itself. Its hinges are at the middle of the object, which is turned to face where its front does.
import * as THREE from 'three';
import { doorLeaf } from '../props/doors';
import type { CastleMaterials } from './castleMaterials';
import { lightByCorner } from './castleLight';
import { createCopies, type Piece } from './copies';
import type { DoorPart } from './doors';
import type { DressedCastle } from './dressCastle';

export interface LooseLeaf { readonly object: THREE.Group; dispose(): void }

/** `room` is the one that it is lit in, and `share` how much of the sky it sees there, from 0 to 1. */
export function looseLeaf({ library, light }: CastleMaterials, { roomNumbers }: Pick<DressedCastle, 'roomNumbers'>, { way, leaves, hand, isGrand, hasWicket, mouseDoor }: DoorPart, room: string, share = 0.5): LooseLeaf | undefined {
  const made = doorLeaf(library, way, { leaves, hand, isGrand, hasWicket, mouseDoor });
  if (!made) return undefined;
  made.updateMatrixWorld(true);
  const pieces: Piece[] = [];
  made.traverse((one) => {
    if (one instanceof THREE.Mesh) pieces.push({ geometry: one.geometry.clone().applyMatrix4(one.matrixWorld), material: lightByCorner(new THREE.MeshLambertMaterial({ map: one.material.map }), light) });
  });
  const object = new THREE.Group();
  object.name = 'Door leaf that swings';
  const copies = createCopies(object, pieces, 1);
  const number = roomNumbers.get(room) ?? 0;
  copies.show([{ matrix: new THREE.Matrix4(), light: [(number & 255) / 255, (number >> 8) / 255, share, share] }]);
  return {
    object,
    dispose() {
      object.removeFromParent();
      copies.dispose();
      for (const { geometry, material } of pieces) {
        geometry.dispose();
        material.dispose();
      }
    },
  };
}
