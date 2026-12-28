import { describe, expect, it } from 'vitest';
import { topple } from '../src/heist/games/topple';
import type { Round } from '../src/minigames/frame';
import type { LaidOut } from '../src/minigames/topple/onPage';
import { solve } from '../src/minigames/topple/rules';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

for (const seed of [2, 3, 4, 5, 9]) {
  describe(`a topple on Dog’s way through the heist’s castle ${seed}`, () => {
    let castle: HeistCastle;
    heistInHooks(seed, (own) => { castle = own; });
    it('has a place in one of the rooms she goes through, by the doorway her way goes on by, and can be done', () => {
      const said: string[] = [];
      let places = 0;
      for (const beat of castle.plan.beats.filter(({ who, kind }) => who === 'dachshund' && kind !== 'out')) {
        const way = [...beat.route.through, beat.where.room];
        way.forEach((room, i) => {
          const search = topple.place(castle, { room, round: Math.min(3, beat.round ?? 1) as Round, seed: seed * 31 + i, beat });
          let [step, longest] = [search.next(), 0];
          for (let from = performance.now(); !step.done; from = performance.now()) { step = search.next(); longest = Math.max(longest, performance.now() - from); }
          if (!step.value) return;
          places++;
          expect(i, `${room} is not where the way ends`).toBeLessThan(way.length - 1);
          const { floor, laid, round } = step.value.laid as LaidOut;
          expect(floor.room).toBe(room);
          expect(solve(laid.hall, laid.pieces, laid.entry)!.run.length).toBeGreaterThanOrEqual(laid.hall.door.weight);
          said.push(`${room} ${floor.width}x${floor.height} round ${round} way ${floor.door.way} weight ${laid.hall.door.weight} turns ${laid.best.turns} longest step ${longest.toFixed(0)} ms`);
        });
      }
      if (process.env.STATS) console.log(said.join('\n'));
      expect(places).toBeGreaterThan(0);
    });
  });
}
