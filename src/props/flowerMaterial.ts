// The flower pictures (`src/materials/flowers.ts`) as a Three.js material.
import * as THREE from 'three';
import { FLOWER_SHEET, paintFlowers, seasonShift } from '../materials/flowers';
import type { Season } from '../sky/settings';

let painted: Uint8Array<ArrayBuffer> | undefined;

/** Its season is where its picture is moved to: `map.offset.y` is `seasonShift(season)`. */
export function flowerMaterial(season: Season, pixels: Uint8Array<ArrayBuffer> = (painted ??= paintFlowers(1))): THREE.MeshLambertMaterial {
  const map = new THREE.DataTexture(pixels, FLOWER_SHEET.width, FLOWER_SHEET.height);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.offset.y = seasonShift(season);
  map.needsUpdate = true;
  const material = new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide });
  material.name = 'Flowers';
  return material;
}

/** Lights the backs of cards as their fronts are: from above. It keeps what else has been done to the material before. */
export function sameOnBothSides<T extends THREE.Material>(material: T): T {
  const [before, key] = [material.onBeforeCompile, material.customProgramCacheKey()];
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  material.customProgramCacheKey = () => `${key} same on both sides`;
  return material;
}
