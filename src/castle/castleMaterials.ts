// The castle's materials: the library's pictures under the simplest lighting there is, which a phone draws quickly, with
// the light that was worked out beforehand for each corner.
import * as THREE from 'three';
import type { MaterialLibrary, MaterialName } from '../materials/library';
import { lessRepeated, varietyOf } from '../materials/variedMaterial';
import { IVY_SHEET, ivyShift, paintIvy } from '../materials/ivy';
import type { Season } from '../sky/settings';
import { flowing } from '../props/water';
import { CARVED_STONE_RELIEF, createCastleLight, lightByCorner, type CastleLight } from './castleLight';
import { paintPlants, PLANT_SHEET } from './plantPictures';
import type { CastleMaterial, MeshData } from './meshData';
import { createWeather, streakMaterial, weathered, type Weather } from './weathering';

export interface CastleMaterials {
  library: MaterialLibrary;
  light: CastleLight;
  weather: Weather;
  get(name: Exclude<CastleMaterial, 'Stained glass' | 'Stained glass from outside'>): THREE.Material;
  /** What the ivy looks like. */
  setSeason(season: Season): void;
  /** Moves the water: the time in seconds. */
  flow(seconds: number): void;
}

/** `plants` is what `paintPlants` paints and `ivy` what `paintIvy` does, perhaps on another thread. */
export function createCastleMaterials(library: MaterialLibrary, plants: Uint8Array<ArrayBuffer> = paintPlants(1), ivy: Uint8Array<ArrayBuffer> = paintIvy(1)): CastleMaterials {
  const light = createCastleLight();
  const made = new Map<CastleMaterial, THREE.Material>();
  const weather = createWeather();
  const leaves = lightByCorner(cutOut(ivy, IVY_SHEET, 'Ivy'), light);
  made.set('Ivy', leaves);
  made.set('Rain streaks', streakMaterial(weather));
  const water = flowing(lightByCorner(new THREE.MeshLambertMaterial(), light));
  made.set('Water', water.material);
  return {
    library,
    light,
    weather,
    setSeason: (season) => { leaves.map!.offset.y = ivyShift(season); },
    flow: water.flow,
    get(name) {
      let material = made.get(name);
      if (!material && name === 'Ledge plants') made.set(name, material = lightByCorner(cutOut(plants, PLANT_SHEET, 'Ledge plants'), light));
      if (!material) {
        const stone = name as MaterialName;
        const { map, normalMap } = library.get(stone);
        const [own, bumps] = [map!.clone(), normalMap!.clone()];
        // The castle's shapes carry lengths, not shares of a repeat.
        for (const texture of [own, bumps]) texture.repeat.setScalar(1 / library.span(stone));
        const lambert = new THREE.MeshLambertMaterial({ map: own, normalMap: bumps });
        if (stone === 'Carved stone') lambert.normalScale.setScalar(CARVED_STONE_RELIEF);
        material = lessRepeated(WEATHERS.has(stone) ? weathered(lightByCorner(lambert, light), weather) : lightByCorner(lambert, light), varietyOf(library.get(stone)));
        material.name = name;
        // Thin walls keep the light out better if their backs cast the shadow too.
        material.shadowSide = THREE.DoubleSide;
        made.set(name, material);
      }
      return material;
    },
  };
}

/** What the outside walls are made of. */
const WEATHERS: ReadonlySet<MaterialName> = new Set(['Ashlar wall', 'Carved stone']);

/** A sheet of plants' pictures, clear round their leaves. */
function cutOut(pixels: Uint8Array<ArrayBuffer>, { width, height }: { width: number; height: number }, name: string): THREE.MeshLambertMaterial {
  const map = new THREE.DataTexture(pixels, width, height);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  const material = new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide });
  material.name = name;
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
