// What whoever does the bonk has brought along for it, in their paw: a loaf or a candlestick, whichever came to hand.
import * as THREE from 'three';
import { clubShape } from '../../props/playThings';

export type ClubKind = Parameters<typeof clubShape>[0];

export interface Club {
  /** Puts it in a paw, `grip`; or with no kind, away. */
  hold(kind: ClubKind | undefined, grip: () => THREE.Object3D): void;
}

export function createClub(): Club {
  const meshes = new Map<ClubKind, THREE.Mesh>();
  let shown: ClubKind | undefined;
  return {
    hold(kind, grip) {
      if (shown !== kind && shown) meshes.get(shown)?.removeFromParent();
      shown = kind;
      if (!kind) return;
      let mesh = meshes.get(kind);
      if (!mesh) meshes.set(kind, mesh = new THREE.Mesh(clubShape(kind), new THREE.MeshLambertMaterial({ vertexColors: true })));
      const own = grip();
      if (mesh.parent !== own) own.add(mesh);
    },
  };
}
