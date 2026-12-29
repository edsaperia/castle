// The slow parts of making a castle, each with only plain data going in and coming out, so that they can be done on
// other threads (`workshop.ts`) while the page goes on.
import { createMaterialLibrary, MATERIAL_NAMES, surfacePicture, tilingSurface, type MaterialLibrary, type MaterialName, type SurfacePicture } from '../materials/library';
import { carryHouse, type HouseChoice } from '../houses';
import { stoneOf } from '../materials/houseStone';
import { climbersOf } from '../materials/housePlants';
import { paintFlowers } from '../materials/flowers';
import type { Surface } from '../materials/surface';
import { mergeSolids, packSolids, type PackedLevel, type Solids } from '../player/meshLevel';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Terrain } from '../terrain/terrain';
import type { LightPicture } from '../props/glazedCells';
import type { Means, RecipeRequest } from '../recipe/recipe';
import { buildLand, castleSolids, packLand, packShape, planFor, terrainFor, type PackedLand, type PackedShape, type Planned } from './createCastle';
import { dressCastle } from './dressCastle';
import { designsFor, glassSheet, paintTile, prepareGlazing } from './glassSheet';
import { FEATURES } from './features';
import type { FurnishingKind, Model } from './furnish';
import type { GlassTile } from './glassTiles';
import { createModelMaker, type PackedModels } from './models';
import { paintPlants } from './plantPictures';

/** The materials of every castle are made from this seed. Castles differ in them only by whose they are (`houseStone.ts`). */
export const LIBRARY_SEED = 1;

export interface Glass { sheet: Uint8Array<ArrayBuffer>; pictures: LightPicture[] }

type Pictures = Map<MaterialName, SurfacePicture>;
/** The castle has no rubble. */
const IN_CASTLE = MATERIAL_NAMES.filter((name) => name !== 'Rubble wall');
/** What the furnishings are made with. A thread that lacks one of these paints it for itself. */
export const FOR_FURNISHINGS: readonly MaterialName[] = ['Rough timber', 'Wrought iron', 'Gilding', 'Tapestry'];
/** The materials in two shares of about the same work: the first with all that the furnishings need. */
export const MATERIAL_SHARES: readonly (readonly MaterialName[])[] = (() => {
  const second: readonly MaterialName[] = ['Ashlar wall', 'Carved stone', 'Meadow grass', 'Gravel', 'Box hedge'];
  return [IN_CASTLE.filter((name) => !second.includes(name)), second];
})();
/** Pieces that share pictures are made on one thread, so that each picture is painted once: the first for all the rest. */
export const CREWS: readonly (readonly FurnishingKind[])[] = [[], ['Tapestry'], ['Landscape painting', 'Portrait painting', 'Banner']];
export const crewFor = ({ kind }: Model): number => Math.max(0, CREWS.findIndex((kinds) => kinds.includes(kind)));

/** The pictures this thread has. The library looks here before it paints. */
const known: Pictures = new Map();
let library: MaterialLibrary | undefined;
let makeModels: ReturnType<typeof createModelMaker> | undefined;
/** The land grown ahead, before the castle has a plan. */
let grown: { key: string; terrain: Terrain } | undefined;
const terrainKey = (recipe: RecipeRequest, seed: number) => `${recipe.siteKind} ${recipe.ground} ${seed}`;

/** The castle to make, and whether it is built round its seed's heist. */
export interface Wanted { recipe: RecipeRequest; seed: number; isHeist?: boolean }

/** How many seeds after the one asked for a castle's plan may be of (`SEEDS_TRIED` in createCastle.ts, and a heist's search past it). */
const PLANS_ONWARD = 64;

/** The last plan made, for the stone that is asked for next. It is used once, for then it is given away. */
let planned: { key: string; planned: Planned } | undefined;

export const TASKS = {
  /** The castle's plan, to show while the rest is made, and for the threads that need it. */
  plan: ({ recipe, seed, isHeist }: Wanted): FloorPlan => {
    carryHouse(seed, PLANS_ONWARD);
    planned = { key: JSON.stringify([recipe, seed, isHeist]), planned: planFor(recipe, seed, isHeist) };
    return planned.planned.plan;
  },

  /** The castle's plan, its stone and what is in it, and all that is solid of it, for `level`, but the door leaves that stand open (`withLeaves`). */
  stone: ({ recipe, seed, isHeist }: Wanted): PackedShape & { solids: Solids } => {
    // Whose castle it is, for its livery and its stone animals, whatever seed its plan moves on to.
    carryHouse(seed, PLANS_ONWARD);
    const ready = planned?.key === JSON.stringify([recipe, seed, isHeist]) ? planned.planned : planFor(recipe, seed, isHeist);
    planned = undefined;
    const dressed = ready.dressed ?? dressCastle(ready.plan);
    return { ...packShape(dressed), solids: mergeSolids(castleSolids(dressed, false)) };
  },

  /** How the player meets what is solid. */
  level: (solids: Solids): PackedLevel => packSolids(solids),

  /** Grows the land of a seed ahead, for `land` on the same thread. */
  terrain: ({ recipe, seed }: { recipe: RecipeRequest; seed: number }): null => {
    grown = { key: terrainKey(recipe, seed), terrain: terrainFor(recipe, seed) };
    return null;
  },

  /** The land that a planned castle stands on. */
  land: ({ recipe, plan }: { recipe: RecipeRequest; plan: FloorPlan }): PackedLand => {
    const terrain = grown?.key === terrainKey(recipe, plan.seed) ? grown.terrain : terrainFor(recipe, plan.seed);
    grown = undefined;
    return packLand(buildLand(recipe, plan.seed, { plan, terrain }));
  },

  /** The pictures of some materials that repeat, or of all that a castle has: its own house's, if it is somebody's. */
  materials: ({ names, house }: { names?: readonly MaterialName[]; house?: HouseChoice }): Pictures => {
    const pictures: Pictures = new Map((names ?? IN_CASTLE).map((name) => [name, surfacePicture(tilingSurface(name, LIBRARY_SEED, stoneOf(house)))]));
    // The furnishings may be made with the same ones on this thread, and what is handed over is gone from here.
    for (const name of FOR_FURNISHINGS) if (pictures.has(name)) known.set(name, structuredClone(pictures.get(name)!));
    return pictures;
  },

  /** Lends this thread pictures that another has painted. */
  lend: (pictures: Pictures): null => {
    for (const [name, picture] of pictures) known.set(name, picture);
    return null;
  },

  /** The picture that a feature paints for a castle. */
  paint: ({ feature, seed }: { feature: string; seed: number }): Surface => FEATURES.find(({ name }) => name === feature)!.paint!(seed),

  /** The picture of the plants on the ledges, the same for every castle. */
  plants: (_: null): Uint8Array<ArrayBuffer> => paintPlants(LIBRARY_SEED),

  /** The picture of the flowers in the gardens, in all seasons, the same for every castle. */
  flowers: (_: null): Uint8Array<ArrayBuffer> => paintFlowers(LIBRARY_SEED),

  /** The picture of what grows on a castle's walls, in all seasons: its own house's plant, or the ivy and the wisteria of all the others. */
  climbers: ({ house }: { house?: HouseChoice }): Uint8Array<ArrayBuffer> => climbersOf(house, LIBRARY_SEED),

  /** Some of the pieces that furnish rooms. */
  furnishings: (models: readonly Model[]): PackedModels => {
    makeModels ??= createModelMaker(library ??= createMaterialLibrary(LIBRARY_SEED, known));
    return makeModels(models);
  },

  /** The stained glass of one castle. Asked for with no tiles, it paints the sheets of panes that they will need. */
  glass: ({ seed, tiles, means }: { seed: number; tiles: readonly GlassTile[]; means?: Means }): Glass => {
    const designs = designsFor(seed, means);
    prepareGlazing(designs, LIBRARY_SEED, seed);
    const pictures = tiles.map((tile) => paintTile(tile, designs, LIBRARY_SEED, seed));
    return { sheet: glassSheet(pictures), pictures };
  },
} satisfies Record<string, (order: never) => unknown>;

export type TaskName = keyof typeof TASKS;
export type OrderFor<N extends TaskName> = Parameters<(typeof TASKS)[N]>[0];
export type ResultOf<N extends TaskName> = ReturnType<(typeof TASKS)[N]>;
