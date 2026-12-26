export type Symmetry = 'none' | 'mirror';

/** Where the castle stands: on a low rise in a valley, on a high rocky outcrop, or on a headland over the sea. */
export type SiteKind = 'valley' | 'crag' | 'coast';

/** What a castle is asked to have. Every property is filled in; `readRecipe` makes one from a partial request. */
export interface CastleRecipe {
  /** How many floors the castle has. Floor 1 is the ground floor. */
  floors: number;
  /** How many destination rooms there are besides the top room, which every castle has. */
  otherDestinationRooms: number;
  /** How many separate paths lead from the entrance to the top room. They share no room or junction on the way. */
  pathsToTopRoom: number;
  symmetry: Symmetry;
  /** For the terrain; the topology ignores it. */
  siteKind: SiteKind;
}

/** A recipe as written by hand or saved: anything left out takes its default. */
export type RecipeRequest = Partial<CastleRecipe>;

export type RecipeReading = { ok: true; recipe: CastleRecipe } | { ok: false; refusals: string[] };

/** What a recipe that says nothing asks for. A property added later gets the default that keeps old recipes' meaning. */
export const DEFAULT_RECIPE: CastleRecipe = {
  floors: 4,
  otherDestinationRooms: 4,
  pathsToTopRoom: 3,
  symmetry: 'none',
  siteKind: 'valley',
};

type CountProperty = 'floors' | 'otherDestinationRooms' | 'pathsToTopRoom';

/** The most of each that the generator is tested with; not a rule of the game. */
const COUNTS: Record<CountProperty, { name: string; least: number; tooFew: string; most: number }> = {
  floors: {
    name: 'floors',
    least: 2,
    tooFew: 'A castle needs at least 2 floors, so that the top room is above the entrance.',
    most: 12,
  },
  otherDestinationRooms: {
    name: 'other destination rooms',
    least: 0,
    tooFew: 'A castle cannot have fewer than 0 other destination rooms.',
    most: 24,
  },
  pathsToTopRoom: {
    name: 'paths to the top room',
    least: 1,
    tooFew: 'A castle needs at least 1 path to the top room, or nobody could reach it.',
    most: 8,
  },
};

function countRefusal(property: CountProperty, value: unknown): string | null {
  const { name, least, tooFew, most } = COUNTS[property];
  if (typeof value !== 'number' || !Number.isFinite(value)) return `The number of ${name} must be a whole number.`;
  const asked = `This recipe asks for ${value}.`;
  if (!Number.isInteger(value)) return `The number of ${name} must be a whole number. ${asked}`;
  if (value < least) return `${tooFew} ${asked}`;
  if (value > most) return `The generator makes at most ${most} ${name} for now. ${asked}`;
  return null;
}

/** Fills in a recipe's defaults, or refuses it with every reason it cannot be made. */
export function readRecipe(request: RecipeRequest): RecipeReading {
  const recipe: CastleRecipe = { ...DEFAULT_RECIPE, ...request };
  const refusals: string[] = [];
  for (const property of Object.keys(COUNTS) as CountProperty[]) {
    const refusal = countRefusal(property, recipe[property]);
    if (refusal) refusals.push(refusal);
  }
  if (recipe.symmetry !== 'none' && recipe.symmetry !== 'mirror') {
    refusals.push(`The symmetry must be "none" or "mirror". This recipe asks for "${String(recipe.symmetry)}".`);
  }
  if (!['valley', 'crag', 'coast'].includes(recipe.siteKind)) {
    refusals.push(`The site kind must be "valley", "crag" or "coast". This recipe asks for "${String(recipe.siteKind)}".`);
  }
  // A misspelled property would otherwise be ignored without a word.
  for (const property of Object.keys(request)) {
    if (!(property in DEFAULT_RECIPE)) refusals.push(`A castle recipe has no property called "${property}".`);
  }
  return refusals.length > 0 ? { ok: false, refusals } : { ok: true, recipe };
}
