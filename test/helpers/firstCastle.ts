import { beforeAll } from 'vitest';
import { castleNamed } from '../../src/campaign/castles';
import { planFor, type Planned } from '../../src/castle/createCastle';
import { settle } from '../../src/castle/wish';
import { NoFloorPlan } from '../../src/floorplan/createFloorPlan';
import type { FloorPlan } from '../../src/floorplan/floorPlan';
import type { RecipeRequest } from '../../src/recipe/recipe';

/*
 * A test of a rule names the thing it is about, and not the number of a castle that had it (#386): a change to how castles
 * are laid out makes castle 16 another castle, and a test that named it is red with nothing wrong. These look through the
 * castles of a fixed range of seeds for the first that has the thing, and fail if there are too few with it.
 */

/** How many seeds are looked at: a thing that none of these has is too seldom there. */
const SEEDS = 20;

/** What is looked for: in words, for the message, and what the test wants of a castle that has it. */
export interface Sought<T> {
  what: string;
  /** What the test is given of the castle of a seed that has it; undefined for one that does not. */
  has: (seed: number) => T | undefined;
  /** How many have it at least, by a wide margin, and among how many of the first seeds: 1 of 20. */
  least?: number;
  among?: number;
}

const recipeOf = (id: string | undefined, wish: RecipeRequest | undefined, seed: number) => settle({ ...(id === undefined ? {} : castleNamed(id)!.recipe), ...wish }, seed);

function orNone<T>(make: () => T): T | undefined {
  try {
    return make();
  } catch (error) {
    if (error instanceof NoFloorPlan) return undefined;
    throw error;
  }
}

/**
 * The first castle that has something, looked for in hooks, a seed in each. It stops looking as soon as as many as there
 * should be are found. A seed that has no castle at all has not got it.
 */
export function firstInHooks<T>({ what, has, least = 1, among = SEEDS }: Sought<T>, done: (found: T, seed: number, all: readonly T[]) => void) {
  const found: { seed: number; made: T }[] = [];
  let looked = 0;
  for (let seed = 1; seed <= among; seed++) {
    beforeAll(() => {
      if (found.length >= least) return;
      looked++;
      const made = orNone(() => has(seed));
      if (made !== undefined) found.push({ seed, made });
    }, 60_000);
  }
  beforeAll(() => {
    const count = `${found.length} of ${looked} have ${what}`;
    if (found.length < least) throw new Error(`Only ${count}: ${least} were wanted. Either it has become rare, or it is not there any more.`);
    console.info(`${count}: ${found.map(({ seed }) => seed).join(', ')}`);
    done(found[0].made, found[0].seed, found.map(({ made }) => made));
  }, 60_000);
}

/** The same among the castles built for their heist: a castle of the campaign's, or the page's own. */
export const firstCastleInHooks = <T>({ id, wish, has, ...sought }: Omit<Sought<T>, 'has'> & { id?: string; wish?: RecipeRequest; has: (planned: Planned, seed: number) => T | undefined }, done: (found: T, seed: number, all: readonly T[]) => void) =>
  firstInHooks({ ...sought, what: `${sought.what}, of the castles of ${id ?? 'the page'}`, has: (seed) => has(planFor(recipeOf(id, wish, seed), seed, true), seed) }, done);

/** The plan of the first castle of the campaign that shows something, all in one hook with time for it. */
export function firstCastle(id: string, wish: RecipeRequest, has: (plan: FloorPlan) => boolean): FloorPlan {
  for (let seed = 1; seed <= SEEDS; seed++) {
    const { plan } = planFor(recipeOf(id, wish, seed), seed, true);
    if (has(plan)) return plan;
  }
  throw new Error(`No castle of ${id} has it, of seeds 1 to ${SEEDS}.`);
}
