import { HOUSE_NAMES, type HouseChoice } from '../houses';
import { MACHINE_NAMES, type MachineChoice } from '../machines/names';
import { MOTIONS, sectorPaths, SYMMETRIES, type Symmetry } from '../symmetry/symmetry';
import { criticalRefusals, type CriticalRoute } from './criticalRoute';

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

/** How large the castle's own rooms are: `large` and `grand` castles have fewer, larger and odder ones, and halls several floors high. */
export type RoomSizes = 'usual' | 'large' | 'grand';

/** Where the castle stands: on a low rise in a valley, on a high rocky outcrop, on a headland over the sea, across a river or across a gorge. */
export type SiteKind = 'valley' | 'crag' | 'coast' | 'river' | 'gorge';

/**
 * What stands before the castle's gates.
 *
 * - `plain`: a gate in the flat wall.
 * - `gatehouse`: two round towers forward of the wall, with a deep arched passage between them.
 * - `moat`: a gatehouse behind a moat, or a dry ditch on high ground, with a lowered drawbridge.
 * - `barbican`: those, and a walled forecourt beyond the bridge with a gate of its own.
 * - `porch`: a tall carved porch at the head of a wide flight of steps, as before a palace.
 * - `any`: whichever suits the castle, by its seed.
 */
export type EntranceChoice = 'plain' | 'gatehouse' | 'moat' | 'barbican' | 'porch' | 'any';

/** How many walkways at height a castle has: galleries round its halls, balconies, and stairs up the walls of its courts. */
export type Walkways = 'none' | 'some' | 'many';

export type ChapelChoice = 'any' | 'long';

/** `one`: a heist's castle has a tower for its climber to go up the outside of, to an open window, whatever its own walls have: on the fourth floor, or the top one of a lower castle. `low`: on the third floor, however high the castle. */
export type ClimbingTowerChoice = 'none' | 'one' | 'low';

export type GroundChoice = 'any' | 'green';

/** The grand features that a heist can be made to go through, so far. */
export type GrandFeature = 'none' | 'great hall' | 'great tower' | 'cloister' | 'stairwell' | 'great kitchen' | 'hall over water';

export type LootChoice = 'chance' | 'everyRound';

/** Whose loot a castle has (src/heist/loot.ts): a castle of the campaign's own, by its id, or things drawn from all of them. */
export const HOARDS = ['mixed', 'mousehold', 'belfry-crag', 'houndsmoor', 'goosemere', 'bearbridge', 'owlscar', 'foxhall'] as const;
export type Hoard = (typeof HOARDS)[number];
/**
 * What the house can afford, from poor to rich (#213): what stands and hangs in every room, its cloth and its dyes
 * (`src/castle/means.ts`). `any`: the furnishing goes by what a room is for, and by nothing else.
 */
export const MEANS = ['any', 'poor', 'plain', 'comfortable', 'fine', 'rich', 'richest'] as const;
export type Means = (typeof MEANS)[number];
/**
 * Where a castle keeps whoever is locked up in it: a gaoler's `dungeon`, with cells; or, for one who lives there and has been
 * sent to bed without supper, their `own room`, with somebody of the house asleep outside its door (docs/UNDERGROUND.md).
 */
export const KEPT_IN = ['dungeon', 'own room'] as const;
export type KeptIn = (typeof KEPT_IN)[number];
/** What a strongroom's door may be opened by. Each has a line in `OPENS` in `src/castle/strongroom.ts`. */
export const STRONGROOM_OPENERS = ['clock', 'mill', 'family'] as const;
export type StrongroomOpener = (typeof STRONGROOM_OPENERS)[number];
/** Those whose heist ends in it, with its words in `src/heist/vaultWords.ts` (docs/STRONGROOM.md, *The last scene*). With any other the great prize is in the top room still, and the heist ends there. */
export const VAULTS_IN_HEISTS = ['clock', 'mill', 'family'] as const satisfies readonly StrongroomOpener[];
export type VaultInHeists = (typeof VAULTS_IN_HEISTS)[number];
export const isVaultInHeists = (opener: StrongroomChoice | undefined): opener is VaultInHeists => (VAULTS_IN_HEISTS as readonly unknown[]).includes(opener);
export type StrongroomChoice = 'none' | StrongroomOpener;

/** How many of a castle's outside walls have buttresses against them, and flying buttresses to walk under. */
export type ButtressChoice = 'none' | 'some' | 'many';

/** What a castle is asked to have. Every property is filled in; `readRecipe` makes one from a partial request. */
export interface CastleRecipe {
  /** How far the castle may reach from its middle, in grid units of 2 m: 24 is the usual castle, about 96 m across, and 14 a small one. */
  size: number;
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
  roomSizes: RoomSizes;
  /** `long`: where rooms are larger than usual, one of them is laid out as a chapel, long and tall, if there is space. `any`: the best room there happens to be is furnished as one. */
  chapel: ChapelChoice;
  /** How many towers of several cells, reserved for rooms of their own, rise over the rest of the castle. */
  greatTowers: number;
  /** How many storeys the great towers may stand over the castle's top floor, and a tower that is its grand feature does. Without either it makes no difference. */
  towerRise: number;
  /** How many of the paths climb several floors by one open stairwell. */
  stairwells: number;
  /** The most times that any route goes down a floor on its way to the top. At least one route does it that often. */
  descents: number;
  /** How many blocks of rooms are carried on arches over open space. */
  greatArches: number;
  /** At how many sizes the castle's shape repeats: 1 for its wall alone, 2 for its keep too, 3 for its great towers too. */
  scales: number;
  /**
   * How far what is built may break the rules of building. 1: arches need no piers. 2: stairwells need no walls. 3: great
   * towers carry others on a stem.
   */
  magic: number;
  /** They are put on a plan once it is finished, wherever it has places for them, so the rest of it is the same without. */
  walkways: Walkways;
  /** The most courts that have a cloister round them: a vaulted walk, open by arches to a garden in its middle. Each needs a court of 3 cells by 3 or larger, open above, which not every castle has. */
  cloisters: number;
  /** They stand where the finished castle has space for them, so its rooms and its routes are the same without. */
  buttresses: ButtressChoice;
  /** How many floors may have rooms below the ground: crypts, cellars, store rooms, sunken halls and light wells. The rest of the castle is the same without. */
  floorsBelow: number;
  /** For the terrain; the topology ignores it. */
  siteKind: SiteKind;
  /** `green`: its site is never under snow, however high the land. `any`: as the land has it. */
  ground: GroundChoice;
  /** The floor plan is the same whatever it is: it is laid out before the finished plan's gates (`src/entrance/`). */
  entrance: EntranceChoice;
  /** Whose castle it is: whose guards walk it, and whose arms are on its cloths, shields and windows. `none`: arms rolled from its seed. The plan is the same whatever it is. */
  house: HouseChoice;
  /** The rooms and ways that a heist's plan uses, which the castle is built round, or none. What can't be had of them is left out. */
  criticalRoute: CriticalRoute | null;
  /** How many rounds a heist has here, each deeper in than the last. Without a heist it makes no difference. */
  rounds: number;
  /** Who of a heist's crew is locked up in its dungeon, to be sprung in the first round, or nobody. Without a heist it makes no difference. */
  frees: Captive | null;
  /** Whether whoever is locked up is the whole of the first round, freed by the shortest way that the castle can give, and the rest of the heist comes after: 1, or 0 for a first round with something else in it before the jail (#161, X241). */
  freesFirst: number;
  /** How many scenes past the guards a heist has here: at most one in a round, none where no room suits, and fewer than the rounds go in the later ones. Without a heist it makes no difference. */
  watches: number;
  /** At most so many rooms of a heist where the ways of two of the crew cross (docs/CRITICAL_ROUTE.md). */
  crossings: number;
  /** At most so many of those that Fox looks down into, from a gallery outside a room of his own a floor above. */
  overlooks: number;
  /** Whether those of a heist's crew who have a way of their own (docs/WAYS.md) are to go by it where they can: 1, or 0 for everybody on foot. */
  ownWays: number;
  /** Whether a heist asks for a high bridge on Fox's way after Bat's first scene, to be let down for the night (docs/WAYS.md): 1, or 0 for whatever its castle gives. */
  highBridges: number;
  /** Whether the mill's water stands in a cellar beside it for as long as the mill goes (docs/MACHINES.md, *The wet cellar*): 1, in a heist's castle with a mill that has space for one. */
  wetCellar: number;
  /** Whether a heist is to have short walks between the things that happen in it (docs/heist/short-walks.md), and the best of how many castles it is had in: each takes as long to plan as one. 0 for whatever its castle gives. */
  shortWalks: number;
  /** `everyRound`: a heist always has something to take in each round. `chance`: its first may have nothing. Without a heist it makes no difference. */
  loot: LootChoice;
  /** Whose loot is in it, and so what its great prize is, on the stand in the top room. The castle is the same whichever it is. */
  hoard: Hoard;
  /** What the house can afford. The floor plan is the same whatever it is. */
  means: Means;
  /** Where whoever is locked up there is kept. Without a heist it makes no difference. */
  keptIn: KeptIn;
  /** The rest of the castle is the same without. Without a heist whose climber comes in by a window it makes no difference. */
  climbingTower: ClimbingTowerChoice;
  /** What the castle is to be remembered by (#213). A heist has a stop in it, and its room is laid out for that. Without a heist it makes no difference. */
  grandFeature: GrandFeature;
  /** Which working machine it has (docs/MACHINES.md), where it has space for it. The plan is the same whatever it is. */
  machine: MachineChoice;
  /** Where those whose castle it is are for the length of a heist (docs/heist/at-home.md). The plan is the same whatever it is, but that a heist where they are asleep by day has the best bedchamber in its last round. */
  household: HouseholdChoice;
  /** Whether it has a strongroom (#407), a vault on its lowest floor that nobody opens alone, and what opens its door: the star clock as it strikes, the mill stopped, whose water stands before it (docs/MACHINES.md, *The wet cellar*), or all four of the crew, where it is the fox's own family's. Without a heist it makes no difference, and the rest of the plan is the same whatever it is. */
  strongroom: StrongroomChoice;
}

/** `any`: nothing is said of them. `on the lake`: out on the water, all but one, until breakfast. `asleep by day`: in a few of its bedchambers, with the curtains drawn, till dusk; a heist then has the best bedchamber in its last round. `asleep until spring`: in their beds, with the castle put up for the winter (docs/ASLEEP.md). `asleep by night`: all of them, in very small beds, and nothing wakes them. `out hunting`: all of them, since breakfast, till the horns come home. */
export const HOUSEHOLDS = ['any', 'on the lake', 'asleep by day', 'asleep until spring', 'asleep by night', 'out hunting'] as const;
export type HouseholdChoice = (typeof HOUSEHOLDS)[number];

/** Those who can be locked up: the fox comes for them. */
export const CAPTIVES = ['mouse', 'bat', 'dachshund'] as const;
export type Captive = (typeof CAPTIVES)[number];

/** A recipe as written by hand or saved: anything left out takes its default. */
export type RecipeRequest = Partial<CastleRecipe>;

export type RecipeReading = { ok: true; recipe: CastleRecipe } | { ok: false; refusals: string[] };

/** What a recipe that says nothing asks for. A property added later gets the default that keeps old recipes' meaning. */
export const DEFAULT_RECIPE: CastleRecipe = {
  size: 24,
  floors: 4,
  otherDestinationRooms: 4,
  pathsToTopRoom: 3,
  symmetry: 'none',
  symmetryDegree: 'full',
  curtainWall: 'square',
  roomSizes: 'usual',
  chapel: 'any',
  greatTowers: 0,
  towerRise: 2,
  stairwells: 0,
  descents: 0,
  greatArches: 0,
  scales: 1,
  magic: 0,
  walkways: 'none',
  cloisters: 0,
  buttresses: 'none',
  floorsBelow: 0,
  siteKind: 'valley',
  ground: 'any',
  entrance: 'plain',
  house: 'none',
  criticalRoute: null,
  rounds: 3,
  frees: null,
  watches: 3,
  crossings: 0,
  overlooks: 0,
  ownWays: 0,
  highBridges: 0,
  freesFirst: 0,
  wetCellar: 0,
  shortWalks: 0,
  loot: 'chance',
  hoard: 'mixed',
  means: 'any',
  keptIn: 'dungeon',
  climbingTower: 'none',
  grandFeature: 'none',
  machine: 'none',
  household: 'any',
  strongroom: 'none',
};

type CountProperty = 'size' | 'rounds' | 'watches' | 'crossings' | 'overlooks' | 'shortWalks' | 'ownWays' | 'highBridges' | 'freesFirst' | 'wetCellar' | 'floors' | 'otherDestinationRooms' | 'pathsToTopRoom' | 'greatTowers' | 'towerRise' | 'stairwells' | 'descents' | 'greatArches' | 'scales' | 'magic' | 'cloisters' | 'floorsBelow';

/** The most of each that the generator is tested with; not a rule of the game. */
const COUNTS: Record<CountProperty, { name: string; least: number; tooFew: string; most: number }> = {
  size: { name: 'units from its middle to its edge', least: 14, tooFew: 'A castle needs at least 14 units from its middle to its edge, or it has no space for its rooms.', most: 32 },
  rounds: { name: 'rounds', least: 1, tooFew: 'A heist has at least 1 round.', most: 3 },
  ownWays: { name: 'ways of their own for each of the crew', least: 0, tooFew: 'Nobody can have fewer than no ways of their own.', most: 1 },
  highBridges: { name: 'high bridges on Fox’s way', least: 0, tooFew: 'A heist can ask for a high bridge, or not.', most: 1 },
  freesFirst: { name: 'heists that free their friend first', least: 0, tooFew: 'A heist can free its friend first, or not.', most: 1 },
  wetCellar: { name: 'cellars that the mill’s water stands in', least: 0, tooFew: 'A castle can’t have fewer than no wet cellars.', most: 1 },
  shortWalks: { name: 'heists of short walks', least: 0, tooFew: 'A heist can have its walks short, or not.', most: 12 },
  overlooks: { name: 'rooms where the crew cross that Fox looks down into', least: 0, tooFew: 'Fox can’t look down into fewer than no rooms.', most: 1 },
  crossings: { name: 'rooms where the crew’s ways cross', least: 0, tooFew: 'A heist can’t have fewer than no rooms where the crew’s ways cross.', most: 2 },
  watches: { name: 'scenes past the guards', least: 0, tooFew: 'A heist can’t have fewer than no scenes past the guards.', most: 3 },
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
  greatTowers: { name: 'great towers', least: 0, tooFew: 'A castle cannot have fewer than 0 great towers.', most: 8 },
  towerRise: { name: 'storeys that great towers rise', least: 1, tooFew: 'A great tower rises at least 1 storey over the rest of the castle.', most: 6 },
  stairwells: { name: 'open stairwells', least: 0, tooFew: 'A castle cannot have fewer than 0 open stairwells.', most: 4 },
  descents: { name: 'times a route goes down', least: 0, tooFew: 'A route cannot go down fewer than 0 times.', most: 3 },
  floorsBelow: { name: 'floors below ground', least: 0, tooFew: 'A castle cannot have fewer than 0 floors below ground.', most: 2 },
  greatArches: { name: 'great arches', least: 0, tooFew: 'A castle cannot have fewer than 0 great arches.', most: 8 },
  scales: { name: 'scales', least: 1, tooFew: 'A castle has its own shape at 1 scale at least.', most: 3 },
  magic: { name: 'steps of magic', least: 0, tooFew: 'Magic cannot be less than 0.', most: 3 },
  cloisters: { name: 'cloisters', least: 0, tooFew: 'A castle cannot have fewer than 0 cloisters.', most: 3 },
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
  roomSizes: { name: 'room sizes', values: ['usual', 'large', 'grand'] },
  chapel: { name: 'chapel', values: ['any', 'long'] },
  loot: { name: 'loot', values: ['chance', 'everyRound'] },
  hoard: { name: 'hoard', values: HOARDS },
  means: { name: 'means', values: MEANS },
  keptIn: { name: 'where whoever is locked up is kept', values: KEPT_IN },
  grandFeature: { name: 'grand feature', values: ['none', 'great hall', 'great tower', 'cloister', 'stairwell', 'great kitchen', 'hall over water'] },
  machine: { name: 'machine', values: [...MACHINE_NAMES, 'all', 'none'] },
  household: { name: 'household', values: HOUSEHOLDS },
  strongroom: { name: 'strongroom', values: ['none', ...STRONGROOM_OPENERS] },
  climbingTower: { name: 'climbing tower', values: ['none', 'one', 'low'] },
  walkways: { name: 'walkways', values: ['none', 'some', 'many'] },
  buttresses: { name: 'buttresses', values: ['none', 'some', 'many'] },
  siteKind: { name: 'site kind', values: ['valley', 'crag', 'coast', 'river', 'gorge'] },
  ground: { name: 'ground', values: ['any', 'green'] },
  entrance: { name: 'entrance', values: ['plain', 'gatehouse', 'moat', 'barbican', 'porch', 'any'] },
  house: { name: 'house', values: [...HOUSE_NAMES, 'none'] },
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

/** How many of the paths are laid out one by one and could climb by a stairwell: with a symmetry, all their images do too. */
function pathsOffLines(symmetry: Symmetry, paths: number): number {
  if (symmetry === 'none') return paths;
  return symmetry === 'mirror' ? Math.floor(paths / 2) : sectorPaths(symmetry, paths)?.free ?? 0;
}

/** Why the grand things asked for can't be had together. */
function grandRefusals(recipe: CastleRecipe): string[] {
  const { floors, stairwells, descents, greatArches, greatTowers, magic, scales, curtainWall, pathsToTopRoom } = recipe;
  const refusals: string[] = [];
  if (stairwells > 0 && floors < 3) refusals.push(`An open stairwell climbs at least 3 floors. This recipe has ${floors}.`);
  if (greatArches > 0 && floors < 4) refusals.push(`Great arches carry rooms over at least 2 floors of open space, so a castle needs at least 4 floors for them. This recipe has ${floors}.`);
  const symmetry = routeSymmetry(recipe);
  const able = pathsOffLines(symmetry, pathsToTopRoom) * MOTIONS[symmetry].length;
  if (stairwells > able) {
    refusals.push(able === 0 ? 'An open stairwell needs a path that does not run along a mirror line, and this recipe has none.'
      : `Each open stairwell is one path’s way up, and only ${able === 1 ? '1 path' : `${able} paths`} of this recipe can have one. It asks for ${stairwells}.`);
  }
  if (descents > 0 && descents > floors - 3) {
    refusals.push(`A route can go down once from each floor between the second and the top one, so ${descents === 1 ? 'going down once' : `going down ${descents} times`} needs at least ${descents + 3} floors. This recipe has ${floors}.`);
  }
  if (descents > 0 && able === 0) refusals.push('A path along a mirror line cannot turn aside to go down, and this recipe has no other.');
  else if (descents > 0 && Math.ceil(stairwells / MOTIONS[symmetry].length) >= able / MOTIONS[symmetry].length) {
    refusals.push('A path that climbs by an open stairwell does not go down again, so at least one path must be left without. This recipe gives a stairwell to all of them.');
  }
  if (scales > 1 && curtainWall !== 'octagonal' && curtainWall !== 'concentric') {
    refusals.push(`The shape that repeats at several scales has eight sides, so the curtain wall must be "octagonal" or "concentric". This recipe asks for "${curtainWall}".`);
  }
  if (scales === 3 && symmetry !== 'none' && symmetry !== 'mirror') {
    if (curtainWall === 'concentric') refusals.push('Inside two rings there is no space for great towers round a keep in the very middle. A castle with this symmetry can repeat its shape at 3 scales only within one wall, "octagonal".');
    else if (symmetry === 'fourMirrors') refusals.push('Between four mirrors there is no space for eight-sided great towers, so the shape can repeat at 2 scales at most. This recipe asks for 3.');
  }
  if (magic > 0 && greatArches + stairwells + greatTowers === 0 && scales < 3) {
    refusals.push('Magic holds up what could not stand by itself, so it needs great arches, open stairwells or great towers to work on.');
  }
  return refusals;
}

/** Why a castle like this can't stand across a river or a gorge. */
function channelRefusals(recipe: CastleRecipe): string[] {
  const { siteKind, floors, curtainWall, grandFeature } = recipe;
  if (siteKind !== 'river' && siteKind !== 'gorge') return grandFeature === 'hall over water' ? [`A hall over water needs a river or a gorge to stand over. This recipe’s site is a ${siteKind}.`] : [];
  const refusals: string[] = [];
  const symmetry = routeSymmetry(recipe);
  if (symmetry === 'halfTurn' || symmetry === 'twoMirrors') {
    if (siteKind === 'river') refusals.push('A castle with this symmetry has a hall at ground level from gate to gate, right where the river runs. It can stand over a gorge, or have a symmetric outline only.');
  } else if (symmetry !== 'none' && symmetry !== 'mirror') {
    refusals.push(`A ${siteKind} runs straight through the castle, which no quarter turn or slanting mirror leaves where it is. With this symmetry, only the outline can be symmetric there.`);
  }
  if (curtainWall === 'concentric') refusals.push(`A ${siteKind} would cut the bailey between two rings in half, with no way across, so the curtain wall must be a single one. This recipe asks for "concentric".`);
  if (siteKind === 'river' && floors < 3) refusals.push(`A castle crosses a river on its second floor or higher, and has its top room above that, so it needs at least 3 floors. This recipe has ${floors}.`);
  return refusals;
}

/** The least size at which each shape of wall, and each site that water cuts through, still leaves space for a castle. */
const LEAST_SIZE: Partial<Record<CurtainWall | SiteKind, { size: number; what: string }>> = {
  octagonal: { size: 16, what: 'An eight-sided wall' },
  irregular: { size: 16, what: 'A wall along the edge of its site' },
  concentric: { size: 17, what: 'A wall in two rings' },
  river: { size: 19, what: 'A river' },
  gorge: { size: 19, what: 'A gorge' },
};

/** Why a castle so small can't have its wall or stand on its site. */
function sizeRefusals({ size, curtainWall, siteKind }: CastleRecipe): string[] {
  return [curtainWall, siteKind].flatMap((one) => {
    const least = LEAST_SIZE[one];
    return least && size < least.size ? [`${least.what} needs a castle that reaches at least ${least.size} units from its middle. This recipe asks for ${size}.`] : [];
  });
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
  if (refusals.length === 0) refusals.push(...sizeRefusals(recipe), ...grandRefusals(recipe), ...channelRefusals(recipe));
  if (recipe.frees !== null && !(CAPTIVES as readonly unknown[]).includes(recipe.frees)) refusals.push(`Whoever is locked up must be "mouse", "bat" or "dachshund", or nobody. This recipe asks for "${String(recipe.frees)}".`);
  refusals.push(...criticalRefusals(recipe.criticalRoute));
  // A misspelled property would otherwise be ignored without a word.
  for (const property of Object.keys(request)) {
    if (!(property in DEFAULT_RECIPE)) refusals.push(`A castle recipe has no property called "${property}".`);
  }
  return refusals.length > 0 ? { ok: false, refusals } : { ok: true, recipe };
}

/** Whether a castle is to have a clock, in its great tower if it has one. */
export const hasClock = ({ machine }: Pick<RecipeRequest, 'machine'>): boolean => machine === 'clock' || machine === 'all';
