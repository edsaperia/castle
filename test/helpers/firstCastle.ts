import { beforeAll } from 'vitest';
import { castleNamed } from '../../src/campaign/castles';
import { planFor, planSteps, type Planned } from '../../src/castle/createCastle';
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
  /** How many have it at least, by a wide margin, and among how many of the first: 1 of 20. */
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

/**
 * The same, where what is done to look at a seed is long: `has` gives its steps one after another, by yielding between them,
 * and each step has a hook of its own. A seed has `steps` hooks, and its last does what is left.
 */
export function firstInStepHooks<T>({ what, has, least = 1, among = SEEDS, steps }: Omit<Sought<T>, 'has'> & { has: (seed: number) => Generator<unknown, T | undefined>; steps: number }, done: (found: T, seed: number, all: readonly T[]) => void) {
  const found: { seed: number; made: T }[] = [];
  let looked = 0;
  for (let seed = 1; seed <= among; seed++) {
    let looking: Generator<unknown, T | undefined> | undefined;
    for (let step = 1; step <= steps; step++) beforeAll(() => {
      if (found.length >= least) return;
      if (step === 1) {
        looked++;
        looking = has(seed);
      }
      if (!looking) return;
      const made = orNone(() => {
        for (;;) {
          const next = looking!.next();
          if (next.done) return next.value;
          if (step < steps) return undefined;
        }
      });
      // Done with this seed once its look has ended, or failed for want of a floor plan.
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

/** A castle of the campaign's, several of them by turns, or the page's own, and what is asked of it besides. */
export interface Asked { id?: string | readonly string[]; wish?: RecipeRequest }

/**
 * The castles built for their heist, one after another. A castle that will not do for its heist is passed over for the next
 * seed's, so that many seeds can end in one castle (Mousehold's 1 to 9 all do): the next is looked for beyond the last.
 */
function castlesOf({ id, wish }: Asked) {
  const ids = typeof id === 'object' ? id : [id];
  const next = ids.map(() => 1);
  let turn = 0;
  return (): Planned & { asked: number } => {
    const own = turn++ % ids.length;
    const asked = next[own];
    const planned = planFor(recipeOf(ids[own], wish, asked), asked, true);
    next[own] = Math.max(asked, planned.plan.seed) + 1;
    return { ...planned, asked };
  };
}

/** `castlesOf` a step at a time: each castle planned by `planSteps`, yielding between its steps. */
function castleStepsOf({ id, wish }: Asked) {
  const ids = typeof id === 'object' ? id : [id];
  const next = ids.map(() => 1);
  let turn = 0;
  return function* (): Generator<unknown, Planned & { asked: number }> {
    const own = turn++ % ids.length;
    const asked = next[own];
    const steps = planSteps(recipeOf(ids[own], wish, asked), asked, true);
    let step = steps.next();
    for (; !step.done; step = steps.next()) yield;
    next[own] = Math.max(asked, step.value.plan.seed) + 1;
    return { ...step.value, asked };
  };
}

/** How many steps `planSteps` takes at most: a hook for each. */
const PLAN_STEPS = 6;

/**
 * `firstCastleInHooks` a step in each hook: each castle planned a step at a time, and then looked at by the steps that `has`
 * gives, by yielding between them, `steps` of them at most.
 */
export function firstCastleInStepHooks<T>({ id, wish, has, steps, ...sought }: Omit<Sought<T>, 'has'> & Asked & { has: (planned: Planned, seed: number) => Generator<unknown, T | undefined>; steps: number }, done: (found: T, seed: number, all: readonly T[]) => void) {
  const nextOf = castleStepsOf({ id, wish });
  firstInStepHooks({
    ...sought, steps: PLAN_STEPS + steps, what: `${sought.what}, of the castles of ${[id ?? 'the page'].flat().join(', ')}`,
    has: function* () { const planned = yield* nextOf(); return yield* has(planned, planned.asked); },
  }, done);
}

/** The same among the castles built for their heist, no two of them one castle. */
export function firstCastleInHooks<T>({ id, wish, has, ...sought }: Omit<Sought<T>, 'has'> & Asked & { has: (planned: Planned, seed: number) => T | undefined }, done: (found: T, seed: number, all: readonly T[]) => void) {
  const nextOf = castlesOf({ id, wish });
  firstInHooks({ ...sought, what: `${sought.what}, of the castles of ${[id ?? 'the page'].flat().join(', ')}`, has: () => { const planned = nextOf(); return has(planned, planned.asked); } }, done);
}

/** The plan of the first castle of the campaign that shows something, all in one hook with time for it. */
export function firstCastle(id: string, wish: RecipeRequest, has: (plan: FloorPlan) => boolean): FloorPlan {
  for (let seed = 1; seed <= SEEDS; seed++) {
    const { plan } = planFor(recipeOf(id, wish, seed), seed, true);
    if (has(plan)) return plan;
  }
  throw new Error(`No castle of ${id} has it, of seeds 1 to ${SEEDS}.`);
}

/** One castle of several, with its seed, and the seed it was asked for by. */
export interface Made<T> { seed: number; asked: number; made: T }

/** The plans of the first castles built for their heist, no two of them one castle, a castle in each hook: planned once for all the tests of a file. */
export function castlesInHooks(count: number, asked: Asked, done: (all: readonly Made<FloorPlan>[]) => void) {
  const all: Made<FloorPlan>[] = [];
  const nextOf = castlesOf(asked);
  for (let i = 0; i < count; i++) beforeAll(() => { const { plan, asked: own } = nextOf(); all.push({ seed: plan.seed, asked: own, made: plan }); }, 60_000);
  beforeAll(() => done(all));
}

/** What is made of each of several castles, one in each hook: such as each of them dressed. */
export function eachInHooks<T, U>(count: number, from: () => readonly Made<T>[], make: (made: T, asked: number) => U, done: (all: readonly Made<U>[]) => void) {
  const all: Made<U>[] = [];
  for (let i = 0; i < count; i++) beforeAll(() => { const { seed, asked, made } = from()[i]; all.push({ seed, asked, made: make(made, asked) }); }, 60_000);
  beforeAll(() => done(all));
}

/**
 * That a rule holds in so many of these castles at least, for one that the search for a floor plan cannot always keep. It
 * says how many there are, and fails with the whys of those that are not as they should be.
 */
export function inMost<T>(all: readonly Made<T>[], least: number, check: (made: T, seed: number) => void) {
  const wrong = all.flatMap(({ seed, made }) => {
    try {
      check(made, seed);
      return [];
    } catch (error) {
      return [`${seed}: ${(error as Error).message.split('\n')[0]}`];
    }
  });
  const count = `${all.length - wrong.length} of ${all.length} are as they should be`;
  if (wrong.length) console.info(`${count}: not ${wrong.join('; ')}`);
  if (all.length - wrong.length < least) throw new Error(`Only ${count}, and ${least} were wanted. ${wrong.join('; ')}`);
}

/**
 * Several searches among the same castles, each castle planned, and made into what they all look at, once for all of
 * them: so that a file whose describes each look for the first castles that have something does not plan the same castles
 * again for each. Call it at the top of the file; each describe then asks of what was made with the `firstOf` it gives,
 * just as `firstCastleInHooks` would, with the same counts and the same failure if too few have it. It plans no castle
 * more than the most searches want, and stops when every search has as many as it wants.
 */
export function sharedFirstCastles<M>({ id, wish, among: most = SEEDS }: Asked & { among?: number }, make: (planned: Planned, seed: number) => M | undefined) {
  const nextOf = castlesOf({ id, wish });
  const made: (M | undefined)[] = [];
  const wants: { has: (made: M) => unknown; least: number; among: number; found: unknown[]; looked: number }[] = [];
  /** A search looks at what is new to it, until it has as many as it wants or has looked at as many as it may. */
  const lookOn = (want: (typeof wants)[number]) => {
    for (; want.looked < Math.min(made.length, want.among) && want.found.length < want.least; want.looked++) {
      const own = made[want.looked];
      const has = own === undefined ? undefined : want.has(own);
      if (has !== undefined) want.found.push(has);
    }
  };
  // Every search looks at each castle in the hook that makes it, which has time for it: what they look at may be made only
  // when they ask for it.
  const lookAll = () => { for (const want of wants) lookOn(want); };
  const isDone = () => wants.every((want) => want.found.length >= want.least || made.length >= want.among);
  for (let i = 0; i < most; i++) beforeAll(() => {
    lookAll();
    if (isDone()) return;
    made.push(orNone(() => { const planned = nextOf(); return make(planned, planned.asked); }));
    lookAll();
  }, 60_000);
  return function firstOf<T>({ what, has, least = 1, among = SEEDS }: { what: string; has: (made: M) => T | undefined; least?: number; among?: number }, done: (all: readonly T[]) => void) {
    if (among > most) throw new Error(`${what}: looked for among ${among}, but only ${most} are made.`);
    const want = { has, least, among, found: [] as unknown[], looked: 0 };
    wants.push(want);
    beforeAll(() => {
      lookOn(want);
      const count = `${want.found.length} of ${want.looked} have ${what}, of the castles of ${[id ?? 'the page'].flat().join(', ')}`;
      if (want.found.length < least) throw new Error(`Only ${count}: ${least} were wanted. Either it has become rare, or it is not there any more.`);
      console.info(count);
      done(want.found as T[]);
    });
  };
}
