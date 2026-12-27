// Which castles the hunter makes (docs/HUNTER.md): those that people get. Every other one is the page's own, with nothing
// asked for; every fourth is built round a heist, as the page makes it while its *Heist* switch is on; and every fourth is
// one that somebody asked something of. The seed settles the rest of each, as on the page.
import { writeAddress } from '../../src/castle/address';
import { settle, type SettledRecipe, type Wish } from '../../src/castle/wish';

export interface HuntCase { name: string; recipe: SettledRecipe; seed: number; isHeist: boolean }

/** What is asked for in turn, besides nothing at all. */
export const WISHES: readonly { name: string; wish: Wish }[] = [
  { name: 'grand rooms, crag, gatehouse', wish: { roomSizes: 'grand', siteKind: 'crag', entrance: 'gatehouse' } },
  { name: 'usual rooms, nothing grand', wish: { roomSizes: 'usual', greatArches: 0, greatTowers: 0, stairwells: 0, descents: 0 } },
  { name: 'coast, moat', wish: { siteKind: 'coast', entrance: 'moat' } },
  { name: 'magic 3, two stairwells', wish: { magic: 3, stairwells: 2 } },
  { name: 'river, barbican', wish: { siteKind: 'river', entrance: 'barbican' } },
  { name: 'three scales', wish: { scales: 3 } },
  { name: 'gorge, many walkways and buttresses', wish: { siteKind: 'gorge', walkways: 'many', buttresses: 'many' } },
  { name: 'symmetric core, porch', wish: { symmetryDegree: 'core', entrance: 'porch' } },
  { name: 'small', wish: { floors: 3, pathsToTopRoom: 2, otherDestinationRooms: 3 } },
  { name: 'smallest', wish: { size: 14, floors: 3, pathsToTopRoom: 1, otherDestinationRooms: 2, roomSizes: 'usual', chapel: 'any', greatArches: 0, greatTowers: 0, stairwells: 0, descents: 0, cloisters: 0, curtainWall: 'square', siteKind: 'valley' } },
];

/** The castles from one number in the list to another. The seeds are spread out from `first`, so a hunt can go on where another ended. */
export function huntCases(count: number, first = 1, from = 0): HuntCase[] {
  return Array.from({ length: count }, (_, k) => {
    const i = from + k;
    const seed = first + i * 7919;
    const { name, wish } = i % 4 === 3 ? WISHES[((i - 3) / 4) % WISHES.length] : { name: i % 4 === 1 ? 'heist' : 'page', wish: {} };
    return { name, recipe: settle(wish, seed), seed, isHeist: i % 4 === 1 };
  });
}

/** The page's address of a castle whose plan has this seed, for a link. */
export const huntAddress = ({ recipe, isHeist }: Pick<HuntCase, 'recipe' | 'isHeist'>, planSeed: number): string =>
  `?${writeAddress('', recipe, planSeed)}${isHeist ? '&heist' : ''}`;
