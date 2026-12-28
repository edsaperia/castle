// The castle's materials: the library's pictures under the simplest lighting there is, which a phone draws quickly, with
// the light that was worked out beforehand for each corner.
import * as THREE from 'three';
import type { MaterialLibrary, MaterialName, SurfacePicture } from '../materials/library';
import { lessRepeated, varietyOf } from '../materials/variedMaterial';
import { CLIMBER_SHEET, climberShift, paintClimbers } from '../materials/climbers';
import { paintFlowers, seasonShift } from '../materials/flowers';
import { flowerMaterial, sameOnBothSides } from '../props/flowerMaterial';
import { flowing } from '../props/water';
import type { Season } from '../sky/settings';
import { CARVED_STONE_RELIEF, createCastleLight, lightByCorner, type CastleLight } from './castleLight';
import { paintPlants, PLANT_SHEET } from './plantPictures';
import type { CastleMaterial, MeshData } from './meshData';
import { createWeather, streakMaterial, weathered, type Weather } from './weathering';

export interface CastleMaterials {
  library: MaterialLibrary;
  light: CastleLight;
  weather: Weather;
  get(name: Exclude<CastleMaterial, 'Stained glass' | 'Stained glass from outside'>): THREE.Material;
  /** Builds the next castle of other stone: the pictures of all in it that differs. The last castle changes with it. */
  rebuild(pictures: ReadonlyMap<MaterialName, SurfacePicture>): void;
  /** Other plants on the walls, from their sheet of pictures. The last castle's change with them. */
  replant(climbers: Uint8Array<ArrayBuffer>): void;
  /** What the climbers and the flowers look like. */
  setSeason(season: Season): void;
  /** Moves the water: the time in seconds. */
  flow(seconds: number): void;
}

/** `plants` is what `paintPlants` paints, `flowers` what `paintFlowers` does and `climbers` what `paintClimbers` does, perhaps on another thread. */
export function createCastleMaterials(library: MaterialLibrary, plants: Uint8Array<ArrayBuffer> = paintPlants(1), flowers: Uint8Array<ArrayBuffer> = paintFlowers(1), climbers: Uint8Array<ArrayBuffer> = paintClimbers(1)): CastleMaterials {
  const light = createCastleLight();
  const made = new Map<CastleMaterial, THREE.Material>();
  const weather = createWeather();
  const leaves = lightByCorner(cutOut(climbers, CLIMBER_SHEET, 'Climbers'), light);
  made.set('Climbers', leaves);
  made.set('Rain streaks', streakMaterial(weather));
  const water = flowing(lightByCorner(new THREE.MeshLambertMaterial(), light, false));
  made.set('Water', water.material);
  const inBloom = flowerMaterial('summer', flowers);
  made.set('Flowers', sameOnBothSides(lightByCorner(inBloom, light)));
  return {
    library,
    light,
    weather,
    flow: water.flow,
    rebuild(pictures) {
      for (const [name, picture] of pictures) {
        library.repaint(name, picture);
        // The castle's own copies show the same pixels, and each has to be told that they have changed.
        const { map, normalMap } = (made.get(name) ?? {}) as { map?: THREE.Texture; normalMap?: THREE.Texture };
        for (const copy of [map, normalMap]) if (copy) copy.needsUpdate = true;
      }
    },
    replant(climbers) {
      (leaves.map!.image as { data: Uint8Array }).data = climbers;
      leaves.map!.needsUpdate = true;
    },
    setSeason(season) {
      inBloom.map!.offset.y = seasonShift(season);
      leaves.map!.offset.y = climberShift(season);
    },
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
