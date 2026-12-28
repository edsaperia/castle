import { beforeAll, describe, expect, it } from 'vitest';
import { topple } from '../src/heist/games/topple';
import type { Round } from '../src/minigames/frame';
import type { LaidOut } from '../src/minigames/topple/onPage';
import { solve } from '../src/minigames/topple/rules';
import { heistsInHooks, type HeistCastle } from './helpers/heistCastles';

const castles = heistsInHooks(5);
/** In how many of them there is one. */
let having = 0;
for (const nth of [0, 1, 2, 3, 4]) {
  describe(`a topple on Dog’s way, in the page’s castle ${nth} after the first`, () => {
    let castle: HeistCastle;
    beforeAll(() => { castle = castles()[nth]; });
    it('has a place in one of the rooms she goes through, by the doorway her way goes on by, and can be done', () => {
      const said: string[] = [];
      let places = 0;
      for (const beat of castle.plan.beats.filter(({ who, kind }) => who === 'dachshund' && kind !== 'out')) {
        const way = [...beat.route.through, beat.where.room];
        way.forEach((room, i) => {
          const search = topple.place(castle, { room, round: Math.min(3, beat.round ?? 1) as Round, seed: nth * 31 + i, beat });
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
      if (places) having++;
    });
  });
}

it('is there in most of them', () => expect(having).toBeGreaterThanOrEqual(3));
