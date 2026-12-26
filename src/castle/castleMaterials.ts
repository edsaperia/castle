// The castle's materials: the library's pictures under the simplest lighting there is, which a phone draws quickly, with
// the light that was worked out beforehand for each corner.
import * as THREE from 'three';
import type { MaterialLibrary, MaterialName } from '../materials/library';
import { lessRepeated, varietyOf } from '../materials/variedMaterial';
import { paintFlowers, seasonShift } from '../materials/flowers';
import { flowerMaterial, sameOnBothSides } from '../props/flowerMaterial';
import { flowing } from '../props/water';
import type { Season } from '../sky/settings';
import { CARVED_STONE_RELIEF, createCastleLight, lightByCorner, type CastleLight } from './castleLight';
import { paintPlants, PLANT_SHEET } from './plantPictures';
import type { MeshData } from './meshData';

export interface CastleMaterials {
  library: MaterialLibrary;
  light: CastleLight;
  get(name: MaterialName | 'Ledge plants' | 'Water' | 'Flowers'): THREE.Material;
  /** What the flowers look like. */
  setSeason(season: Season): void;
  /** Moves the water: the time in seconds. */
  flow(seconds: number): void;
}

/** `plants` is what `paintPlants` paints and `flowers` what `paintFlowers` does, perhaps on another thread. */
export function createCastleMaterials(library: MaterialLibrary, plants: Uint8Array<ArrayBuffer> = paintPlants(1), flowers: Uint8Array<ArrayBuffer> = paintFlowers(1)): CastleMaterials {
  const light = createCastleLight();
  const made = new Map<MaterialName | 'Ledge plants' | 'Water' | 'Flowers', THREE.Material>();
  const water = flowing(lightByCorner(new THREE.MeshLambertMaterial(), light));
  made.set('Water', water.material);
  const inBloom = flowerMaterial('summer', flowers);
  made.set('Flowers', sameOnBothSides(lightByCorner(inBloom, light)));
  return {
    library,
    light,
    flow: water.flow,
    setSeason: (season) => { inBloom.map!.offset.y = seasonShift(season); },
    get(name) {
      let material = made.get(name);
      if (!material && name === 'Ledge plants') made.set(name, material = lightByCorner(plantMaterial(plants), light));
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
  };
}

function plantMaterial(pixels: Uint8Array<ArrayBuffer>): THREE.MeshLambertMaterial {
  const map = new THREE.DataTexture(pixels, PLANT_SHEET.width, PLANT_SHEET.height);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  const material = new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide });
  material.name = 'Ledge plants';
  return material;
}

export function castleGeometry({ positions, normals, uvs, light, index }: MeshData): THREE.BufferGeometry {
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.BufferAttribute(normals, 4, true))
    .setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
    .setAttribute('cornerLight', new THREE.BufferAttribute(light, 4, true))
    .setIndex(new THREE.BufferAttribute(index, 1));
}
