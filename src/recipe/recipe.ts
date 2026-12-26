export type Symmetry = 'none' | 'mirror';

/** What a castle is asked to have. Every property is filled in; `readRecipe` makes one from a partial request. */
export interface CastleRecipe {
  /** How many floors the castle has. Floor 1 is the ground floor. */
  floors: number;
  /** How many destination rooms there are besides the top room, which every castle has. */
  otherDestinationRooms: number;
  /** How many separate paths lead from the entrance to the top room. They share no room or junction on the way. */
  pathsToTopRoom: number;
  symmetry: Symmetry;
}

/** A recipe as written by hand or saved: anything left out takes its default. */
export type RecipeRequest = Partial<CastleRecipe>;

export type RecipeReading = { ok: true; recipe: CastleRecipe } | { ok: false; refusals: string[] };

export function readRecipe(_request: RecipeRequest): RecipeReading {
  return { ok: false, refusals: [] };
}
