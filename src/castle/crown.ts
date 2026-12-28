// The great prize on its stand, in the middle of the top room: the crown, in the one castle that has it.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import type { GreatPrize } from '../play/carry';
import { crown, crownPedestal } from '../props/crown';
import { orreryParts } from '../props/lootThings';
import { thingShape } from '../props/playThings';
import { AFTER_GLOW, lootMaterial } from './lootGlow';
import type { Place } from './meshData';

export const STAND = { radius: 0.21, height: 0.5 };
export const CROWN = { diameter: 0.22, height: 0.22 };

/** The space the stand and what is on it take, as the player meets it: an eight-sided block. */
export function prizeStand([x, y, z]: Place): THREE.BufferGeometry {
  const height = STAND.height + CROWN.height;
  return new THREE.CylinderGeometry(STAND.radius, STAND.radius, height, 8).translate(x, z + height / 2, -y);
}

/** The orrery is still turning, each planet at its own pace, as it was when it was left. Nothing else a castle has moves of itself, so its places are worked out here. */
export function turnPrize(prize: THREE.Object3D, seconds: number): void {
  if (!prize.visible) return;
  for (const part of prize.children) {
    const { rounds } = part.userData as { rounds?: number };
    if (!rounds) continue;
    part.rotation.y = -(((seconds * rounds) / 60) % 1) * Math.PI * 2;
    part.updateMatrix();
    part.updateMatrixWorld(true);
  }
}

export function standingPrize(library: MaterialLibrary, [x, y, z]: Place, kind: GreatPrize): THREE.Group {
  const group = new THREE.Group();
  const prize = kind === 'Crown' ? crown(library, CROWN) : new THREE.Group();
  const material = lootMaterial();
  if (kind === 'Orrery') prize.add(...orreryParts().map(({ shape, rounds }) => Object.assign(new THREE.Mesh(shape, material), { userData: { rounds } })));
  else if (kind !== 'Crown') prize.add(new THREE.Mesh(thingShape(kind), material));
  // Over its own glow.
  prize.traverse((one) => { one.renderOrder = AFTER_GLOW; });
  prize.name = 'Great prize';
  prize.position.y = STAND.height;
  group.add(crownPedestal(library, STAND), prize);
  group.position.set(x, z, -y);
  return group;
}
