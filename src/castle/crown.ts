// The great prize on its stand, in the middle of the top room: the crown, in the one castle that has it.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import type { GreatPrize } from '../play/carry';
import { crown, crownPedestal } from '../props/crown';
import { thingShape } from '../props/playThings';
import type { Place } from './meshData';

export const STAND = { radius: 0.21, height: 0.5 };
export const CROWN = { diameter: 0.22, height: 0.22 };

/** The space the stand and what is on it take, as the player meets it: an eight-sided block. */
export function prizeStand([x, y, z]: Place): THREE.BufferGeometry {
  const height = STAND.height + CROWN.height;
  return new THREE.CylinderGeometry(STAND.radius, STAND.radius, height, 8).translate(x, z + height / 2, -y);
}

export function standingPrize(library: MaterialLibrary, [x, y, z]: Place, kind: GreatPrize): THREE.Group {
  const group = new THREE.Group();
  const prize = kind === 'Crown' ? crown(library, CROWN) : new THREE.Mesh(thingShape(kind), new THREE.MeshLambertMaterial({ vertexColors: true }));
  prize.name = 'Great prize';
  prize.position.y = STAND.height;
  group.add(crownPedestal(library, STAND), prize);
  group.position.set(x, z, -y);
  return group;
}
