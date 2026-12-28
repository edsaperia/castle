// Every campaign castle's heist, made as the timeline page makes it (src/heist/wholePlan.ts), held to the plan's rules
// (src/heist/checkPlan.ts). Each castle's steps in hooks of their own, and a test for each castle.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, type Planned } from '../../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../../src/castle/dressCastle';
import { settle } from '../../src/castle/wish';
import { castleNamed } from '../../src/campaign/castles';
import { buildNavGraph, clearJoins, type NavGraph } from '../../src/guards/navigation';
import { checkPlan } from '../../src/heist/checkPlan';
import { heistGameNamed } from '../../src/heist/games/list';
import { wholePlan } from '../../src/heist/wholePlan';
import type { Plan } from '../../src/heist/plan';
import type { Level } from '../../src/player/level';
import { createMeshLevel } from '../../src/player/meshLevel';
import { planInHooks } from './castleInHooks';

/** The campaign's heists that its counts are over: each castle on seeds 3, 5 and 9. */
export const CAMPAIGN_SEEDS = [3, 5, 9] as const;

/** For each of these castles and seeds: every beat starts where that one of the crew last was, unless the plan says otherwise, and the plan passes every one of its checks. */
export function checkPlannedHeists(heists: readonly (readonly [id: string, seed: number])[]): void {
  describe.each(heists)('the heist in %s, seed %i, as the page makes it', (id, seed) => {
    let [planned, dressed, level, graph, plan] = [] as unknown as [Planned, DressedCastle, Level, NavGraph, Plan];
    // Planned as the page plans it, a step in each hook; dressed already, where planning it had to.
    planInHooks(settle(castleNamed(id)!.recipe, seed), seed, true, (own) => { planned = own; });
    beforeAll(() => { dressed = planned.dressed ?? dressCastle(planned.plan); });
    beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); });
    beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); });
    beforeAll(() => { plan = wholePlan(dressed, level, graph)!.plan; });

    // Where the one before ended, or where the crew gathered at a round's start, or further on where somebody has walked
    // in a later round, or beside the last of them where walks are short, or where their way in begins.
    it('has every beat start where that one of the crew last was, unless the plan says why not', () => {
      expect(checkPlan(plan, dressed, graph, level).filter((problem) => /does not start/.test(problem))).toEqual([]);
    });

    // A stranger freed Bat in Belfry Crag and only ever walked as him, for the guard to creep past had his place (#161).
    it('has whoever is let out do something that only they can', () => {
      for (const [freed, { friend }] of plan.beats.entries()) {
        const theirs = plan.beats.filter(({ who, kind }, i) => i > freed && who === friend?.who && kind !== 'out');
        if (theirs.length === 0 || dressed.storeys.plan.recipe.watches === 0) continue;
        expect(theirs.map(({ game }) => heistGameNamed(game?.name)?.who), theirs.map(({ words }) => words).join(' | ')).toContain(friend!.who);
      }
    });

    it('has no candles to put out where somebody sleeps in the dark', () => {
      const dark = dressed.windows.flatMap(({ room, isCurtained }) => (isCurtained ? [room] : []));
      expect(dark).not.toContain(plan.beats.find(({ game }) => game?.name === 'swoop')?.game!.room ?? '');
    });

    it('passes every check of the plan', () => {
      expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
    });
  });
}
