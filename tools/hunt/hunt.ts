// Hunts through one castle for faults, with every check (docs/HUNTER.md).
import { bothLevels, buildLand, buildStone, planFor, type Outdoors, type Stone } from '../../src/castle/createCastle';
import { propsOf } from '../../src/castle/features';
import { openMeshLevel } from '../../src/player/meshLevel';
import type { RecipeRequest } from '../../src/recipe/recipe';
import { huntAddress, type HuntCase } from './castles';
import { heistFindings } from './heist';
import { merged, type Finding, type Hunted } from './finding';
import { propInDoorwayFindings, propInStoneFindings, propOverlapFindings, roadFindings } from './props';
import { denseLookFindings, degenerateFindings, floatingFindings, lookFindings, vaultFindings, vaultSeamFindings, vaultStepFindings, zFightingFindings } from './stone';
import { roomFindings, routeFindings } from './walking';

/** The checks by name. */
export const CHECKS = ['look', 'dense look', 'vaults', 'vault seams', 'vault steps', 'z-fighting', 'floating', 'degenerate', 'routes', 'rooms', 'heist', 'prop overlaps', 'props in stone', 'props in doorways', 'road'] as const;
export type CheckName = (typeof CHECKS)[number];

/** A castle as the checks need it: its plan, its stone, its land, how the player meets them all, and its solid props. */
/** `isHeist` builds it round the heist of its seed, as the page does. */
export function buildToHunt(recipe: RecipeRequest, seed: number, isHeist = false) {
  const planned = planFor(recipe, seed, isHeist);
  return putTogether(buildStone(recipe, seed, planned), buildLand(recipe, seed, planned));
}

/** The same from its stone and its land, for a test that makes each in a hook of its own. */
export function putTogether({ plan, dressed, level: stoneLevel }: Stone, { ground, start, level: landLevel }: Outdoors) {
  const land = openMeshLevel(landLevel);
  const level = bothLevels(openMeshLevel(stoneLevel), land);
  const props = propsOf(dressed).flatMap(({ props: { models, pieces } }) => pieces.filter(({ block }) => block).map(({ model, at }) => ({ kind: models[model].kind, at })));
  /** How high the land is under a place, or over it if the place is in the land. */
  const landAt = (x: number, y: number, z: number) => land.surfaceBelow(x, -y, z + 3, z - 20);
  return { plan, dressed, ground, built: { plan, dressed }, walkable: { plan, level, start, approach: ground.approach, props }, landAt };
}

/** What each check finds in a castle, asked for by its name. */
export function checksOf({ plan, ground, built, walkable, landAt }: ReturnType<typeof buildToHunt>): Record<CheckName, () => Finding[]> {
  return {
    'look': () => lookFindings(built),
    'dense look': () => denseLookFindings(built),
    'vaults': () => vaultFindings(built),
    'vault seams': () => vaultSeamFindings(built),
    'vault steps': () => vaultStepFindings(built),
    'z-fighting': () => zFightingFindings(built),
    'floating': () => floatingFindings(built, landAt),
    'degenerate': () => degenerateFindings(built),
    'routes': () => routeFindings(walkable),
    'rooms': () => roomFindings(walkable),
    'heist': () => (plan.critical ? heistFindings(built) : []),
    'prop overlaps': () => propOverlapFindings(built),
    'props in stone': () => propInStoneFindings(built),
    'props in doorways': () => propInDoorwayFindings(built),
    'road': () => roadFindings({ ...built, ground }),
  };
}

export function huntCastle({ name, recipe, seed, isHeist }: HuntCase, only: readonly CheckName[] = CHECKS): Hunted {
  const started = performance.now();
  const castle = buildToHunt(recipe, seed, isHeist);
  const checks = checksOf(castle);
  const { plan } = castle;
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
  return { name, recipe: recipe as unknown as Record<string, unknown>, address: huntAddress({ recipe, isHeist }, plan.seed), seed, planSeed: plan.seed, seconds: (performance.now() - started) / 1000, timings, findings, errors };
}
