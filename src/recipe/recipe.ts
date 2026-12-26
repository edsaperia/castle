import { MOTIONS, sectorPaths, SYMMETRIES, type Symmetry } from '../symmetry/symmetry';

export type { Symmetry };

/**
 * How much of the castle the symmetry holds for.
 *
 * - `outline`: the curtain wall and its towers. Everything inside is free.
 * - `routes`: those, and the routes to the top room with every place the topology asks for. The castle's own rooms are free.
 * - `core`: the routes, and everything in the keep, the hall and between them and the gate. The wings are free, and so is their wall.
 * - `nearly`: everything is where its image is, but the inner walls and doors of the castle's own rooms vary a little.
 * - `full`: everything.
 */
export type SymmetryDegree = 'outline' | 'routes' | 'core' | 'nearly' | 'full';

/**
 * The shape of the curtain wall.
 *
 * - `square`: the largest near-square rectangle that fits the site.
 * - `octagonal`: with the corners cut off.
 * - `irregular`: following the edge of the site.
 * - `concentric`: two rings, with an outer bailey between them.
 */
export type CurtainWall = 'square' | 'octagonal' | 'irregular' | 'concentric';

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
  /** Without symmetry it makes no difference. */
  symmetryDegree: SymmetryDegree;
  curtainWall: CurtainWall;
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
  symmetryDegree: 'full',
  curtainWall: 'square',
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

/** The values a property may have, for the ones that are chosen from a list. */
const CHOICES = {
  symmetry: { name: 'symmetry', values: SYMMETRIES },
  symmetryDegree: { name: 'degree of symmetry', values: ['outline', 'routes', 'core', 'nearly', 'full'] },
  curtainWall: { name: 'curtain wall', values: ['square', 'octagonal', 'irregular', 'concentric'] },
  siteKind: { name: 'site kind', values: ['valley', 'crag', 'coast'] },
} as const satisfies Partial<Record<keyof CastleRecipe, { name: string; values: readonly string[] }>>;

function choiceRefusal(property: keyof typeof CHOICES, value: unknown): string | null {
  const { name, values } = CHOICES[property];
  if ((values as readonly unknown[]).includes(value)) return null;
  const quoted = values.map((one) => `"${one}"`);
  return `The ${name} must be ${quoted.slice(0, -1).join(', ')} or ${quoted.at(-1)}. This recipe asks for "${String(value)}".`;
}

/** The symmetry of the castle's routes: with an outline alone, they have none. */
export const routeSymmetry = ({ symmetry, symmetryDegree }: Pick<CastleRecipe, 'symmetry' | 'symmetryDegree'>): Symmetry =>
  (symmetryDegree === 'outline' ? 'none' : symmetry);

/** Why each symmetry about the castle's middle can only have some numbers of paths. */
const PATH_RULES: Partial<Record<Symmetry, string>> = {
  axisMirror: 'A mirror across an axis needs an even number of paths, because the grid has no corridor along its axes for a middle one.',
  halfTurn: 'A half turn swaps the paths in pairs, so it needs an even number of them.',
  quarterTurn: 'A quarter turn moves each path on to the next in fours, so the number of paths must be 4 or 8.',
  twoMirrors: 'Two mirrors give each path an image across the castle, so they need an even number of paths.',
  fourMirrors: 'Four mirrors repeat each path in fours or eights, so the number of paths must be 4 or 8.',
  eightfold: 'An eightfold castle repeats each path in fours, so the number of paths must be 4 or 8.',
};

/**
 * How many rooms must stand in the castle's very middle, where a room is its own image. A symmetry with a turn repeats
 * every other room at least this often: by twos for a half turn or two mirrors, by fours with a quarter turn.
 */
export function middleRooms(symmetry: Symmetry, rooms: number): number {
  if (symmetry === 'halfTurn' || symmetry === 'twoMirrors') return rooms % 2;
  return symmetry === 'quarterTurn' || symmetry === 'fourMirrors' || symmetry === 'eightfold' ? rooms % 4 : 0;
}

/** Why this symmetry can't be had with these numbers. They must each be fine by themselves. */
function symmetryRefusals(recipe: CastleRecipe): string[] {
  const { pathsToTopRoom: paths, otherDestinationRooms: rooms, floors } = recipe;
  const wall = recipe.symmetry === 'eightfold' && recipe.curtainWall !== 'octagonal' && recipe.curtainWall !== 'concentric'
    ? [`An eightfold castle needs an eight-sided curtain wall: "octagonal" or "concentric". This recipe asks for "${recipe.curtainWall}".`] : [];
  const symmetry = routeSymmetry(recipe);
  const rule = PATH_RULES[symmetry];
  if (!rule) return wall;
  const refusals = sectorPaths(symmetry, paths) ? wall : [...wall, `${rule} This recipe asks for ${paths}.`];
  const middle = middleRooms(symmetry, rooms);
  if (middle > floors - 2) {
    const group = MOTIONS[symmetry].some(({ aa }) => aa === 0) ? 'fours' : 'pairs';
    const places = floors - 2;
    refusals.push(`With this symmetry other destination rooms come in ${group}, except one in the middle of each floor between the first and the last. `
      + `This recipe asks for ${rooms}, which would need ${middle} there, and has ${places === 0 ? 'no such floor' : places === 1 ? '1 such floor' : `${places} such floors`}.`);
  }
  return refusals;
}

/** Fills in a recipe's defaults, or refuses it with every reason it cannot be made. */
export function readRecipe(request: RecipeRequest): RecipeReading {
  const recipe: CastleRecipe = { ...DEFAULT_RECIPE, ...request };
  const refusals: string[] = [];
  for (const property of Object.keys(COUNTS) as CountProperty[]) {
    const refusal = countRefusal(property, recipe[property]);
    if (refusal) refusals.push(refusal);
  }
  for (const property of Object.keys(CHOICES) as (keyof typeof CHOICES)[]) {
    const refusal = choiceRefusal(property, recipe[property]);
    if (refusal) refusals.push(refusal);
  }
  if (refusals.length === 0) refusals.push(...symmetryRefusals(recipe));
  // A misspelled property would otherwise be ignored without a word.
  for (const property of Object.keys(request)) {
    if (!(property in DEFAULT_RECIPE)) refusals.push(`A castle recipe has no property called "${property}".`);
  }
  return refusals.length > 0 ? { ok: false, refusals } : { ok: true, recipe };
}
