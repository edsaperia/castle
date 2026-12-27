import { DEFAULT_RECIPE, readRecipe, type RecipeRequest } from '../recipe/recipe';
import { hourOf, pickSkySettings, SEASONS, TIMES_OF_DAY, WEATHERS, type Season, type SkySettings, type TimeOfDay, type Weather } from '../sky/settings';
import { DEMO_RECIPE, withSite } from './createCastle';

/** What the page's address asks for: `?seed=12&floors=5&paths=3&rooms=6&symmetry=mirror&degree=core&wall=octagonal&site=crag&entrance=porch&season=winter&weather=snow&time=dusk`, and `&sizes=grand&arches=2&towers=2&rise=3&wells=1&descents=1&scales=2&magic=1&walkways=many&cloisters=1&buttresses=many&below=2`. */
export interface Address {
  recipe: RecipeRequest;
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
export const CHOICE_NAMES = [['symmetry', 'symmetry'], ['degree', 'symmetryDegree'], ['wall', 'curtainWall'], ['sizes', 'roomSizes'], ['walkways', 'walkways'], ['buttresses', 'buttresses'], ['site', 'siteKind'], ['entrance', 'entrance']] as const;

/** What the demo asks for that not every castle can have, in the order it is given up. */
const GIVEN_UP = ['descents', 'stairwells', 'greatArches', 'greatTowers'] as const;

/**
 * Anything left out is as the demo has it, but for grand things that what is asked for has no place for. A site left out
 * is left to the seed (`withSite`). A wrong value is passed on, for the recipe to refuse and say why.
 */
export function readAddress(search: string): Address {
  const address = new URLSearchParams(search);
  const recipe: Record<string, unknown> = { ...DEMO_RECIPE };
  for (const [name, property] of COUNT_NAMES) if (address.has(name)) recipe[property] = Number(address.get(name));
  for (const [name, property] of CHOICE_NAMES) if (address.has(name)) recipe[property] = address.get(name);
  const names = new Map<string, string>(COUNT_NAMES.map(([name, property]) => [property, name]));
  const held: Record<string, unknown> = { ...recipe };
  for (const property of GIVEN_UP) {
    if (readRecipe(held).ok) break;
    if (!address.has(names.get(property)!)) held[property] = 0;
  }
  // What was given up on the way, but was not the trouble, comes back.
  for (const property of GIVEN_UP) if (readRecipe({ ...held, [property]: recipe[property] }).ok) held[property] = recipe[property];
  const season = SEASONS.find((name) => name === address.get('season'));
  const weather = WEATHERS.find((name) => name === address.get('weather'));
  const time = TIMES_OF_DAY.find((name) => name === address.get('time'));
  const sky = { ...(season && { season }), ...(weather && { weather }), ...(time && { time }) };
  const seed = Number(address.get('seed') || NaN);
  return { recipe: (readRecipe(held).ok ? held : recipe) as RecipeRequest, sky, ...(Number.isInteger(seed) && { seed }) };
}

/** The address of a castle: what the page's own address said, with this recipe and seed. */
export function writeAddress(search: string, recipe: RecipeRequest, seed: number): string {
  const address = new URLSearchParams(search);
  for (const [name, property] of [...COUNT_NAMES, ...CHOICE_NAMES]) {
    if (property === 'siteKind') continue;
    if (recipe[property] === undefined || recipe[property] === (DEMO_RECIPE[property] ?? DEFAULT_RECIPE[property])) address.delete(name);
    else address.set(name, String(recipe[property]));
  }
  // Where the seed would choose another site, it has to be said. One that the page's own address named is kept there.
  const { siteKind, ...rest } = recipe;
  if (siteKind !== undefined && siteKind !== withSite(rest, seed).siteKind) address.set('site', siteKind);
  else if (address.get('site') !== siteKind) address.delete('site');
  address.set('seed', String(seed));
  return String(address);
}

/** The sky over a castle: one of the six times of day, a season and a weather, rolled from its seed, unless the address says otherwise. */
export function skyOver(castleSeed: number, { time, ...asked }: Address['sky']): SkySettings {
  const settings = pickSkySettings(castleSeed, asked);
  // Dawn and dusk come at different hours in each season.
  return time ? { ...settings, hour: hourOf(time, settings.season) } : settings;
}
