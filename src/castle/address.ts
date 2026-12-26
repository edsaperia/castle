import type { RecipeRequest, SiteKind, Symmetry } from '../recipe/recipe';
import { DEMO_RECIPE } from './createCastle';

/** What the page's address asks for: `castle.html?seed=12&floors=5&paths=3&rooms=6&symmetry=mirror&site=crag`. */
export interface Address {
  recipe: RecipeRequest;
  /** Left out, each visit to the page makes another castle. */
  seed?: number;
}

/** Anything left out is as the demo has it. A wrong value is passed on, for the recipe to refuse and say why. */
export function readAddress(search: string): Address {
  const address = new URLSearchParams(search);
  const recipe: RecipeRequest = { ...DEMO_RECIPE };
  for (const [name, property] of [['floors', 'floors'], ['paths', 'pathsToTopRoom'], ['rooms', 'otherDestinationRooms']] as const) {
    if (address.has(name)) recipe[property] = Number(address.get(name));
  }
  if (address.has('symmetry')) recipe.symmetry = address.get('symmetry') as Symmetry;
  if (address.has('site')) recipe.siteKind = address.get('site') as SiteKind;
  const seed = Number(address.get('seed') || NaN);
  return Number.isInteger(seed) ? { recipe, seed } : { recipe };
}
