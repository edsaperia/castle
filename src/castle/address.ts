import { DEFAULT_RECIPE, type RecipeRequest } from '../recipe/recipe';
import { hourOf, pickSkySettings, SEASONS, TIMES_OF_DAY, WEATHERS, type Season, type SkySettings, type TimeOfDay, type Weather } from '../sky/settings';
import { settle, type Wish } from './wish';

/** What the page's address asks for: `?seed=12&floors=5&paths=3&rooms=6&symmetry=mirror&degree=core&wall=octagonal&site=crag&entrance=porch&season=winter&weather=snow&time=dusk`, and `&sizes=grand&chapel=long&arches=2&towers=2&rise=3&wells=1&descents=1&scales=2&magic=1&walkways=many&cloisters=1&buttresses=many&below=2&size=14&rounds=2&watches=1&crossings=1&overlooks=1&shortwalks=1&ownways=1&loot=everyRound&hoard=foxhall&frees=mouse&ground=green`; and `&house=crumb`, whose castle it is, which the form doesn't have. */
export interface Address {
  /** Only what it names. The rest is settled for each castle, by its seed (`settle`). A wrong value is passed on, for the recipe to refuse and say why. */
  recipe: Wish;
  /** Left out, each visit to the page makes another castle. */
  seed?: number;
  /** What it says of the sky. The castle's seed chooses the rest. */
  sky: { season?: Season; weather?: Weather; time?: TimeOfDay };
}

/** The recipe's properties, as the address and the form both call them. */
export const COUNT_NAMES = [
  ['floors', 'floors'], ['paths', 'pathsToTopRoom'], ['rooms', 'otherDestinationRooms'],
  ['arches', 'greatArches'], ['towers', 'greatTowers'], ['rise', 'towerRise'], ['wells', 'stairwells'], ['descents', 'descents'],
  ['scales', 'scales'], ['magic', 'magic'], ['cloisters', 'cloisters'], ['below', 'floorsBelow'],
] as const;
/** What only an address names, and the form does not. One to a line, so that each change edits its own. */
const UNFORMED_NAMES = [
  ['size', 'size'],
  ['rounds', 'rounds'],
  ['watches', 'watches'],
  ['crossings', 'crossings'],
  ['overlooks', 'overlooks'],
  ['shortwalks', 'shortWalks'],
  ['ownways', 'ownWays'],
  ['highbridges', 'highBridges'],
  ['wet', 'wetCellar'],
  ['freesfirst', 'freesFirst'],
] as const;
const UNFORMED_CHOICES = [
  ['loot', 'loot'],
  ['hoard', 'hoard'],
  ['means', 'means'],
  ['kept', 'keptIn'],
  ['frees', 'frees'],
  ['ground', 'ground'],
  ['house', 'house'],
  ['climb', 'climbingTower'],
  ['feature', 'grandFeature'],
  ['machine', 'machine'],
  ['strongroom', 'strongroom'],
  ['household', 'household'],
] as const;
export const CHOICE_NAMES = [
  ['symmetry', 'symmetry'],
  ['degree', 'symmetryDegree'],
  ['wall', 'curtainWall'],
  ['sizes', 'roomSizes'],
  ['chapel', 'chapel'],
  ['walkways', 'walkways'],
  ['buttresses', 'buttresses'],
  ['site', 'siteKind'],
  ['entrance', 'entrance'],
] as const;

export function readAddress(search: string): Address {
  const address = new URLSearchParams(search);
  const recipe: Record<string, unknown> = {};
  for (const [name, property] of [...COUNT_NAMES, ...UNFORMED_NAMES]) if (address.has(name)) recipe[property] = Number(address.get(name));
  for (const [name, property] of [...CHOICE_NAMES, ...UNFORMED_CHOICES]) if (address.has(name)) recipe[property] = address.get(name);
  // From before there were long chapels, or anything below the ground: an address that says how large the rooms are leads to
  // the castle it did then.
  if ('roomSizes' in recipe) {
    recipe.chapel ??= 'any';
    recipe.floorsBelow ??= 0;
  }
  const season = SEASONS.find((name) => name === address.get('season'));
  const weather = WEATHERS.find((name) => name === address.get('weather'));
  const time = TIMES_OF_DAY.find((name) => name === address.get('time'));
  const sky = { ...(season && { season }), ...(weather && { weather }), ...(time && { time }) };
  const seed = Number(address.get('seed') || NaN);
  return { recipe: recipe as Wish, sky, ...(Number.isInteger(seed) && { seed }) };
}

/**
 * What is asked of the castles after the one that an address opened. One with a seed is a link to one castle, and names
 * the symmetry and the wall that it was given: the next ones have others. One without asks for them of every castle.
 */
export function wishAfter({ recipe, seed }: Pick<Address, 'recipe' | 'seed'>): Wish {
  if (seed === undefined) return recipe;
  const { symmetry: _symmetry, curtainWall: _wall, ...rest } = recipe;
  return rest;
}

/**
 * The address of a castle: what the page's own address said, with this recipe and seed. It always names the symmetry and
 * the curtain wall, and of the rest only what the seed would settle otherwise, so that it leads to the same castle.
 */
export function writeAddress(search: string, recipe: RecipeRequest, seed: number): string {
  const address = new URLSearchParams(search);
  const names = [...COUNT_NAMES, ...UNFORMED_NAMES, ...CHOICE_NAMES, ...UNFORMED_CHOICES];
  const full = { ...DEFAULT_RECIPE, ...recipe };
  let named: Wish = { symmetry: full.symmetry, curtainWall: full.curtainWall };
  // A site that the page's own address named is kept there, for the castles after this one too.
  if (address.get('site') === full.siteKind) named = { ...named, siteKind: full.siteKind };
  // What is named can keep something else from giving way, so it is read again after each.
  for (;;) {
    const read = { ...DEFAULT_RECIPE, ...settle(named, seed) };
    const other = names.find(([, property]) => !(property in named) && read[property] !== full[property]);
    if (!other) break;
    named = { ...named, [other[1]]: full[other[1]] };
  }
  // Next to the sizes the chapel and the floors below ground are always named, for without them an address means none.
  if ('roomSizes' in named) named = { ...named, chapel: full.chapel, floorsBelow: full.floorsBelow };
  for (const [name, property] of names) {
    if (property in named) address.set(name, String(named[property]));
    else address.delete(name);
  }
  address.set('seed', String(seed));
  return String(address);
}

/** The sky asked for a heist: by night, unless the address says when. */
export const skyForHeist = (asked: Address['sky']): Address['sky'] => ({ ...asked, time: asked.time ?? 'night' });

/** The sky over a castle: one of the six times of day, a season and a weather, rolled from its seed, unless the address says otherwise. */
export function skyOver(castleSeed: number, { time, ...asked }: Address['sky']): SkySettings {
  const settings = pickSkySettings(castleSeed, asked);
  // Dawn and dusk come at different hours in each season.
  return time ? { ...settings, hour: hourOf(time, settings.season) } : settings;
}
