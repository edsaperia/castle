import { DEFAULT_RECIPE, type CurtainWall, type EntranceChoice, type RecipeRequest, type SiteKind, type Symmetry, type SymmetryDegree } from '../recipe/recipe';
import { hourOf, pickSkySettings, SEASONS, TIMES_OF_DAY, WEATHERS, type Season, type SkySettings, type TimeOfDay, type Weather } from '../sky/settings';
import { DEMO_RECIPE } from './createCastle';

/** What the page's address asks for: `?seed=12&floors=5&paths=3&rooms=6&symmetry=mirror&degree=core&wall=octagonal&site=crag&entrance=porch&season=winter&weather=snow&time=dusk`. */
export interface Address {
  recipe: RecipeRequest;
  /** Left out, each visit to the page makes another castle. */
  seed?: number;
  /** What it says of the sky. The castle's seed chooses the rest. */
  sky: { season?: Season; weather?: Weather; time?: TimeOfDay };
}

/** Anything left out is as the demo has it. A wrong value is passed on, for the recipe to refuse and say why. */
export function readAddress(search: string): Address {
  const address = new URLSearchParams(search);
  const recipe: RecipeRequest = { ...DEMO_RECIPE };
  for (const [name, property] of [['floors', 'floors'], ['paths', 'pathsToTopRoom'], ['rooms', 'otherDestinationRooms']] as const) {
    if (address.has(name)) recipe[property] = Number(address.get(name));
  }
  if (address.has('symmetry')) recipe.symmetry = address.get('symmetry') as Symmetry;
  if (address.has('degree')) recipe.symmetryDegree = address.get('degree') as SymmetryDegree;
  if (address.has('wall')) recipe.curtainWall = address.get('wall') as CurtainWall;
  if (address.has('site')) recipe.siteKind = address.get('site') as SiteKind;
  if (address.has('entrance')) recipe.entrance = address.get('entrance') as EntranceChoice;
  const season = SEASONS.find((name) => name === address.get('season'));
  const weather = WEATHERS.find((name) => name === address.get('weather'));
  const time = TIMES_OF_DAY.find((name) => name === address.get('time'));
  const sky = { ...(season && { season }), ...(weather && { weather }), ...(time && { time }) };
  const seed = Number(address.get('seed') || NaN);
  return { recipe, sky, ...(Number.isInteger(seed) && { seed }) };
}

const PROPERTIES = [
  ['floors', 'floors'], ['paths', 'pathsToTopRoom'], ['rooms', 'otherDestinationRooms'],
  ['symmetry', 'symmetry'], ['degree', 'symmetryDegree'], ['wall', 'curtainWall'], ['site', 'siteKind'], ['entrance', 'entrance'],
] as const;

/** The address of a castle: what the page's own address said, with this recipe and seed. */
export function writeAddress(search: string, recipe: RecipeRequest, seed: number): string {
  const address = new URLSearchParams(search);
  for (const [name, property] of PROPERTIES) {
    if (recipe[property] === undefined || recipe[property] === (DEMO_RECIPE[property] ?? DEFAULT_RECIPE[property])) address.delete(name);
    else address.set(name, String(recipe[property]));
  }
  address.set('seed', String(seed));
  return String(address);
}

/** The sky over a castle: one of the six times of day, a season and a weather, rolled from its seed, unless the address says otherwise. */
export function skyOver(castleSeed: number, { time, ...asked }: Address['sky']): SkySettings {
  const settings = pickSkySettings(castleSeed, asked);
  // Dawn and dusk come at different hours in each season.
  return time ? { ...settings, hour: hourOf(time, settings.season) } : settings;
}
