// A chain of iron links between two places, which can be drawn along: what goes from one place in a machine to another.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { metres } from '../scale';

/** From one link to the next, half a link's width, and half the thickness of its iron. */
export const LINK = { pitch: metres(0.11), half: metres(0.036), thick: metres(0.011) } as const;

/** Links along x from 0, every second one turned a quarter. It repeats every two links, so it is drawn along by less than that. */
function links(count: number): THREE.BufferGeometry {
  const { pitch, half, thick } = LINK;
  const long = pitch * 1.3;
  const side = (z: number) => new THREE.BoxGeometry(long, thick * 2, thick * 2).translate(0, 0, z);
  const end = (x: number) => new THREE.BoxGeometry(thick * 2, thick * 2, half * 2).translate(x, 0, 0);
  const one = mergeGeometries([side(-half), side(half), end(-long / 2 + thick), end(long / 2 - thick)])!;
  const all = mergeGeometries(Array.from({ length: count }, (_, i) => one.clone().rotateX(i % 2 ? Math.PI / 2 : 0).translate((i + 0.5) * pitch, 0, 0)))!;
  one.dispose();
  return all;
}

export interface Chain { readonly object: THREE.Object3D; /** Draws it along by so much, from its first end to its other. */ draw(by: number): void }

/** From one place to another, both about the same middle. Its ends are to be hidden, in a drum or a wall, for whole links come and go there. */
export function chain(iron: THREE.Material, from: THREE.Vector3, to: THREE.Vector3): Chain {
  const way = to.clone().sub(from);
  const mesh = new THREE.Mesh(links(Math.max(2, Math.round(way.length() / LINK.pitch))), iron);
  mesh.name = 'Chain';
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), way.clone().normalize());
  const unit = way.normalize();
  const draw = (by: number) => { const share = ((by % (LINK.pitch * 2)) + LINK.pitch * 2) % (LINK.pitch * 2); mesh.position.copy(from).addScaledVector(unit, share); };
  draw(0);
  return { object: mesh, draw };
}
