// What the page's castle has where nothing is asked for, and how what is asked for becomes a whole recipe: the symmetry,
// the curtain wall and the site are rolled from the seed, and what has no place beside them gives way.
import { DEFAULT_RECIPE, readRecipe, type CastleRecipe, type CurtainWall, type RecipeRequest, type SiteKind } from '../recipe/recipe';
import { SYMMETRIES, type Symmetry } from '../symmetry/symmetry';
import { chanceOf } from './chance';

/** What is asked of a castle by name, in the address or the form. Whatever it leaves out is the page's to choose. */
export type Wish = RecipeRequest;

/** A recipe whose symmetry, curtain wall and site are settled. */
export type SettledRecipe = RecipeRequest & Pick<CastleRecipe, 'symmetry' | 'curtainWall' | 'siteKind'>;

/**
 * The page's castle where nothing is asked for, but for its symmetry, its wall and its site, which its seed chooses (Ed,
 * 2026-12-27: "The default should be level 2 magic and random symmetry and random curtain wall").
 */
export const PAGE_RECIPE = {
  floors: 6, pathsToTopRoom: 4, otherDestinationRooms: 8, entrance: 'any', roomSizes: 'large', chapel: 'long', greatArches: 2, greatTowers: 2,
  stairwells: 1, descents: 1, magic: 2, walkways: 'some', cloisters: 1, buttresses: 'some', floorsBelow: 1,
} as const satisfies RecipeRequest;

const WALLS: readonly CurtainWall[] = ['square', 'octagonal', 'irregular', 'concentric'];
/** The shares of the sites where nothing says what site to have: one castle in four across water (Ed, 2026-12-26). */
const SITE_SHARES: readonly (readonly [SiteKind, number])[] = [['river', 1 / 8], ['gorge', 1 / 8], ['valley', 3 / 4]];

/** What the page asks for that not every castle can have, in the order it is given up. */
const GIVEN_UP = ['descents', 'stairwells', 'roomSizes', 'greatArches', 'greatTowers', 'magic'] as const;

/** With turns by a quarter, four open stairwells leave a plan for one seed in two at best, after seconds of looking. */
const NO_WELLS: RecipeRequest = { descents: 0, stairwells: 0 };
/**
 * What gives way in castles where all of it together seldom has a floor plan: the least that has one for about one seed in
 * two, or better, and something for magic to work on where that can be. The figures are in docs/CASTLE.md.
 */
const TIGHT: Partial<Record<Symmetry, Partial<Record<CurtainWall, RecipeRequest>>>> = {
  mirror: { concentric: { descents: 0 } },
  axisMirror: { concentric: { descents: 0 } },
  twoMirrors: { concentric: { ...NO_WELLS, roomSizes: 'usual' } },
  quarterTurn: { square: NO_WELLS, octagonal: NO_WELLS, irregular: NO_WELLS, concentric: NO_WELLS },
  fourMirrors: {
    square: { ...NO_WELLS, roomSizes: 'usual' },
    irregular: { ...NO_WELLS, roomSizes: 'usual', greatTowers: 0 },
    concentric: { ...NO_WELLS, greatArches: 0, greatTowers: 0, magic: 0 },
  },
  eightfold: { octagonal: NO_WELLS, concentric: NO_WELLS },
};

/** A recipe with this symmetry and wall, in which only what was not asked for has given way. It can still be refused. */
function withThese(wish: Wish, symmetry: Symmetry, curtainWall: CurtainWall): RecipeRequest {
  const full: RecipeRequest = { ...PAGE_RECIPE, ...TIGHT[symmetry]?.[curtainWall], ...wish, symmetry, curtainWall };
  // The site has no say in this: what it rules out is a symmetry or a wall.
  const isFine = (recipe: RecipeRequest) => readRecipe({ ...recipe, siteKind: 'valley' }).ok;
  if (isFine(full)) return full;
  const held = { ...full };
  for (const property of GIVEN_UP) {
    if (isFine(held)) break;
    if (wish[property] === undefined) Object.assign(held, { [property]: DEFAULT_RECIPE[property] });
  }
  // What was given up on the way, but was not the trouble, comes back.
  for (const property of GIVEN_UP) if (isFine({ ...held, [property]: full[property] })) Object.assign(held, { [property]: full[property] });
  return isFine(held) ? held : full;
}

interface Choice { siteKind: SiteKind; recipe: SettledRecipe; share: number }

/** Every site, symmetry and wall that a wish leaves open, with what else such a castle has. */
function everyChoice(wish: Wish): Choice[] {
  const sites = wish.siteKind ? [[wish.siteKind, 1] as const] : SITE_SHARES;
  return (wish.symmetry ? [wish.symmetry] : SYMMETRIES).flatMap((symmetry) => (wish.curtainWall ? [wish.curtainWall] : WALLS).flatMap((curtainWall) => {
    const recipe = withThese(wish, symmetry, curtainWall);
    return sites.map(([siteKind]) => ({ siteKind, recipe: { ...recipe, symmetry, curtainWall, siteKind }, share: 1 }));
  }));
}

/** How often the shares are evened out. After 40 times they are within a millionth of where they are going. */
const EVENED = 40;

/**
 * The choices that can be had, each with its share of all castles: the sites have their own shares, and the symmetries
 * and the walls are as even as the rules allow. Few symmetries can stand across water, so the others are rolled more
 * often on dry land: the shares are evened out over the walls, the symmetries and the sites in turn, until all agree.
 */
export function choicesFor(wish: Wish): readonly Choice[] {
  const choices = everyChoice(wish).filter(({ recipe }) => readRecipe(recipe).ok);
  const sites = new Set(choices.map(({ siteKind }) => siteKind));
  // A site that can't be had leaves its share to the valley.
  const spare = SITE_SHARES.reduce((sum, [kind, share]) => sum + (sites.has(kind) ? 0 : share), 0);
  const siteShare = (kind: SiteKind) => (wish.siteKind ? 1 : SITE_SHARES.find(([one]) => one === kind)![1] + (kind === 'valley' ? spare : 0));
  const evenOut = <Kind>(kindOf: (choice: Choice) => Kind, shareOf: (kind: Kind, kinds: number) => number) => {
    const sums = new Map<Kind, number>();
    for (const choice of choices) sums.set(kindOf(choice), (sums.get(kindOf(choice)) ?? 0) + choice.share);
    for (const choice of choices) choice.share *= shareOf(kindOf(choice), sums.size) / sums.get(kindOf(choice))!;
  };
  for (let i = 0; i < EVENED; i++) {
    evenOut(({ recipe }) => recipe.curtainWall, (_, kinds) => 1 / kinds);
    evenOut(({ recipe }) => recipe.symmetry, (_, kinds) => 1 / kinds);
    // Last, so that the sites have exactly their shares.
    evenOut(({ siteKind }) => siteKind, siteShare);
  }
  return choices;
}

/** One of some choices, by a number from 0 to 1. */
function pick<T extends string>(choices: readonly Choice[], kindOf: (choice: Choice) => T, roll: number): Choice[] {
  const kinds = [...new Set(choices.map(kindOf))];
  const shares = kinds.map((kind) => choices.reduce((sum, choice) => sum + (kindOf(choice) === kind ? choice.share : 0), 0));
  let left = roll * shares.reduce((sum, share) => sum + share, 0);
  const at = shares.findIndex((share) => (left -= share) < 0);
  const chosen = kinds.at(at)!;
  return choices.filter((choice) => kindOf(choice) === chosen);
}

/**
 * The whole recipe of the castle of a seed. What the wish names is kept. The seed chooses the site, then a symmetry that
 * can stand there, then a wall that goes with both, and what the page would like besides gives way to them. A wish that
 * can't be had comes back as it is, for the recipe to refuse and say why.
 */
export function settle(wish: Wish, seed: number): SettledRecipe {
  const choices = choicesFor(wish);
  if (choices.length === 0) return nearest(wish);
  const chance = chanceOf(seed);
  const siteKind = wish.siteKind ?? rolledSite(chance('site'));
  const onSite = (kind: SiteKind) => choices.filter((choice) => choice.siteKind === kind);
  const here = onSite(siteKind).length > 0 ? onSite(siteKind) : onSite('valley');
  const like = pick(here, ({ recipe }) => recipe.symmetry, chance('symmetry'));
  return pick(like, ({ recipe }) => recipe.curtainWall, chance('curtain wall'))[0].recipe;
}

/** The site for a number from 0 to 1. It is the same whatever else is asked for, unless no such castle can stand there. */
function rolledSite(roll: number): SiteKind {
  let left = roll;
  return (SITE_SHARES.find(([, share]) => (left -= share) < 0) ?? SITE_SHARES.at(-1)!)[0];
}

const refusalsOf = (recipe: RecipeRequest) => { const reading = readRecipe(recipe); return reading.ok ? [] : reading.refusals; };

/** The recipe with the fewest things wrong with it, for a wish that can't be had. */
const nearest = (wish: Wish): SettledRecipe =>
  everyChoice(wish).map(({ recipe }) => recipe).reduce((best, recipe) => (refusalsOf(recipe).length < refusalsOf(best).length ? recipe : best));

/** Why no castle can be as a wish asks, or nothing if one can. */
export const refusalsFor = (wish: Wish): string[] => (choicesFor(wish).length > 0 ? [] : refusalsOf(nearest(wish)));

/** What the page would like that has no place in a castle whose symmetry and wall are both asked for. */
export function goneWithout(wish: Wish): (typeof GIVEN_UP)[number][] {
  if (!wish.symmetry || !wish.curtainWall) return [];
  const recipe = withThese(wish, wish.symmetry, wish.curtainWall);
  return GIVEN_UP.filter((property) => wish[property] === undefined && recipe[property] !== PAGE_RECIPE[property]);
}
