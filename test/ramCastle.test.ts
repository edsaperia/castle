import { describe, expect, it } from 'vitest';
import { ram } from '../src/heist/games/ram';
import { inFrom } from '../src/minigames/doorway';
import type { Round } from '../src/minigames/frame';
import { LANE, STANDS } from '../src/minigames/ram/measures';
import type { LaidRam } from '../src/minigames/ram/onPage';
import { sightFrom } from '../src/minigames/tug/place';
import { metres } from '../src/scale';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

// Castle 1 has none: her way there is stairs, a court, and a gate hall whose doors stand open.
for (const seed of [2, 3, 5, 7, 9]) {
  describe(`a ram on Dog’s way through the heist’s castle ${seed}`, () => {
    let castle: HeistCastle;
    heistInHooks(seed, (own) => { castle = own; });
    it('has a place on her way, with floor to run at it and all of it in sight', () => {
      const said: string[] = [];
      for (const beat of castle.plan.beats.filter(({ who, kind }) => who === 'dachshund' && kind !== 'out')) {
        [...beat.route.through, beat.where.room].forEach((room, i) => {
          const search = ram.place(castle, { room, round: Math.min(3, beat.round ?? 1) as Round, seed: seed * 31 + i, beat });
          let step = search.next();
          while (!step.done) step = search.next();
          if (!step.value) return;
          const { place, shut } = step.value.laid as LaidRam;
          const { level } = castle;
          for (let far = 0; far <= LANE; far += metres(0.5)) { const { x, y, z } = inFrom(place, far); expect(level.nearest(x, z, y + 0.06, y + 0.55, 0.15), `${room} at ${far}`).toBeUndefined(); }
          const { x, y, z } = inFrom(place, STANDS);
          expect(sightFrom(level, place.camera)({ x, y: y + metres(0.6), z }), `${room}: in sight`).toBe(true);
          said.push(`${room} ${shut} ${place.hinge ? 'could be a door' : ''} ${(place.wide * 2).toFixed(1)} m wide, ${(place.arch.top * 2).toFixed(1)} high`);
        });
      }
      if (process.env.STATS) console.log(seed, said.join('; '));
      expect(said.length).toBeGreaterThan(0);
    });
  });
}
