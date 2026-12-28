import { beforeAll } from 'vitest';
import { bothLevels, buildLand, castleSolids, firstPlan, planFor, planSteps, startBefore, type Castle, type Outdoors, type Planned } from '../../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../../src/castle/dressCastle';
import type { FloorPlan } from '../../src/floorplan/floorPlan';
import { createMeshLevel, openMeshLevel } from '../../src/player/meshLevel';
import type { Level } from '../../src/player/level';
import type { RecipeRequest } from '../../src/recipe/recipe';
import { flatGround } from './castleChecks';
import type { Standing } from './grandChecks';
import { USUAL_RECIPE } from './usualRecipe';

/*
 * A castle made in hooks, a step in each, so that each step has a hook's own time. CI has taken over 10 s, which is all
 * that a hook has, to make a whole castle in one. Each gives the castle to `done` in a hook of its own too, so what a
 * test works out from the castle once has its own time as well.
 */

/** What `createCastle` makes. */
export function castleInHooks(recipe: RecipeRequest, seed: number, done: (castle: Castle) => void) {
  let [planned, dressed, stone, outdoors]: [Planned?, DressedCastle?, Level?, Outdoors?] = [];
  beforeAll(() => { planned = planFor(recipe, seed); });
  beforeAll(() => { dressed = dressCastle(planned!.plan); });
  beforeAll(() => { stone = createMeshLevel(castleSolids(dressed!)); });
  beforeAll(() => { outdoors = buildLand(recipe, seed, planned); });
  beforeAll(() => {
    const { ground, onLand, start, level } = outdoors!;
    done({ plan: planned!.plan, dressed: dressed!, ground, onLand, level: bothLevels(stone!, openMeshLevel(level)), start });
  });
}

/** What `standCastle` makes: a dressed castle on flat ground. */
export function standInHooks(request: RecipeRequest, seed: number, done: (castle: Standing) => void) {
  let [plan, dressed, level]: [FloorPlan?, DressedCastle?, Level?] = [];
  beforeAll(() => { plan = firstPlan({ ...USUAL_RECIPE, ...request }, seed); });
  beforeAll(() => { dressed = dressCastle(plan!); });
  beforeAll(() => { level = createMeshLevel([flatGround(dressed!.storeys), ...castleSolids(dressed!)]); });
  beforeAll(() => { done({ plan: plan!, dressed: dressed!, level: level!, start: startBefore(plan!) }); });
}

/**
 * What `planFor` plans, a step in each of six hooks: a heist's castle that asks for a machine, a high bridge and crossings may
 * be planned three times and dressed each time, to keep its machine.
 */
export function planInHooks(recipe: RecipeRequest, seed: number, isHeist: boolean, done: (planned: Planned) => void, limit?: number) {
  let steps: Generator<Planned, Planned> | undefined;
  let planned: Planned | undefined;
  const step = () => {
    if (planned) return;
    steps ??= planSteps(recipe, seed, isHeist);
    const next = steps.next();
    if (next.done) planned = next.value;
  };
  for (let i = 0; i < 6; i++) beforeAll(step, limit);
  beforeAll(() => { done(planned!); });
}

/**
 * What `dressCastle(planFor(...).plan)` makes, a step in each hook: planned as `planInHooks` plans it, dressed in a hook of
 * its own after (or not again, where planning it dressed it already), and given to `done` in another. On GitHub's slow
 * machines a castle planned and dressed in one hook took over the ten seconds that a hook has. One castle's floor plan
 * alone can take that long there (castle 102, 5.7 s on a quick machine), and has no steps within it: so planning and
 * dressing have twenty seconds each here, where the two together had sixty.
 */
const LIMIT = 20_000;
export function dressedInHooks(recipe: RecipeRequest, seed: number, isHeist: boolean, done: (dressed: DressedCastle, planned: Planned) => void) {
  let [planned, dressed]: [Planned?, DressedCastle?] = [];
  planInHooks(recipe, seed, isHeist, (own) => { planned = own; }, LIMIT);
  beforeAll(() => { dressed = planned!.dressed ?? dressCastle(planned!.plan); }, LIMIT);
  beforeAll(() => { done(dressed!, planned!); });
}
