// What the scene in the dumb waiter draws of its own (waiterScene.ts): the cover as it is taken off and put back, and the cheese.
import * as THREE from 'three';
import { lightByCarried } from '../castle/carriedLight';
import type { MinigameStage } from '../minigames/stage';
import { cheeseWedge, waiterCover } from '../props/spitWorks';

/** Where a thing lies, and how far it leans to its right, in radians. */
export interface Lies { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number; readonly tilts: number }
export interface WaiterView { show(cover: Lies, cheese: Lies | undefined): void; dispose(): void }

/** The wedge from the spit is as long as she is wide: this one goes in a paw. */
const IN_A_PAW = 0.6;

export function createWaiterView({ group, carried, litAt }: MinigameStage, room: string, at: { readonly x: number; readonly y: number; readonly z: number }): WaiterView {
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide });
  const material = litAt ? litAt(plain, room, at) : lightByCarried(plain, carried);
  const [cover, cheese] = [waiterCover(), cheeseWedge()].map((geometry) => {
    const own = new THREE.Mesh(geometry, material);
    own.castShadow = own.receiveShadow = true;
    group.add(own);
    return own;
  });
  cheese.scale.setScalar(IN_A_PAW);
  const put = (mesh: THREE.Mesh, { x, y, z, yaw, tilts }: Lies) => {
    mesh.position.set(x, y, z);
    mesh.rotation.set(0, yaw, -tilts, 'YXZ');
    mesh.updateMatrixWorld(true);
  };
  return {
    show(lid, wedge) {
      put(cover, lid);
      cheese.visible = wedge !== undefined;
      if (wedge) put(cheese, wedge);
    },
    dispose() {
      for (const mesh of [cover, cheese]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
      material.dispose();
    },
  };
}
