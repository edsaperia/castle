// The drawing of the kit: his rope with its hook, the one he has left hanging, and a small sign where the hook would hold.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { hookShape, ropeShape } from '../../props/playThings';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import type { Kit } from './kit';

type Place = { readonly x: number; readonly y: number; readonly z: number };
export interface KitView { draw(kit: Kit, paws: Place): void; dispose(): void }

export function createKitView({ group, carried }: MinigameStage): KitView {
  const root = new THREE.Group();
  group.add(root);
  const material = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x3a2c1c }), carried);
  const [line, hook] = [ropeShape(), hookShape()];
  const ropes = [0, 1].map(() => {
    const [rope, end] = [new THREE.Mesh(line, material), new THREE.Mesh(hook, material)];
    rope.frustumCulled = end.frustumCulled = false;
    root.add(rope, end);
    return { rope, end };
  });
  const sign = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 28), new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  sign.renderOrder = 8;
  sign.onBeforeRender = (_renderer, _scene, camera) => { sign.quaternion.copy(camera.quaternion); sign.updateMatrixWorld(); sign.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, sign.matrixWorld); };
  root.add(sign);
  const [up, way] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3()];
  function hang({ rope, end }: (typeof ropes)[number], from: Place | undefined, to: Place | undefined) {
    rope.visible = end.visible = from !== undefined && to !== undefined;
    if (!from || !to) return;
    way.set(from.x - to.x, from.y - to.y, from.z - to.z);
    const far = Math.max(1e-3, way.length());
    rope.position.set(to.x, to.y, to.z);
    rope.quaternion.setFromUnitVectors(up, way.divideScalar(far));
    rope.scale.set(2, far, 2);
    end.position.set(from.x, from.y, from.z);
    end.quaternion.copy(rope.quaternion);
    end.scale.setScalar(1.6);
  }
  return {
    draw(kit, paws) {
      const { rope, left, hold, next, doing, time, since } = kit;
      // Thrown, it goes out from his paws to where it holds.
      const thrown = doing === 'swings' ? Math.min(1, (time - since) / 0.22) : 1;
      hang(ropes[0], rope && { x: paws.x + (rope.anchor.x - paws.x) * thrown, y: paws.y + (rope.anchor.y - paws.y) * thrown + Math.sin(Math.PI * thrown) * metres(0.6), z: paws.z + (rope.anchor.z - paws.z) * thrown }, paws);
      hang(ropes[1], left?.anchor, left?.foot);
      sign.visible = hold !== undefined;
      if (hold) {
        sign.position.set(hold.x, hold.y, hold.z);
        const isNow = next === 'hook';
        sign.scale.setScalar(metres(isNow ? 0.34 + 0.04 * Math.sin(time * 9) : 0.2));
        (sign.material as THREE.MeshBasicMaterial).opacity = isNow ? 0.95 : 0.4;
      }
      group.updateMatrixWorld(true);
    },
    dispose() {
      root.removeFromParent();
      for (const one of [line, hook, sign.geometry]) one.dispose();
      for (const one of [material, sign.material as THREE.Material]) one.dispose();
    },
  };
}
