// The castle's materials: the library's pictures under the simplest lighting there is, which a phone draws quickly, with
// the light that was worked out beforehand for each corner.
import * as THREE from 'three';
import { createMaterialLibrary, type MaterialLibrary, type MaterialName } from '../materials/library';
import { lessRepeated, varietyOf } from '../materials/variedMaterial';
import { CARVED_STONE_RELIEF, createCastleLight, lightByCorner, type CastleLight } from './castleLight';
import type { CastleMaterial, MeshData } from './meshData';

export interface CastleMaterials {
  library: MaterialLibrary;
  light: CastleLight;
  get(name: CastleMaterial): THREE.Material;
  /** Puts a castle's own glass in the windows. */
  setGlass(inside: THREE.Material, outside: THREE.Material): void;
}

export function createCastleMaterials(seed: number): CastleMaterials {
  const library = createMaterialLibrary(seed);
  const light = createCastleLight();
  const made = new Map<CastleMaterial, THREE.Material>();
  return {
    library,
    light,
    get(name) {
      let material = made.get(name);
      if (!material) {
        const stone = name as MaterialName;
        const { map, normalMap } = library.get(stone);
        const [own, bumps] = [map!.clone(), normalMap!.clone()];
        // The castle's shapes carry lengths, not shares of a repeat.
        for (const texture of [own, bumps]) texture.repeat.setScalar(1 / library.span(stone));
        const lambert = new THREE.MeshLambertMaterial({ map: own, normalMap: bumps });
        if (stone === 'Carved stone') lambert.normalScale.setScalar(CARVED_STONE_RELIEF);
        material = lessRepeated(lightByCorner(lambert, light), varietyOf(library.get(stone)));
        material.name = name;
        // Thin walls keep the light out better if their backs cast the shadow too.
        material.shadowSide = THREE.DoubleSide;
        made.set(name, material);
      }
      return material;
    },
    setGlass(inside, outside) {
      made.set('Stained glass', inside);
      made.set('Stained glass from outside', outside);
    },
  };
}

export function castleGeometry({ positions, normals, uvs, light, index }: MeshData): THREE.BufferGeometry {
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.BufferAttribute(normals, 4, true))
    .setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
    .setAttribute('cornerLight', new THREE.BufferAttribute(light, 4, true))
    .setIndex(new THREE.BufferAttribute(index, 1));
}
