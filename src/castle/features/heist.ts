// The things a heist's plan asks the player to pick up (src/heist/), drawn where the plan says they are while a heist is
// on, and gone once taken. The crown is the castle's own, on its stand, and is hidden there once taken.
import * as THREE from 'three';
import { heistInPlay } from '../../heist/live';
import { LOOT } from '../../heist/loot';
import type { ThingKind } from '../../play/carry';
import { playStage } from '../../play/stage';
import { thingShape } from '../../props/playThings';
import { feature } from '../feature';

const KINDS = (Object.keys(LOOT) as ThingKind[]).filter((kind) => kind !== 'Crown');
const MOST = 8;

export const heist = feature({
  name: 'heist',

  view: () => ({ castle: { dressed } }) => {
    const object = new THREE.Group();
    object.name = 'Heist things';
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    const meshes = new Map(KINDS.map((kind) => {
      const mesh = new THREE.InstancedMesh(thingShape(kind), material, MOST);
      mesh.frustumCulled = false;
      mesh.count = 0;
      object.add(mesh);
      return [kind, mesh] as const;
    }));
    const place = new THREE.Matrix4();
    return {
      object,
      move() {
        for (const mesh of meshes.values()) mesh.count = 0;
        const play = heistInPlay(dressed);
        for (const { kind, at, turn = 0, isTaken } of play?.things ?? []) {
          const mesh = kind === 'Crown' ? undefined : meshes.get(kind);
          if (!mesh || isTaken || mesh.count >= MOST) continue;
          mesh.setMatrixAt(mesh.count++, place.makeRotationY(turn).setPosition(at.x, at.y, at.z));
        }
        for (const mesh of meshes.values()) mesh.instanceMatrix.needsUpdate = true;
        // The crown is the castle's own, on its stand: gone from it once the heist has taken it. This feature comes after
        // the prototypes' in the list, so this holds over their putting it back each picture.
        if (play?.things.some(({ kind, isTaken }) => kind === 'Crown' && isTaken) && playStage.crownOnStand) playStage.crownOnStand.visible = false;
      },
      dispose() {
        for (const mesh of meshes.values()) {
          mesh.geometry.dispose();
          mesh.dispose();
        }
        material.dispose();
      },
    };
  },
});
