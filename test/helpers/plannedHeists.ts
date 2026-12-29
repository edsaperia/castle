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
import { placeFirstOfFreed } from '../../src/heist/between';
import { heistGameNamed } from '../../src/heist/games/list';
import { wholePlanSteps, type WholePlan } from '../../src/heist/wholePlan';
import { pagesOf } from '../../src/castle/pages';
import { nameRooms } from '../../src/heist/places';
import type { Beat, Plan } from '../../src/heist/plan';
import type { Level } from '../../src/player/level';
import { createMeshLevel } from '../../src/player/meshLevel';
import { planInHooks } from './castleInHooks';
import { wrongOnBoard } from './boardTrue';
import { wrongInPlan } from './toldTrue';

/** How many steps the whole plan is made in, and one more (`wholePlanSteps`). */
const PLAN_STEPS = 9;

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
    // Its plan a step at a time, a hook for each, for the whole of it can take more than a hook's ten seconds (Foxhall 3).
    let steps: Generator<void, WholePlan | undefined> | undefined;
    const step = () => {
      if (plan) return;
      steps ??= wholePlanSteps(dressed, level, graph);
      const next = steps.next();
      if (next.done) plan = next.value!.plan;
    };
    for (let i = 0; i < PLAN_STEPS; i++) beforeAll(step);
    beforeAll(() => { if (!plan) throw new Error(`the plan of ${id} ${seed} takes more than ${PLAN_STEPS} steps`); });

    // Where the one before ended, or where the crew gathered at a round's start, or further on where somebody has walked
    // in a later round, or beside the last of them where walks are short, or where their way in begins.
    it('has every beat start where that one of the crew last was, unless the plan says why not', () => {
      expect(checkPlan(plan, dressed, graph, level).filter((problem) => /does not start/.test(problem))).toEqual([]);
    });

    // A stranger freed Bat in Belfry Crag and only ever walked as him, for the guard to creep past had his place; another never played him at all (#161).
    it('has whoever is let out play, and do something that only they can wherever there is a place for it', () => {
      for (const [freed, { friend }] of plan.beats.entries()) if (friend) {
        const isTheirs = ({ who, kind }: Beat, i: number) => i > freed && who === friend.who && kind !== 'out';
        const doesOwn = ({ beats }: Plan) => beats.some((beat, i) => isTheirs(beat, i) && heistGameNamed(beat.game?.name)?.who === friend.who);
        expect(plan.beats.some(isTheirs)).toBe(true);
        if (doesOwn(plan)) continue;
        // None: then there is no place for one, though nothing else were on their ways.
        const search = placeFirstOfFreed({ ...plan, beats: plan.beats.map((beat, i) => (isTheirs(beat, i) ? { ...beat, game: undefined } : beat)) }, dressed, level, nameRooms(dressed), graph);
        let step = search.next();
        while (!step.done) step = search.next();
        expect(doesOwn(step.value)).toBe(false);
      }
    });

    it('has no candles to put out where somebody sleeps in the dark', () => {
      const dark = dressed.windows.flatMap(({ room, isCurtained }) => (isCurtained ? [room] : []));
      expect(dark).not.toContain(plan.beats.find(({ game }) => game?.name === 'swoop')?.game!.room ?? '');
    });

    it('has all that is told of its scenes come true, and tells of all that is met in them (#614)', () => {
      expect(wrongInPlan(plan, nameRooms(dressed), graph)).toEqual([]);
    });

    it('has what is drawn of them on the plan so too: no knots, nothing used that never lay there, and nothing off its page', () => {
      expect(wrongOnBoard(plan, nameRooms(dressed), graph, pagesOf(dressed))).toEqual([]);
    });

    it('passes every check of the plan', () => {
      expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
    });
  });
}
