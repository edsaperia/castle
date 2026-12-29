// The seeds that the browser checks of minigames being tried begin at (`tried <name> <seed>` in tools/browserChecks/list.ts):
// each castle has a place for its game at once, as the page plans it with that game asked for (src/heist/wholePlan.ts),
// so that a seed that drifts is found here in a minute, and not in the browser as a time run out (test/browser/tried.ts).
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, type Planned } from '../../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../../src/castle/dressCastle';
import { settle } from '../../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../../src/guards/navigation';
import { gamesIn } from '../../src/heist/friend';
import type { Plan } from '../../src/heist/plan';
import { wholePlanSteps, type WholePlan } from '../../src/heist/wholePlan';
import type { Level } from '../../src/player/level';
import { createMeshLevel } from '../../src/player/meshLevel';
import { CHECKS } from '../../tools/browserChecks/list';
import { planInHooks } from './castleInHooks';

/** Every `tried` check in the list, as its game and seed. */
export const TRIED: readonly (readonly [name: string, seed: number])[] = CHECKS.flatMap(({ run }) => {
  const [script, name, seed] = run.split(' ');
  return script === 'tried' ? [[name, Number(seed)] as const] : [];
});

/** For each of these: its castle has a place for its game, at once. */
export function checkTriedSeeds(tried: readonly (readonly [name: string, seed: number])[]): void {
  describe.each(tried)('the castle of the browser check tried %s %i', (name, seed) => {
    let [planned, dressed, level, graph, plan] = [] as unknown as [Planned, DressedCastle, Level, NavGraph, Plan | undefined];
    // As the page has it at `?heist&try=<name>&seed=<seed>`: the page's own wishes, nothing tried before on the device.
    planInHooks(settle({}, seed), seed, true, (own) => { planned = own; });
    beforeAll(() => { dressed = planned.dressed ?? dressCastle(planned.plan); });
    beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); });
    beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); });
    let steps: Generator<void, WholePlan | undefined> | undefined;
    let isDone = false;
    const step = () => {
      if (isDone) return;
      steps ??= wholePlanSteps(dressed, level, graph, { seen: {}, wants: name });
      const next = steps.next();
      if (next.done) [isDone, plan] = [true, next.value?.plan];
    };
    for (let i = 0; i < 9; i++) beforeAll(step);

    // Where the page looks for it (`goToTried` in src/heist/play/goToTried.ts): a beat that has it, or begins with it.
    it('has a place for it, so the page begins there and is not sent on to another', () => {
      expect(isDone).toBe(true);
      expect(plan?.beats.some((beat) => gamesIn(beat).includes(name) || beat.comesIn?.name === name), `castle ${seed} has no ${name}`).toBe(true);
    });
  });
}
