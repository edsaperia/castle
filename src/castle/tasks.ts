// The slow parts of making a castle, each with only plain data going in and coming out, so that they can be done on
// other threads (`workshop.ts`) while the page goes on.
import { MATERIAL_NAMES, surfacePicture, tilingSurface, type MaterialName, type SurfacePicture } from '../materials/library';
import type { LightPicture } from '../props/glazedCells';
import type { RecipeRequest } from '../recipe/recipe';
import { createCastle, packCastle, type PackedCastle } from './createCastle';
import { designsFor, glassSheet, paintTile, prepareGlazing } from './glassSheet';
import type { GlassTile } from './glassTiles';

/** Every castle is made of the same stone and timber: the materials of this seed. */
export const LIBRARY_SEED = 1;

export interface Glass { sheet: Uint8Array<ArrayBuffer>; pictures: LightPicture[] }

export const TASKS = {
  /** The whole castle, on its land. */
  castle: ({ recipe, seed }: { recipe: RecipeRequest; seed: number }): PackedCastle => packCastle(createCastle(recipe, seed)),

  /** The pictures of all the materials that repeat. */
  materials: (_: null): Map<MaterialName, SurfacePicture> =>
    new Map(MATERIAL_NAMES.filter((name) => name !== 'Rubble wall').map((name) => [name, surfacePicture(tilingSurface(name, LIBRARY_SEED))])),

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
