// The one thing drawn for the guard and the hoist that is not the castle's: the chain from the hand wheel's rim to her paws.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { chainOfLinks, type Spot3 } from '../../props/strain';
import { metres } from '../../scale';
import type { HaulPlace } from '../sluice/place';
import type { MinigameStage } from '../stage';

/** Let go of, so much of it hangs from the rim. */
const HANGS = metres(0.6);

export function createChainView({ group, carried, litAt }: MinigameStage, { room, at, wheel, out, radius }: HaulPlace): { /** Without `paws` it hangs. */ draw(paws: Spot3 | undefined): void; dispose(): void } {
  const meshes: THREE.Mesh[] = [];
  const plain = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const chain = chainOfLinks((mesh) => { mesh.frustumCulled = false; meshes.push(mesh); group.add(mesh); return mesh; }, litAt ? litAt(plain, room, at) : lightByCarried(plain, carried));
  const rim = { x: wheel.x - out.x * radius, y: wheel.y, z: wheel.z - out.z * radius };
  return {
    draw(paws) { chain.through([rim, paws ?? { ...rim, y: rim.y - HANGS }]); group.updateMatrixWorld(true); },
    dispose() {
      group.remove(...meshes);
      for (const mesh of meshes) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); if (mesh instanceof THREE.InstancedMesh) mesh.dispose(); }
    },
  };
}
