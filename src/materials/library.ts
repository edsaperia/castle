import * as THREE from 'three';
import { deriveSeed } from './noise';
import { ashlarWall, carvedStone, chequeredTileFloor, flagstoneFloor, roofSlates, rubbleWall } from './stone';
import { normalMap, type Surface } from './surface';
import { gilding, plankFloor, roughTimber, tapestry, wroughtIron } from './timberMetalCloth';

/** Every material that repeats, by name. Each is a function from a seed to its surface. */
export const TILING_MATERIALS = {
  'Ashlar wall': ashlarWall,
  'Carved stone': carvedStone,
  'Rubble wall': rubbleWall,
  'Flagstone floor': flagstoneFloor,
  'Chequered tile floor': chequeredTileFloor,
  'Plank floor': plankFloor,
  'Roof slates': roofSlates,
  'Rough timber': roughTimber,
  'Wrought iron': wroughtIron,
  Gilding: gilding,
  Tapestry: tapestry,
} satisfies Record<string, (seed: number) => Surface>;

export type MaterialName = keyof typeof TILING_MATERIALS;
export const MATERIAL_NAMES = Object.keys(TILING_MATERIALS) as MaterialName[];

export const tilingSurface = (name: MaterialName, seed: number): Surface => TILING_MATERIALS[name](deriveSeed(seed, name));

function texture(pixels: Uint8ClampedArray, { width, height, tiles }: Surface, isColour: boolean): THREE.DataTexture {
  const result = new THREE.DataTexture(new Uint8Array(pixels.buffer as ArrayBuffer), width, height);
  result.colorSpace = isColour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  result.wrapS = result.wrapT = tiles ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  result.magFilter = THREE.LinearFilter;
  result.minFilter = THREE.LinearMipmapLinearFilter;
  result.generateMipmaps = true;
  result.anisotropy = 4;
  result.needsUpdate = true;
  return result;
}

/** A Three.js material that shows a surface, with its normal map, and its glow if it has one. */
export function surfaceMaterial(surface: Surface): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    map: texture(surface.colour, surface, true),
    normalMap: texture(normalMap(surface), surface, false),
    roughness: surface.roughness,
    metalness: surface.metalness,
  });
  if (surface.glow) {
    material.emissiveMap = texture(surface.glow, surface, true);
    material.emissive.set(0xffffff);
  }
  return material;
}

/** Frees a material and its textures. */
export function disposeMaterial(material: THREE.Material): void {
  if (material instanceof THREE.MeshStandardMaterial) {
    for (const map of [material.map, material.normalMap, material.emissiveMap]) map?.dispose();
  }
  material.dispose();
}

/** One seed's materials, each made the first time it is asked for and then shared. */
export interface MaterialLibrary {
  readonly seed: number;
  get(name: MaterialName): THREE.MeshStandardMaterial;
  /** The length one repeat of the material covers, in grid units. */
  span(name: MaterialName): number;
  dispose(): void;
}

export function createMaterialLibrary(seed: number): MaterialLibrary {
  const made = new Map<MaterialName, { material: THREE.MeshStandardMaterial; span: number }>();
  const make = (name: MaterialName) => {
    let entry = made.get(name);
    if (!entry) {
      const surface = tilingSurface(name, seed);
      entry = { material: surfaceMaterial(surface), span: surface.span };
      entry.material.name = name;
      made.set(name, entry);
    }
    return entry;
  };
  return {
    seed,
    get: (name) => make(name).material,
    span: (name) => make(name).span,
    dispose() {
      for (const { material } of made.values()) disposeMaterial(material);
      made.clear();
    },
  };
}
