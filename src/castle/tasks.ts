// The slow parts of making a castle, each with only plain data going in and coming out, so that they can be done on
// other threads (`workshop.ts`) while the page goes on.
import { createMaterialLibrary, MATERIAL_NAMES, surfacePicture, tilingSurface, type MaterialLibrary, type MaterialName, type SurfacePicture } from '../materials/library';
import type { LightPicture } from '../props/glazedCells';
import type { RecipeRequest } from '../recipe/recipe';
import { buildLand, buildStone, packLand, packStone, type PackedLand, type PackedStone } from './createCastle';
import { designsFor, glassSheet, paintTile, prepareGlazing } from './glassSheet';
import type { Model } from './furnish';
import type { GlassTile } from './glassTiles';
import { createModelMaker, type PackedModels } from './models';

/** Every castle is made of the same stone and timber: the materials of this seed. */
export const LIBRARY_SEED = 1;

export interface Glass { sheet: Uint8Array<ArrayBuffer>; pictures: LightPicture[] }

let library: MaterialLibrary | undefined;
let makeModels: ReturnType<typeof createModelMaker> | undefined;
const paintMaterials = () => new Map(MATERIAL_NAMES.filter((name) => name !== 'Rubble wall').map((name) => [name, surfacePicture(tilingSurface(name, LIBRARY_SEED))]));

export const TASKS = {
  /** The castle's plan, its stone and what is in it. */
  stone: ({ recipe, seed }: { recipe: RecipeRequest; seed: number }): PackedStone => packStone(buildStone(recipe, seed)),

  /** The land that the same castle stands on. */
  land: ({ recipe, seed }: { recipe: RecipeRequest; seed: number }): PackedLand => packLand(buildLand(recipe, seed)),

  /** The pictures of all the materials that repeat. */
  materials: (_: null): Map<MaterialName, SurfacePicture> => {
    const pictures = paintMaterials();
    // The furnishings are made with the same ones on this thread, and what is handed over is gone from here.
    library ??= createMaterialLibrary(LIBRARY_SEED, new Map([...pictures].map(([name, picture]) => [name, { ...picture, colour: picture.colour.slice(), facing: picture.facing.slice() }])));
    return pictures;
  },

  /** Some of the pieces that furnish rooms. */
  furnishings: (models: readonly Model[]): PackedModels => {
    makeModels ??= createModelMaker(library ??= createMaterialLibrary(LIBRARY_SEED));
    return makeModels(models);
  },

  /** The stained glass of one castle. Asked for with no tiles, it paints the sheets of panes that they will need. */
  glass: ({ seed, tiles }: { seed: number; tiles: readonly GlassTile[] }): Glass => {
    const designs = designsFor(seed);
    prepareGlazing(designs, LIBRARY_SEED);
    const pictures = tiles.map((tile) => paintTile(tile, designs, LIBRARY_SEED));
    return { sheet: glassSheet(pictures), pictures };
  },
} satisfies Record<string, (order: never) => unknown>;

export type TaskName = keyof typeof TASKS;
export type OrderFor<N extends TaskName> = Parameters<(typeof TASKS)[N]>[0];
export type ResultOf<N extends TaskName> = ReturnType<(typeof TASKS)[N]>;
