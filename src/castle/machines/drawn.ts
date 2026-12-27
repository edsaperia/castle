// How each kind of part is drawn: one line for each kind here, and its shape in `src/props/`. A kind with no line is not
// drawn: what a machine works draws itself, by how far that has moved (docs/MACHINES.md).
import * as THREE from 'three';
import type { Part, PartKind } from '../../machines/machine';
import { clockDial, clockHand, cog, drum, METAL, pendulum, pulley, pulleyFork, rope, shaft, weight } from '../../props/machineParts';
import { metres } from '../../scale';

export interface DrawnPart {
  /** About the part's own middle, its axle along z where its `yaw` is 0. */
  readonly object: THREE.Object3D;
  /** Only while it can be seen, and moves: how far it has moved. */
  show?(moved: number): void;
}
/** `metal` is what everything of machines is made of: its colours are in the corners. */
export type DrawPart = (part: Part, metal: THREE.Material) => DrawnPart;

const mesh = (geometry: THREE.BufferGeometry, metal: THREE.Material, to?: THREE.Object3D): THREE.Mesh => {
  const own = new THREE.Mesh(geometry, metal);
  own.castShadow = own.receiveShadow = true;
  to?.add(own);
  return own;
};
/** What turns about its own axle, in a group that stands the way it faces. */
function turning(geometry: THREE.BufferGeometry, metal: THREE.Material, stand?: (object: THREE.Group) => void): DrawnPart {
  const object = new THREE.Group();
  const own = mesh(geometry, metal, object);
  stand?.(object);
  return { object, show(moved) { own.rotation.z = moved; } };
}
/** An axle that is `upright`, or lies on its side as the rest do. */
const upright = ({ what }: Part) => (object: THREE.Group) => { if (what === 'upright') object.rotation.set(-Math.PI / 2, 0, 0, 'YXZ'); };

/** A pendulum swings so far to each side, in radians. */
const SWING = 0.085;

export const DRAWN: { readonly [Kind in PartKind]?: DrawPart } = {
  cog: (part, metal) => turning(cog(part.size, part.what === 'steel' ? METAL.steel : METAL.brass, part.reach), metal, upright(part)),
  shaft: (part, metal) => turning(shaft(part.size), metal, upright(part)),

  /** With the rope that runs up from it, `reach` high. */
  drum({ size, reach = 0 }, metal) {
    const own = turning(drum(size, metres(0.2)), metal);
    if (reach) {
      const line = mesh(rope(), metal, own.object);
      line.position.set(size, reach, 0);
      line.scale.y = reach;
    }
    return own;
  },

  /** On an arm from the wall behind it, `reach` long. */
  pulley({ size, reach = 0 }, metal) {
    const own = turning(pulley(size), metal);
    mesh(pulleyFork(size, reach), metal, own.object);
    return own;
  },

  /** It goes down by its `reach`, on a rope from where it began. */
  weight({ size, reach = 0 }, metal) {
    const object = new THREE.Group();
    const [own, line] = [mesh(weight(size), metal, object), mesh(rope(), metal, object)];
    return { object, show(moved) { own.position.y = -metres(0.3) - moved * reach; line.scale.y = metres(0.3) + moved * reach; } };
  },

  pendulum: ({ size }, metal) => {
    const object = new THREE.Group();
    const own = mesh(pendulum(size), metal, object);
    return { object, show(moved) { own.rotation.z = Math.sin(moved) * SWING; } };
  },

  /** A clock's face with its two hands, which have moved so many hours. */
  hands({ size }, metal) {
    const object = new THREE.Group();
    mesh(clockDial(size), metal, object);
    const [hour, minute] = [0.52, 0.8].map((long, k) => { const hand = mesh(clockHand(size * long, k === 0), metal, object); hand.position.z = metres(0.125 + 0.03 * k); return hand; });
    return { object, show(moved) { hour.rotation.z = (-moved * Math.PI) / 6; minute.rotation.z = -moved * 2 * Math.PI; } };
  },
};
