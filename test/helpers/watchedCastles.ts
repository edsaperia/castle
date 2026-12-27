import { beforeAll, describe, expect, it } from 'vitest';
import { placeGames } from '../../src/heist/games';
import { checkPlan } from '../../src/heist/checkPlan';
import type { Plan } from '../../src/heist/plan';
import { placeWatches } from '../../src/heist/watches';
import { WATCHING } from '../../src/minigames/evade/measures';
import { parOf, startEvade } from '../../src/minigames/evade/evade';
import { heistInHooks, type HeistCastle } from './heistCastles';
import { playEvade } from './playEvade';

const all = <T>(steps: Generator<void, T>): T => {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value as T;
  }
};

/** Which castles each of the two files looks at: 12 in all, or as many as `CASTLES` says (`npm run watches`). */
export function seedsOf(file: number): number[] {
  const each = Math.ceil((Number(process.env.CASTLES) || 12) / 2);
  return Array.from({ length: each }, (_, i) => 100 + file * each + i);
}

/** What has to hold of the scenes past the guards in the heist of every castle. Told how many there were, for a check on them all. */
export function checkWatchesOf(seeds: readonly number[], found: Map<number, number>) {
  describe.each(seeds)('past the guards in castle %i', (seed) => {
    let [castle, before, plan] = [] as unknown as [HeistCastle, Plan, Plan];
    heistInHooks(seed, (own) => { castle = own; });
    beforeAll(() => {
      const { dressed, level, names, graph } = castle;
      before = all(placeGames(castle.plan, dressed, level, names));
      plan = all(placeWatches(before, dressed, level, names, graph));
      found.set(seed, plan.beats.filter(({ game }) => game?.watch).length);
    }, 60_000);

    it('is once in a round at most, never first, and nowhere with another minigame', () => {
      const own = plan.beats.filter(({ game }) => game?.watch);
      expect(new Set(own.map(({ round }) => round)).size).toBe(own.length);
      expect(plan.beats[0].game?.watch).toBeUndefined();
      plan.beats.forEach((beat, i) => {
        if (before.beats[i].game) return expect(beat).toEqual(before.beats[i]);
        if (!beat.game) return expect(beat).toEqual(before.beats[i]);
        expect(beat.route.through).toContain(beat.game.room);
        const { watch } = beat.game;
        expect(beat.target - before.beats[i].target).toBeCloseTo(parOf(watch!) - watch!.walk);
      });
      expect(new Set(plan.beats.flatMap(({ game }) => (game ? [game.room] : []))).size).toBe(plan.beats.filter(({ game }) => game).length);
      expect(checkPlan(plan, castle.dressed, castle.graph, castle.level)).toEqual([]);
    });

    it('is always possible, on time, and as early or as late as it is meant to be', () => {
      for (const { game } of plan.beats) {
        const watch = game?.watch;
        if (!watch) continue;
        const { margin } = WATCHING[watch.round];
        // Early is late by all but so much of a round.
        for (const late of [0, margin, watch.period - margin]) {
          const run = playEvade(startEvade(watch, castle.level), late);
          expect(run.happenings.map(({ kind }) => kind).filter((kind) => kind !== 'hidden'), `${late.toFixed(1)} s late in ${watch.room}`).toEqual(['past']);
        }
      }
    });
  });
}
