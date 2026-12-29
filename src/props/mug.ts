// A guard's mug: a wooden one with pewter hoops and a big handle, for his belt and his two paws (docs/GUARDS.md). About its
// middle, in grid units, its mouth up. As large as a paw, for it is to be seen across a hall.
import * as THREE from 'three';
import { metres } from '../scale';
import { joined, METAL, tinted } from './machineParts';

const [RADIUS, HIGH] = [metres(0.07), metres(0.16)] as const;
/** What is in it is the colour of the pot as it turned (src/minigames/brew/). */
const DRAUGHT = 0x8a5fc0;

export function mug(): THREE.BufferGeometry {
  const hoop = (y: number) => tinted(new THREE.CylinderGeometry(RADIUS * 1.07, RADIUS * 1.09, HIGH * 0.13, 12).translate(0, y * HIGH, 0), METAL.steel);
  return joined([
    tinted(new THREE.CylinderGeometry(RADIUS * 0.94, RADIUS * 1.06, HIGH, 12, 1, true), 0x9a6a3a), tinted(new THREE.CylinderGeometry(RADIUS * 0.8, RADIUS * 0.9, HIGH, 12, 1, true).scale(-1, 1, 1), 0x5d4028),
    tinted(new THREE.CircleGeometry(RADIUS * 1.05, 12).rotateX(Math.PI / 2).translate(0, -HIGH / 2, 0), 0x5d4028), tinted(new THREE.CircleGeometry(RADIUS * 0.88, 12).rotateX(-Math.PI / 2).translate(0, HIGH * 0.3, 0), DRAUGHT),
    hoop(-0.34), hoop(0.3), tinted(new THREE.TorusGeometry(HIGH * 0.3, HIGH * 0.075, 6, 12).translate(RADIUS * 1.35, 0, 0), METAL.steel),
  ]);
}
