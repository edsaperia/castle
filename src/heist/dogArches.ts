// The castles where Dog's work lays on the castle's own cells (#94), found beforehand by script (tools/dogArches/) and kept
// as plain data, so that a castle whose seed is here is built with the arches its board needs the first time, at no cost.
// Any other castle goes without. Until the critical route asks for crossings itself, which does away with this.
import { CASTLES } from '../campaign/castles';
import type { RecipeRequest } from '../recipe/recipe';
import { DOG_ARCHES } from './dogArchesTable';

export interface DogArches {
  /** The campaign castle's id, and the seed of its plan. */
  readonly castle: string;
  readonly seed: number;
  /** The doorways that become arcades, each by its floor and its two cells. */
  readonly doorways: readonly { readonly floor: number; readonly between: readonly [string, string] }[];
}

/** Which campaign castle a recipe is, by its house, which none of them share. */
export const campaignCastleOf = (recipe: Pick<RecipeRequest, 'house'>): string | undefined =>
  recipe.house === undefined ? undefined : CASTLES.find((castle) => castle.recipe.house === recipe.house)?.id;

/** The doorways that become arcades in a castle of a recipe and a plan's seed, if any. */
export function dogArchesFor(recipe: Pick<RecipeRequest, 'house'>, seed: number, table: readonly DogArches[] = DOG_ARCHES): DogArches['doorways'] {
  const castle = campaignCastleOf(recipe);
  return table.find((one) => one.castle === castle && one.seed === seed)?.doorways ?? [];
}
