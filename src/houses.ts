// The houses that hold the castles, each an animal: whose guards walk a castle, and whose arms are on its flags, banners,
// shields and windows. A castle's recipe names its house (`house`), or none, and then its arms are rolled from its seed.
//
// Everything with arms on it asks for those of a castle's seed (`housesOf` in `src/materials/flags.ts`), so the house is
// told once for a seed, here, and each thread is told what the page has been (`src/castle/workshop.ts`).

/** In the campaign's order, and then the two of free play. */
export const HOUSE_NAMES = ['crumb', 'dangle', 'drool', 'honk', 'scratch', 'hoot', 'swank', 'nod', 'fleece'] as const;
export type HouseName = (typeof HOUSE_NAMES)[number];
export type HouseChoice = HouseName | 'none';

const named = new Map<number, HouseName>();

/** Says whose castle the one of a seed is. */
export function nameHouse(seed: number, house: HouseChoice = 'none'): void {
  if (!HOUSE_NAMES.includes(house as HouseName)) named.delete(seed);
  else named.set(seed, house as HouseName);
}
export const houseOf = (seed: number): HouseName | undefined => named.get(seed);

/** All that has been named, for another thread. */
export const namedHouses = (): readonly (readonly [seed: number, house: HouseName])[] => [...named];
export function takeHouses(houses: ReturnType<typeof namedHouses>): void {
  named.clear();
  for (const [seed, house] of houses) named.set(seed, house);
}
