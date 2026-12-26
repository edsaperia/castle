// The stand the crown is on, in the middle of the top room, as the player meets it.
import * as THREE from 'three';
import type { Place } from './meshData';

export const STAND = { radius: 0.24, height: 0.5 };

/** The space the stand and the crown take: an eight-sided block, as high as the crown's points. */
export function crownStand([x, y, z]: Place): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(STAND.radius, STAND.radius, STAND.height + 0.25, 8).translate(x, z + (STAND.height + 0.25) / 2, -y);
}
