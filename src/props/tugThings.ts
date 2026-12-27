// The ham that Dog and a guard pull at (docs/TUG.md): along x about its own middle, a metre long for its size of 1 m, with a
// bone out at each end for each of them to hold. One shape with its colours in its corners.
import * as THREE from 'three';
import { metres } from '../scale';
import { joined, tinted } from './pushThings';

const HAM = 0xc4604a;
const FAT = 0xf0d9b8;
const BONE = 0xf2ead6;
const STRING = 0x8a6a3a;

export function hamShape(): THREE.BufferGeometry {
  const m = metres;
  return joined([
    tinted(new THREE.SphereGeometry(1, 16, 11).scale(m(0.33), m(0.19), m(0.18)), HAM),
    tinted(new THREE.SphereGeometry(1, 16, 7, 0, Math.PI * 2, 0, 1.15).scale(m(0.345), m(0.2), m(0.19)), FAT),
    ...[-0.12, 0.02, 0.15].map((x) => tinted(new THREE.TorusGeometry(m(0.185), m(0.012), 5, 18).rotateY(Math.PI / 2).translate(m(x), 0, 0), STRING)),
    ...[-1, 1].flatMap((side) => [
      tinted(new THREE.CylinderGeometry(m(0.03), m(0.035), m(0.26), 8).rotateZ(Math.PI / 2).translate(side * m(0.42), 0, 0), BONE),
      ...[-1, 1].map((up) => tinted(new THREE.SphereGeometry(m(0.045), 8, 6).translate(side * m(0.55), up * m(0.03), 0), BONE)),
    ]),
  ]);
}

/** A strip on the floor, `long` across the way: a line to be pulled over. */
export const lineShape = (long: number): THREE.BufferGeometry => new THREE.PlaneGeometry(metres(0.12), long).rotateX(-Math.PI / 2);
