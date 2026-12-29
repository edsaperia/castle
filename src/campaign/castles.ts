// The campaign's castles, in the order of the road (#161): each a recipe and not a building, for its seed is new at every
// try. Everything the map, the taverns and the castle's page say or do about a castle comes from here, so that a name, an
// order or a size is one line to change. The ids are kept on players' devices with their stars: never reuse one, and where one has to change, keep the old in `was`.
import type { Wish } from '../castle/wish';
import { CREW_NAMES, type CrewName } from '../heist/ask';
import type { Hardness } from '../heist/hardness';
import type { HouseName } from '../houses';
import type { Season, TimeOfDay, Weather } from '../sky/settings';

/** The animals of each house, as a player reads them. The house itself is in a castle's recipe: its guards, and the arms on its flags. */
export const ANIMALS: Readonly<Record<HouseName, string>> = {
  crumb: 'mice', dangle: 'bats', drool: 'hounds', honk: 'geese', scratch: 'bears', hoot: 'owls', swank: 'foxes', nod: 'cats', fleece: 'sheep',
};

export interface CampaignCastle {
  /** Its name in an address, and in what is kept of the stars. */
  readonly id: string;
  /** The ids it had before: stars kept by them, and addresses with them, are still its own. */
  readonly was?: readonly string[];
  readonly name: string;
  /** Where it stands, in a few words, for whoever cannot see the map. */
  readonly setting: string;
  /** How Fox opens the briefing here: what sort of job it is. Two or three, so that another try does not say the same. Where he goes alone he has said something to himself first (`OPENS_ALONE`, src/tavern/briefing.ts). */
  readonly jobs: readonly string[];
  /** Whether Fox tells of its set first of all that there is to take, and not just before the great prize. */
  readonly opensWithSet?: true;
  /** What it asks of the generator. The rest is the page's own recipe, and gives way where it must. */
  readonly recipe: Wish & { readonly house: HouseName };
  readonly sky: { readonly season: Season; readonly weather: Weather; readonly time: TimeOfDay };
  readonly hardness: Hardness;
  /** Who is locked up here, and joins the crew when it is won. */
  readonly frees?: CrewName;
  /** Whether the gaoler sleeps so lightly that running wakes him (src/heist/lightSleeper.ts): everywhere but where the jail is met first. */
  readonly isGaolerLight?: boolean;
  /** Whether it is where the game is learnt, and gives more time (`LEARNING`). */
  readonly isLearnt?: true;
}

/**
 * Where the game is learnt (Mousehold), its clock gives so much more for each scene the first time, and so much more again
 * after each try there that was blown, but no more than after so many; and never less for having been good (#161: two
 * fresh players, seven tries, and nobody took anything in the first castle).
 */
export const LEARNING = { first: 2, eachBlown: 1.5, mostBlown: 3 } as const;
/** How much more time a castle's scenes have, after so many blown tries at it. */
export const learningTimes = (castle: Pick<CampaignCastle, 'isLearnt'>, blown: number): number => (castle.isLearnt ? LEARNING.first * LEARNING.eachBlown ** Math.min(blown, LEARNING.mostBlown) : 1);

/** None of the grand things that the page's own recipe asks for. */
const PLAIN = {
  loot: 'everyRound', symmetry: 'none', roomSizes: 'usual', chapel: 'any', greatArches: 0, greatTowers: 0, stairwells: 0, descents: 0, magic: 0, cloisters: 0,
} as const satisfies Wish;

/** So many paths, so many of the crew: the fox alone, then the mouse, the bat and the dachshund (`heistRecipe`). */
export const CASTLES: readonly CampaignCastle[] = [
  {
    id: 'mousehold', name: 'Mousehold', setting: 'in a meadow in a wood', frees: 'mouse', hardness: 'easy', isLearnt: true,
    jobs: ['Mousehold is like an open book.', 'Mousehold. Small castle, small beds, good silver.', 'This is Mousehold. Home before the candle’s out.'],
    recipe: { hoard: 'mousehold', means: 'poor', keptIn: 'own room', house: 'crumb', household: 'asleep by night', watches: 0, ...PLAIN, climbingTower: 'one', grandFeature: 'great kitchen', machine: 'spit', shortWalks: 12, roomSizes: 'large', size: 14, rounds: 2, floors: 3, floorsBelow: 1, pathsToTopRoom: 1, otherDestinationRooms: 2, curtainWall: 'square', ground: 'green', siteKind: 'valley', entrance: 'gatehouse', frees: 'mouse', freesFirst: 1 },
    sky: { season: 'summer', weather: 'clear', time: 'night' },
  },
  {
    id: 'belfry-crag', name: 'Belfry Crag', setting: 'on a crag', frees: 'bat', hardness: 'easy', isGaolerLight: true,
    jobs: ['Belfry Crag. Mind the bells.', 'This is Belfry Crag. A long way down, so we go up.', 'Belfry Crag. They sleep upside down in there. Lightly.'],
    recipe: { hoard: 'belfry-crag', means: 'plain', house: 'dangle', household: 'asleep by day', watches: 1, ...PLAIN, climbingTower: 'one', grandFeature: 'great tower', machine: 'clock', towerRise: 4, shortWalks: 1, roomSizes: 'large', size: 16, rounds: 2, floors: 3, floorsBelow: 1, pathsToTopRoom: 2, otherDestinationRooms: 2, curtainWall: 'square', siteKind: 'crag', entrance: 'porch', frees: 'bat' },
    sky: { season: 'autumn', weather: 'hazy', time: 'afternoon' },
  },
  {
    id: 'houndsmoor', name: 'Houndsmoor', setting: 'on an open moor', frees: 'dachshund', hardness: 'usual', isGaolerLight: true,
    jobs: ['Houndsmoor. They keep dogs. One of them leaves with us.', 'This is Houndsmoor. Everything in it has a nose.', 'Houndsmoor. Flat, open, and we stay upwind.'],
    recipe: { hoard: 'houndsmoor', means: 'comfortable', house: 'drool', household: 'out hunting', watches: 1, ...PLAIN, climbingTower: 'low', shortWalks: 1, roomSizes: 'large', size: 18, rounds: 2, floors: 4, grandFeature: 'great hall', floorsBelow: 1, pathsToTopRoom: 3, otherDestinationRooms: 3, curtainWall: 'irregular', ground: 'green', siteKind: 'valley', entrance: 'moat', machine: 'treadwheel', frees: 'dachshund' },
    sky: { season: 'autumn', weather: 'clear', time: 'morning' },
  },
  {
    id: 'goosemere', name: 'Goosemere', setting: 'in its own water', hardness: 'usual', isGaolerLight: true,
    jobs: ['Goosemere. Water all round, and geese. The geese are worse.', 'This is Goosemere. Pretty place. It bites.', 'Goosemere. Nobody gets past a goose. We go round.'],
    recipe: { hoard: 'goosemere', means: 'fine', ownWays: 1, house: 'honk', household: 'on the lake', machine: 'waterworks', watches: 1, ...PLAIN, climbingTower: 'one', grandFeature: 'cloister', cloisters: 1, shortWalks: 1, roomSizes: 'large', size: 22, rounds: 3, floors: 4, floorsBelow: 1, pathsToTopRoom: 4, otherDestinationRooms: 5, curtainWall: 'octagonal', ground: 'green', siteKind: 'valley', entrance: 'moat' },
    sky: { season: 'spring', weather: 'clear', time: 'dawn' },
  },
  {
    id: 'bearbridge', was: ['peacock-bridge'], name: 'Bearbridge', setting: 'across a river', hardness: 'usual', isGaolerLight: true,
    jobs: ['Bearbridge. Everybody pays to cross it. Tonight it pays us.', 'This is Bearbridge. Big house, big paws, big pockets.', 'Bearbridge. They’re bears. We’re quiet.'],
    recipe: { hoard: 'bearbridge', means: 'fine', crossings: 1, house: 'scratch', household: 'asleep until spring', machine: 'mill', strongroom: 'mill', grandFeature: 'hall over water', watches: 2, ...PLAIN, climbingTower: 'one', shortWalks: 1, roomSizes: 'large', size: 24, rounds: 3, floors: 4, floorsBelow: 0, pathsToTopRoom: 4, otherDestinationRooms: 6, curtainWall: 'square', siteKind: 'river', entrance: 'any' },
    sky: { season: 'winter', weather: 'clear', time: 'dusk' },
  },
  {
    id: 'owlscar', name: 'Owlscar', setting: 'across a gorge, in falling snow', hardness: 'hard', isGaolerLight: true,
    jobs: ['Owlscar. Nobody’s ever done it. An owl can hear snow land.', 'This is Owlscar. Snow, a gorge, and they see in the dark.', 'Owlscar. It’s colder than it looks, and it looks cold.'],
    recipe: { hoard: 'owlscar', means: 'rich', household: 'asleep by day', highBridges: 1, crossings: 1, house: 'hoot', watches: 2, ...PLAIN, size: 24, rounds: 3, floors: 5, floorsBelow: 0, pathsToTopRoom: 4, otherDestinationRooms: 7, shortWalks: 1, roomSizes: 'large', stairwells: 1, grandFeature: 'stairwell', machine: 'lift', strongroom: 'clock', climbingTower: 'one', curtainWall: 'square', siteKind: 'gorge', entrance: 'barbican' },
    sky: { season: 'winter', weather: 'snow', time: 'afternoon' },
  },
  {
    // With all the grand things of the page's own recipe that two rings of walls leave space for.
    id: 'foxhall', name: 'Foxhall', setting: 'on a crag, within two rings of walls', hardness: 'hard', isGaolerLight: true,
    jobs: ['Okay. Foxhall. This is the big one.', 'Foxhall. I know the family. We’re not invited.', 'This is Foxhall. Two walls, seven floors, and my cousins.'],
    opensWithSet: true,
    recipe: { hoard: 'foxhall', means: 'richest', house: 'swank', strongroom: 'family', watches: 3, loot: 'everyRound', roomSizes: 'grand', size: 28, grandFeature: 'stairwell', stairwells: 1, greatTowers: 2, magic: 0, rounds: 3, floors: 7, floorsBelow: 1, pathsToTopRoom: 4, otherDestinationRooms: 9, symmetry: 'none', curtainWall: 'concentric', siteKind: 'crag' },
    sky: { season: 'autumn', weather: 'storm', time: 'night' },
  },
];

/** Whether an id is a castle's, now or before. */
export const isCalled = (castle: Pick<CampaignCastle, 'id' | 'was'>, id: string): boolean => castle.id === id || castle.was?.includes(id) === true;

export const castleNamed = (id: string | null): CampaignCastle | undefined => CASTLES.find((one) => id !== null && isCalled(one, id));

/** Who goes to a castle. */
export const crewOf = ({ recipe }: Pick<CampaignCastle, 'recipe'>): readonly CrewName[] => CREW_NAMES.slice(0, recipe.pathsToTopRoom);
