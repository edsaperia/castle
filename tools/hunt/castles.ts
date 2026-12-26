// Which castles the hunter makes (docs/HUNTER.md): every other one is the demo's own grand recipe, and the rest go round a
// spread of recipes, sites, entrances, walls and symmetries.
import { DEMO_RECIPE } from '../../src/castle/createCastle';
import type { RecipeRequest } from '../../src/recipe/recipe';
import { USUAL_RECIPE } from '../../test/helpers/usualRecipe';

export interface HuntCase { name: string; recipe: RecipeRequest; seed: number }

/** The variations, each on the recipe named. */
export const SPREAD: readonly { name: string; recipe: RecipeRequest }[] = [
  { name: 'usual', recipe: USUAL_RECIPE },
  { name: 'grand rooms, crag, gatehouse', recipe: { ...DEMO_RECIPE, roomSizes: 'grand', siteKind: 'crag', entrance: 'gatehouse' } },
  { name: 'mirror, moat', recipe: { ...DEMO_RECIPE, symmetry: 'mirror', entrance: 'moat' } },
  { name: 'river, barbican', recipe: { ...DEMO_RECIPE, siteKind: 'river', entrance: 'barbican' } },
  { name: 'quarter turn, octagonal wall, porch', recipe: { ...USUAL_RECIPE, symmetry: 'quarterTurn', symmetryDegree: 'core', curtainWall: 'octagonal', entrance: 'porch' } },
  { name: 'gorge', recipe: { ...DEMO_RECIPE, siteKind: 'gorge' } },
  { name: 'coast, irregular wall', recipe: { ...DEMO_RECIPE, siteKind: 'coast', curtainWall: 'irregular' } },
  { name: 'magic', recipe: { ...DEMO_RECIPE, magic: 3, stairwells: 2 } },
  { name: 'four mirrors, concentric wall', recipe: { ...USUAL_RECIPE, symmetry: 'fourMirrors', curtainWall: 'concentric', entrance: 'gatehouse' } },
  { name: 'half turn, scales, octagonal wall', recipe: { ...DEMO_RECIPE, symmetry: 'halfTurn', scales: 2, curtainWall: 'octagonal' } },
  { name: 'small', recipe: { floors: 3, pathsToTopRoom: 2, otherDestinationRooms: 3, entrance: 'plain' } },
];

/** The demo's recipe on the even cases, and the spread in turn on the odd ones. Seeds are spread out from `first`. */
export function huntCases(count: number, first = 1): HuntCase[] {
  return Array.from({ length: count }, (_, i) => {
    const seed = first + i * 7919;
    if (i % 2 === 0) return { name: 'demo', recipe: DEMO_RECIPE, seed };
    const { name, recipe } = SPREAD[((i - 1) / 2) % SPREAD.length];
    return { name, recipe, seed };
  });
}
