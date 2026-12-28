import * as THREE from 'three';
import { brushwork, type BrushworkLook } from './brushwork';
import { boxHedge, gravel } from './garden';
import { meadowGrass } from './grass';
import { USUAL_STONE, type HouseStone } from './houseStone';
import { deriveSeed } from './noise';
import { ashlarWall, carvedStone, chequeredTileFloor, flagstoneFloor, roofSlates, rubbleWall } from './stone';
import { normalMap, type Surface } from './surface';
import { copper } from './copper';
import { gilding, plankFloor, roughTimber, tapestry, wroughtIron } from './timberMetalCloth';
import { brushworkWithTones } from './tones';
import { lessRepeated, repaintTones, varietyOf } from './variedMaterial';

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
  Copper: copper,
  Tapestry: tapestry,
  'Meadow grass': meadowGrass,
  Gravel: gravel,
  'Box hedge': boxHedge,
} satisfies Record<string, (seed: number, stone: HouseStone) => Surface>;

export type MaterialName = keyof typeof TILING_MATERIALS;
/** What a castle is built of, which each house has its own of (`houseStone.ts`). */
export const BUILT_OF = ['Ashlar wall', 'Carved stone', 'Flagstone floor', 'Chequered tile floor', 'Plank floor', 'Roof slates'] as const satisfies readonly MaterialName[];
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
  Copper: { stroke: 7, strength: 0.4, broken: 0.8 },
  Tapestry: { stroke: 7, strength: 0.4, broken: 0.6 },
  'Meadow grass': { stroke: 9, strength: 0.35, broken: 0.6 },
  Gravel: { stroke: 7, strength: 0.4, broken: 0.6 },
  'Box hedge': { stroke: 7, strength: 0.35, broken: 0.6 },
};

/** How the surfaces that are seen over large areas are kept from looking repeated (`variedMaterial.ts`). The rest are small, or figured cloth. */
const VARIED: Partial<Record<MaterialName, 'tones' | 'patches'>> = {
  'Ashlar wall': 'tones', 'Carved stone': 'tones', 'Rubble wall': 'tones', 'Flagstone floor': 'tones',
  'Chequered tile floor': 'tones', 'Plank floor': 'tones', 'Roof slates': 'tones', 'Meadow grass': 'tones', Gravel: 'tones', 'Box hedge': 'tones', 'Rough timber': 'patches',
};

/** `stone` is what the castle of a house is built of. The materials that have no part in that are the same for all. */
export function tilingSurface(name: MaterialName, seed: number, stone: HouseStone = USUAL_STONE): Surface {
  const own = deriveSeed(seed, name);
  const [surface, strokes] = [TILING_MATERIALS[name](own, stone), deriveSeed(own, 'brushwork')];
  if (VARIED[name] === 'tones') return brushworkWithTones(surface, strokes, BRUSHWORK[name]);
  surface.isInPatches = VARIED[name] === 'patches';
  return brushwork(surface, strokes, BRUSHWORK[name]);
}

/** A surface as a material needs it: with the way each pixel faces worked out from its relief. */
export interface SurfacePicture extends Omit<Surface, 'relief' | 'pieces'> { facing: Uint8ClampedArray }

export function surfacePicture({ relief, pieces: _, ...surface }: Surface): SurfacePicture {
  return { ...surface, facing: normalMap({ ...surface, relief }) };
}

export function texture(pixels: Uint8ClampedArray, { width, height, tiles }: Pick<Surface, 'width' | 'height' | 'tiles'>, isColour: boolean): THREE.DataTexture {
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

/**
 * The same material with other colours, as a house's livery dyes it (`livery.ts`): its normal map and the rest are
 * shared, so nothing is worked out again but the colours.
 */
export function withColours(material: THREE.MeshStandardMaterial, colour: Uint8ClampedArray, size: Pick<Surface, 'width' | 'height' | 'tiles'>): THREE.MeshStandardMaterial {
  const dyed = material.clone();
  dyed.map = texture(colour, size, true);
  Object.assign(dyed.map, { wrapS: material.map!.wrapS, wrapT: material.map!.wrapT });
  return dyed;
}

/** A Three.js material that shows a surface, with its normal map, and its glow if it has one. */
export const surfaceMaterial = (surface: Surface): THREE.MeshStandardMaterial => pictureMaterial(surfacePicture(surface));

export function pictureMaterial(surface: SurfacePicture): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    map: texture(surface.colour, surface, true),
    normalMap: texture(surface.facing, surface, false),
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
  /** Paints another picture over a material's own, of the same size and span, for whatever shows it. */
  repaint(name: MaterialName, picture: SurfacePicture): void;
  dispose(): void;
}

/** `ready` gives any of its pictures that have been drawn already, perhaps on another thread. They must be of the same seed. */
export function createMaterialLibrary(seed: number, ready: ReadonlyMap<MaterialName, SurfacePicture> = new Map()): MaterialLibrary {
  const made = new Map<MaterialName, { material: THREE.MeshStandardMaterial; span: number }>();
  const make = (name: MaterialName) => {
    let entry = made.get(name);
    if (!entry) {
      const surface = ready.get(name) ?? surfacePicture(tilingSurface(name, seed));
      entry = { material: pictureMaterial(surface), span: surface.span };
      entry.material.name = name;
      made.set(name, entry);
    }
    return entry;
  };
  return {
    seed,
    get: (name) => make(name).material,
    span: (name) => make(name).span,
    repaint(name, { colour, facing, tones, width, height, span }) {
      const { material, span: before } = make(name);
      const [map, bumps] = [material.map, material.normalMap] as THREE.DataTexture[];
      const own = varietyOf(material).tones;
      if (map.image.width !== width || map.image.height !== height || span !== before || !own || !tones) throw new Error(`Another ${name} can only take its place if it is as large`);
      for (const [shown, pixels] of [[map, colour], [bumps, facing]] as const) {
        (shown.image.data as Uint8Array).set(pixels);
        shown.needsUpdate = true;
      }
      repaintTones(own, tones);
    },
    dispose() {
      for (const { material } of made.values()) disposeMaterial(material);
      made.clear();
    },
  };
}
