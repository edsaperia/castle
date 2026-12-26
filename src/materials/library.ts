import * as THREE from 'three';
import { brushwork, type BrushworkLook } from './brushwork';
import { deriveSeed } from './noise';
import { ashlarWall, carvedStone, chequeredTileFloor, flagstoneFloor, roofSlates, rubbleWall } from './stone';
import { normalMap, type Surface } from './surface';
import { gilding, plankFloor, roughTimber, tapestry, wroughtIron } from './timberMetalCloth';
import { brushworkWithTones } from './tones';
import { lessRepeated } from './variedMaterial';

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

/** How each material takes the brush. The white stone is painted lightly, so that it still looks smooth. */
const BRUSHWORK: Record<MaterialName, BrushworkLook> = {
  'Ashlar wall': { stroke: 13, strength: 0.6, broken: 0.35 },
  'Carved stone': { stroke: 13, strength: 0.6, broken: 0.35 },
  'Rubble wall': { stroke: 11, strength: 0.65, broken: 0.7 },
  'Flagstone floor': { stroke: 11, strength: 0.65, broken: 0.55 },
  'Chequered tile floor': { stroke: 9, strength: 0.5, broken: 0.6 },
  'Plank floor': { stroke: 8, strength: 0.55, broken: 0.6, upright: true },
  'Roof slates': { stroke: 11, strength: 0.65, broken: 0.7 },
  'Rough timber': { stroke: 9, strength: 0.55, broken: 0.6, upright: true },
  'Wrought iron': { stroke: 11, strength: 0.6, broken: 0.8 },
  Gilding: { stroke: 11, strength: 0.6, broken: 0.8 },
  Tapestry: { stroke: 7, strength: 0.4, broken: 0.6 },
};

/** How the surfaces that are seen over large areas are kept from looking repeated (`variedMaterial.ts`). The rest are small, or figured cloth. */
const VARIED: Partial<Record<MaterialName, 'tones' | 'patches'>> = {
  'Ashlar wall': 'tones', 'Carved stone': 'tones', 'Rubble wall': 'tones', 'Flagstone floor': 'tones',
  'Chequered tile floor': 'tones', 'Plank floor': 'tones', 'Roof slates': 'tones', 'Rough timber': 'patches',
};

export function tilingSurface(name: MaterialName, seed: number): Surface {
  const own = deriveSeed(seed, name);
  const [surface, strokes] = [TILING_MATERIALS[name](own), deriveSeed(own, 'brushwork')];
  if (VARIED[name] === 'tones') return brushworkWithTones(surface, strokes, BRUSHWORK[name]);
  surface.isInPatches = VARIED[name] === 'patches';
  return brushwork(surface, strokes, BRUSHWORK[name]);
}

export function texture(pixels: Uint8ClampedArray, { width, height, tiles }: Surface, isColour: boolean): THREE.DataTexture {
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
  return lessRepeated(material, surface);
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
