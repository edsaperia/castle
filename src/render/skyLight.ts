import * as THREE from 'three';
import type { Sky } from '../sky/sky';
import { skyward } from './skyDome';

export interface SkyLight {
  /** The sun or the moon. Its shadow camera is for the scene to set up; it looks at `direct.target`. */
  direct: THREE.DirectionalLight;
  ambient: THREE.HemisphereLight;
  fog: THREE.Fog;
  show(sky: Sky): void;
}

/** The sky's light and fog for a scene. `distance` is how far the direct light stands from what it lights. */
export function createSkyLight(scene: THREE.Scene, distance: number): SkyLight {
  const direct = new THREE.DirectionalLight();
  const ambient = new THREE.HemisphereLight();
  const fog = new THREE.Fog(0);
  scene.add(direct, direct.target, ambient);
  scene.fog = fog;
  return {
    direct,
    ambient,
    fog,
    show(sky) {
      direct.color.setHex(sky.direct.colour);
      direct.intensity = sky.direct.strength;
      direct.position.copy(direct.target.position).addScaledVector(skyward(sky.direct.direction), distance);
      ambient.color.setHex(sky.ambient.sky);
      ambient.groundColor.setHex(sky.ambient.ground);
      ambient.intensity = sky.ambient.strength;
      fog.color.setHex(sky.fog.colour);
      fog.near = sky.fog.near;
      fog.far = sky.fog.far;
    },
  };
}
