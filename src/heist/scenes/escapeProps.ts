// What the escapes have besides the crew themselves: the mouse's cart, the earth round the dachshund's hole, and the stones
// that the fox comes down by, which are the climb's. Each is made
// the first time it is wanted, and is in sight only in its own shot.
import * as THREE from 'three';
import { earthHole, handcart } from '../../props/cart';
import { holdsUp } from '../../props/climbingHolds';
import { metres } from '../../scale';
import { HOLDS, MOST_HOLDS, type Escape } from './escapes';

export function createEscapeProps(add: (object: THREE.Object3D, material: THREE.MeshLambertMaterial) => void) {
  const made = new Map<string, THREE.Mesh>();
  const shapes: Record<NonNullable<Escape['prop']>, () => THREE.BufferGeometry> = { cart: handcart, earth: earthHole, holds: () => holdsUp(MOST_HOLDS, HOLDS).scale(1 / metres(1), 1 / metres(1), 1 / metres(1)) };
  return {
    /** Shows one of them at a place, or none. */
    show(kind: Escape['prop'], at?: { x: number; y: number; z: number; yaw: number; pitch: number; count?: number }) {
      for (const [name, object] of made) object.visible = name === kind;
      if (!kind || !at) return;
      let object = made.get(kind);
      if (!object) {
        const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
        object = new THREE.Mesh(shapes[kind](), material);
        object.scale.setScalar(metres(1));
        object.rotation.order = 'YXZ';
        made.set(kind, object);
        add(object, material);
      }
      // Only so many of the stones as the wall is bare for.
      if (at.count !== undefined) object.geometry.setDrawRange(0, (object.geometry.getAttribute('position').count / MOST_HOLDS) * at.count);
      object.position.set(at.x, at.y, at.z);
      object.rotation.set(at.pitch, at.yaw, 0);
    },
  };
}
