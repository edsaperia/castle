// Hunts through one castle for faults, with every check (docs/HUNTER.md).
import { bothLevels, buildLand, buildStone, planFor } from '../../src/castle/createCastle';
import { propsOf } from '../../src/castle/features';
import { openMeshLevel } from '../../src/player/meshLevel';
import type { RecipeRequest } from '../../src/recipe/recipe';
import { merged, type Finding, type Hunted } from './finding';
import { propInDoorwayFindings, propInStoneFindings, propOverlapFindings, roadFindings } from './props';
import { denseLookFindings, degenerateFindings, floatingFindings, lookFindings, vaultFindings, vaultSeamFindings, vaultStepFindings, zFightingFindings } from './stone';
import { roomFindings, routeFindings } from './walking';

/** The checks by name. */
export const CHECKS = ['look', 'dense look', 'vaults', 'vault seams', 'vault steps', 'z-fighting', 'floating', 'degenerate', 'routes', 'rooms', 'prop overlaps', 'props in stone', 'props in doorways', 'road'] as const;
export type CheckName = (typeof CHECKS)[number];

/** A castle as the checks need it: its plan, its stone, its land, how the player meets them all, and its solid props. */
export function buildToHunt(recipe: RecipeRequest, seed: number) {
  const planned = planFor(recipe, seed);
  const { plan, dressed, level: stoneLevel } = buildStone(recipe, seed, planned);
  const { ground, start, level: landLevel } = buildLand(recipe, seed, planned);
  const land = openMeshLevel(landLevel);
  const level = bothLevels(openMeshLevel(stoneLevel), land);
  const props = propsOf(dressed).flatMap(({ props: { models, pieces } }) => pieces.filter(({ block }) => block).map(({ model, at }) => ({ kind: models[model].kind, at })));
  // On the land, or in it.
  const isOnLand = (x: number, y: number, z: number) => land.surfaceBelow(x, -y, z + 3, z - 0.05) !== undefined;
  return { plan, dressed, ground, built: { plan, dressed }, walkable: { plan, level, start, approach: ground.approach, props }, isOnLand };
}

export function huntCastle(name: string, recipe: RecipeRequest, seed: number, only: readonly CheckName[] = CHECKS): Hunted {
  const started = performance.now();
  const { plan, ground, built, walkable, isOnLand } = buildToHunt(recipe, seed);
  const checks: Record<CheckName, () => Finding[]> = {
    'look': () => lookFindings(built),
    'dense look': () => denseLookFindings(built),
    'vaults': () => vaultFindings(built),
    'vault seams': () => vaultSeamFindings(built),
    'vault steps': () => vaultStepFindings(built),
    'z-fighting': () => zFightingFindings(built),
    'floating': () => floatingFindings(built, isOnLand),
    'degenerate': () => degenerateFindings(built),
    'routes': () => routeFindings(walkable),
    'rooms': () => roomFindings(walkable),
    'prop overlaps': () => propOverlapFindings(built),
    'props in stone': () => propInStoneFindings(built),
    'props in doorways': () => propInDoorwayFindings(built),
    'road': () => roadFindings({ ...built, ground }),
  };
  const findings: Finding[] = [];
  const errors: Record<string, string> = {};
  const timings: Record<string, number> = { building: (performance.now() - started) / 1000 };
  for (const check of only) {
    const begun = performance.now();
    try {
      findings.push(...merged(checks[check]()));
    } catch (error) {
      errors[check] = (error as Error).stack ?? String(error);
    }
    timings[check] = (performance.now() - begun) / 1000;
  }
  return { name, recipe: plan.recipe as unknown as Record<string, unknown>, seed, planSeed: plan.seed, seconds: (performance.now() - started) / 1000, timings, findings, errors };
}
