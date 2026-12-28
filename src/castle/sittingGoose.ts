// The drawing of the goose who sleeps by the fire (stayedBehind.ts): her head comes out from under her wing as she is
// disturbed, and goes back. Her neck is made at a few steps of the way, once, and the nearest is shown.
import * as THREE from 'three';
import type { Gaoler } from '../guards/gaoler';
import { sittingGoose } from '../props/goose';
import { HER } from './stayedBehind';

const STEPS = 9;
/** How far up her head is as she stirs, how much of the way it goes in a second, and how she breathes. */
const STIRS = 0.4;
const LIFTS = 2.2;
const BREATH = { deep: 0.022, every: 3.4 } as const;
/** By the light of a fire beside her. */
const BY_FIRE = new THREE.Color(0.95, 0.78, 0.6);

export interface SittingGoose {
  readonly object: THREE.Object3D;
  show(own: Gaoler, seconds: number, isSeen: boolean): void;
  dispose(): void;
}

export function createSittingGoose(): SittingGoose {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: BY_FIRE });
  const shapes = Array.from({ length: STEPS }, (_, k) => sittingGoose(k / (STEPS - 1)));
  const mesh = new THREE.Mesh(shapes[0], material);
  mesh.name = 'Goose by the fire';
  // Without this the sun would light her through the walls.
  mesh.receiveShadow = true;
  let [up, time] = [0, 0];
  return {
    object: mesh,
    show({ state, body: { x, y, z, yaw } }, seconds, isSeen) {
      time += seconds;
      const wanted = state === 'asleep' ? 0 : state === 'stirring' ? STIRS : 1;
      up += Math.max(-LIFTS * seconds, Math.min(LIFTS * seconds, wanted - up));
      mesh.visible = isSeen;
      if (!isSeen) return;
      mesh.geometry = shapes[Math.round(up * (STEPS - 1))];
      const breath = 1 + BREATH.deep * Math.sin((time / BREATH.every) * 2 * Math.PI);
      mesh.position.set(x, y, z);
      // The guards' figures look the other way at a yaw of 0.
      mesh.rotation.y = yaw + Math.PI;
      mesh.scale.set(HER * breath, HER * breath, HER);
      // The castle's objects stay where they were built, so she is put in her place by hand.
      mesh.updateMatrix();
      mesh.matrixWorld.copy(mesh.matrix);
    },
    dispose() {
      for (const shape of shapes) shape.dispose();
      material.dispose();
    },
  };
}
