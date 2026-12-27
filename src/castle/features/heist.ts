// The things a heist's plan asks the player to pick up (src/heist/), drawn where the plan says they are while a heist is
// on, and gone once taken; and the shields that are its signs, by the ways out where the words need them (signs.ts). The crown is the castle's own, on its stand, and is hidden there once taken.
import * as THREE from 'three';
import { heistInPlay } from '../../heist/live';
import { LOOT } from '../../heist/loot';
import { SIGN_PAINTS } from '../../heist/signColours';
import type { Sign } from '../../heist/signs';
import type { ThingKind } from '../../play/carry';
import { playStage } from '../../play/stage';
import { thingShape } from '../../props/playThings';
import { signShield } from '../../props/signShield';
import { feature } from '../feature';

const KINDS = (Object.keys(LOOT) as ThingKind[]).filter((kind) => kind !== 'Crown');
const MOST = 8;
const MOST_SIGNS = 64;
const NONE: readonly Sign[] = [];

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
    // The signs hang still, so they are placed once for each plan.
    const { face, steel } = signShield();
    const painted = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    const rim = new THREE.MeshLambertMaterial({ color: 0x8a8d92 });
    const shields = [new THREE.InstancedMesh(face, painted, MOST_SIGNS), new THREE.InstancedMesh(steel, rim, MOST_SIGNS)];
    for (const mesh of shields) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      object.add(mesh);
    }
    let hung: readonly Sign[] | undefined;
    const hang = (signs: readonly Sign[]) => {
      hung = signs;
      const turned = new THREE.Matrix4();
      const colour = new THREE.Color();
      signs.slice(0, MOST_SIGNS).forEach((sign, i) => {
        turned.makeRotationY(sign.turn).setPosition(sign.at.x, sign.at.y, sign.at.z);
        for (const mesh of shields) mesh.setMatrixAt(i, turned);
        shields[0].setColorAt(i, colour.set(SIGN_PAINTS[sign.colour]));
      });
      for (const mesh of shields) {
        mesh.count = Math.min(signs.length, MOST_SIGNS);
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    };
    const place = new THREE.Matrix4();
    const grown = new THREE.Vector3();
    return {
      object,
      move() {
        for (const mesh of meshes.values()) mesh.count = 0;
        const play = heistInPlay(dressed);
        const signs = play?.signs ?? NONE;
        if (signs !== hung) hang(signs);
        for (const { kind, at, turn = 0, isTaken, carried } of play?.things ?? []) {
          const mesh = kind === 'Crown' ? undefined : meshes.get(kind);
          if (!mesh || (isTaken && !carried) || mesh.count >= MOST) continue;
          // Taken, but still to be seen in the paws that take it.
          const { x, y, z, turn: turned = turn, size = 1 }: { x: number; y: number; z: number; turn?: number; size?: number } = carried ?? at;
          mesh.setMatrixAt(mesh.count++, place.makeRotationY(turned).scale(grown.setScalar(size)).setPosition(x, y, z));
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
        for (const mesh of shields) {
          mesh.geometry.dispose();
          mesh.dispose();
        }
        painted.dispose();
        rim.dispose();
      },
    };
  },
});
