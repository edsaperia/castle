// A small warm light on a face, for the shots between scenes: a film has one, however dark the castle. It is in the scene all
// the time, for a light that comes and goes has every shader made again; between shots it has no strength.
import * as THREE from 'three';
import { metres } from '../../scale';

export function createKeyLight() {
  const lamp = new THREE.PointLight(0xffc48a, 0, metres(5), 1.4);
  return {
    object: lamp,
    /** It is lit by nothing itself; the castle's view asks for a material with every object it is given. */
    material: new THREE.MeshLambertMaterial(),
    shine({ x, y, z }: { x: number; y: number; z: number }, strength: number) {
      lamp.position.set(x, y, z);
      lamp.intensity = strength;
    },
  };
}
