// What the escapes have besides the crew themselves: the mouse's cart, and the earth round the dachshund's hole. Each is made
// the first time it is wanted, and is in sight only in its own shot.
import * as THREE from 'three';
import { earthHole, handcart } from '../../props/cart';
import { metres } from '../../scale';
import type { Escape } from './escapes';

export function createEscapeProps(add: (object: THREE.Object3D, material: THREE.MeshLambertMaterial) => void) {
  const made = new Map<string, THREE.Object3D>();
  return {
    /** Shows one of them at a place, or none. */
    show(kind: Escape['prop'], at?: { x: number; y: number; z: number; yaw: number; pitch: number }) {
      for (const [name, object] of made) object.visible = name === kind;
      if (!kind || !at) return;
      let object = made.get(kind);
      if (!object) {
        const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
        object = new THREE.Mesh(kind === 'cart' ? handcart() : earthHole(), material);
        object.scale.setScalar(metres(1));
        object.rotation.order = 'YXZ';
        made.set(kind, object);
        add(object, material);
      }
      object.position.set(at.x, at.y, at.z);
      object.rotation.set(at.pitch, at.yaw, 0);
    },
  };
}
