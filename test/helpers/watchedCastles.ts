import { beforeAll, describe, expect, it } from 'vitest';
import { placeGames } from '../../src/heist/games';
import { checkPlan } from '../../src/heist/checkPlan';
import type { Plan } from '../../src/heist/plan';
import { beginsAt, placeWatches } from '../../src/heist/watches';
import { startBonk } from '../../src/minigames/bonk/bonk';
import { lengthOf } from '../../src/minigames/bonk/lead';
import { playPatiently } from '../../src/minigames/bonk/patience';
import { leadIn, leastLength } from '../../src/minigames/bonk/place';
import { WATCHING } from '../../src/minigames/evade/measures';
import { parOf, startEvade } from '../../src/minigames/evade/evade';
import { howLitIn } from '../../src/guards/howLit';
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
    let [castle, before, plan, single] = [] as unknown as [HeistCastle, Plan, Plan, Plan];
    /** The same castle, of a recipe that asks for so many. */
    const withAtMost = (watches: number) => {
      const { dressed: { storeys }, level, names, graph } = castle;
      const asked = Object.assign(Object.create(Object.getPrototypeOf(storeys)), storeys, { plan: { ...storeys.plan, recipe: { ...storeys.plan.recipe, watches } } }) as typeof storeys;
      return all(placeWatches(before, { ...castle.dressed, storeys: asked }, level, names, graph));
    };
    heistInHooks(seed, (own) => { castle = own; });
    beforeAll(() => {
      const { dressed, level, names, graph } = castle;
      before = all(placeGames(castle.plan, dressed, level, names));
      plan = all(placeWatches(before, dressed, level, names, graph));
      found.set(seed, plan.beats.filter(({ game }) => game?.watch).length);
    }, 60_000);
    beforeAll(() => { single = withAtMost(1); }, 60_000);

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

    it('has no more than the recipe asks for, and then that of the latest round', () => {
      const own = plan.beats.filter(({ game }) => game?.watch);
      expect(single.beats.filter(({ game }) => game?.watch)).toEqual(own.slice(-1));
      expect(withAtMost(0)).toEqual(before);
    });

    it('has a stretch on which a guard who leads somebody off can be come up behind and bonked, in every round', () => {
      const { dressed: { storeys }, level } = castle;
      for (const round of [1, 3, 5] as const) {
        const lead = leadIn(storeys, level, round, seed)!;
        expect(lead, `round ${round}`).toBeDefined();
        expect(lengthOf(lead.way)).toBeGreaterThanOrEqual(leastLength(round) - 0.01);
        const run = playPatiently(startBonk(lead, level));
        expect(run.happenings.map(({ kind }) => kind)).not.toContain('unsure');
        expect(run.isFreed).toBe(true);
      }
    });

    it('begins by its start, and never where it would have to move them', () => {
      for (const { game } of plan.beats) {
        if (!game?.watch) continue;
        const { watch, room } = game;
        const from = (x: number, y = 0) => ({ x: watch.start.x + x, y: watch.start.y + y, z: watch.start.z });
        expect([beginsAt(game, undefined, from(0.9)), beginsAt(game, undefined, from(1.5)), beginsAt(game, room, from(1.5)), beginsAt(game, room, from(4)), beginsAt(game, undefined, from(0, 2))]).toEqual([true, false, true, false, false]);
      }
    });

    it('is always possible, on time, and as early or as late as it is meant to be', () => {
      for (const { game } of plan.beats) {
        const watch = game?.watch;
        if (!watch) continue;
        const { margin } = WATCHING[watch.round];
        // Early is late by all but so much of a round.
        for (const late of [0, margin, watch.period - margin]) {
          const run = playEvade(startEvade(watch, castle.level, undefined, howLitIn(castle)), late);
          // All but noticed is not noticed; and it is not told again and again.
          const nearly = run.happenings.filter(({ kind }) => kind === 'nearly').map(({ at }) => at);
          for (let k = 1; k < nearly.length; k++) expect(nearly[k] - nearly[k - 1]).toBeGreaterThanOrEqual(12);
          expect(run.happenings.map(({ kind }) => kind).filter((kind) => kind !== 'hidden' && kind !== 'nearly'), `${late.toFixed(1)} s late in ${watch.room}`).toEqual(['past']);
        }
      }
    });
  });
}
