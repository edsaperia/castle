// The crown on its stand, in the middle of the top room.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { crown, crownPedestal } from '../props/crown';
import type { Place } from './meshData';

export const STAND = { radius: 0.21, height: 0.5 };
export const CROWN = { diameter: 0.22, height: 0.22 };

/** The space the stand and the crown take, as the player meets it: an eight-sided block. */
export function crownStand([x, y, z]: Place): THREE.BufferGeometry {
  const height = STAND.height + CROWN.height;
  return new THREE.CylinderGeometry(STAND.radius, STAND.radius, height, 8).translate(x, z + height / 2, -y);
}

export function standingCrown(library: MaterialLibrary, [x, y, z]: Place): THREE.Group {
  const group = new THREE.Group();
  const head = crown(library, CROWN);
  head.name = 'Crown';
  head.position.y = STAND.height;
  group.add(crownPedestal(library, STAND), head);
  group.position.set(x, z, -y);
  return group;
}
