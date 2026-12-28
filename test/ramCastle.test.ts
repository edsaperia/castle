import { beforeAll, describe, expect, it } from 'vitest';
import { ram } from '../src/heist/games/ram';
import { inFrom } from '../src/minigames/doorway';
import type { Round } from '../src/minigames/frame';
import { LANE, STANDS } from '../src/minigames/ram/measures';
import type { LaidRam } from '../src/minigames/ram/onPage';
import { sightFrom } from '../src/minigames/tug/place';
import { metres } from '../src/scale';
import { heistsInHooks, type HeistCastle } from './helpers/heistCastles';

const castles = heistsInHooks(5);
/** In how many of them there is one. */
let having = 0;
for (const nth of [0, 1, 2, 3, 4]) {
  describe(`a ram on Dog’s way, in the page’s castle ${nth} after the first`, () => {
    let castle: HeistCastle;
    beforeAll(() => { castle = castles()[nth]; });
    it('has a place on her way, with floor to run at it and all of it in sight', () => {
      const said: string[] = [];
      for (const beat of castle.plan.beats.filter(({ who, kind }) => who === 'dachshund' && kind !== 'out')) {
        [...beat.route.through, beat.where.room].forEach((room, i) => {
          const search = ram.place(castle, { room, round: Math.min(3, beat.round ?? 1) as Round, seed: nth * 31 + i, beat });
          let step = search.next();
          while (!step.done) step = search.next();
          if (!step.value) return;
          const { place, shut } = step.value.laid as LaidRam;
          const { level } = castle;
          for (let far = 0; far <= LANE; far += metres(0.5)) { const { x, y, z } = inFrom(place, far); expect(level.nearest(x, z, y + 0.06, y + 0.55, 0.15), `${room} at ${far}`).toBeUndefined(); }
          const { x, y, z } = inFrom(place, STANDS);
          expect(sightFrom(level, place.camera)({ x, y: y + metres(0.6), z }), `${room}: in sight`).toBe(true);
          said.push(`${room} ${shut} ${place.door ? place.door.leaves ? 'has a door' : 'could have one' : ''} ${(place.wide * 2).toFixed(1)} m wide, ${(place.arch.top * 2).toFixed(1)} high`);
        });
      }
      if (process.env.STATS) console.log(nth, said.join('; '));
      if (said.length) having++;
    });
  });
}

it('is there in most of them', () => expect(having).toBeGreaterThanOrEqual(3));
