import { beforeAll, describe, expect, it } from 'vitest';
import { tug } from '../src/heist/games/tug';
import type { Round } from '../src/minigames/frame';
import { LANE, STANDS } from '../src/minigames/tug/measures';
import type { LaidTug } from '../src/minigames/tug/onPage';
import { inFrom } from '../src/minigames/doorway';
import { metres } from '../src/scale';
import { heistsInHooks, type HeistCastle } from './helpers/heistCastles';

const castles = heistsInHooks(5);
/** In how many of them there is one. */
let having = 0;
for (const nth of [0, 1, 2, 3, 4]) {
  describe(`a tug on Dog’s way, in the page’s castle ${nth} after the first`, () => {
    let castle: HeistCastle;
    beforeAll(() => { castle = castles()[nth]; });
    it('has a place on her way, with floor for them both and all of it in sight', () => {
      const said: string[] = [];
      let places = 0;
      for (const beat of castle.plan.beats.filter(({ who, kind }) => who === 'dachshund' && kind !== 'out')) {
        const way = [...beat.route.through, beat.where.room];
        way.forEach((room, i) => {
          const search = tug.place(castle, { room, round: Math.min(3, beat.round ?? 1) as Round, seed: nth * 31 + i, beat });
          let longest = 0;
          let step = search.next();
          for (let from = performance.now(); !step.done; from = performance.now()) { step = search.next(); longest = Math.max(longest, performance.now() - from); }
          if (!step.value) return;
          places++;
          const { place } = step.value.laid as LaidTug;
          const { level } = castle;
          for (let far = 0; far <= LANE; far += metres(0.5)) { const { x, y, z } = inFrom(place, far); expect(level.nearest(x, z, y + 0.06, y + 0.55, 0.15), `${room} at ${far}`).toBeUndefined(); }
          const { camera } = place;
          for (const [far, up] of [[STANDS.him, 1.2], [STANDS.him + STANDS.apart, 0.8]]) {
            const to = inFrom(place, far);
            const [dx, dy, dz] = [to.x - camera.x, to.y + metres(up) - camera.y, to.z - camera.z];
            const long = Math.hypot(dx, dy, dz);
            expect(level.cast!(camera.x, camera.y, camera.z, dx / long, dy / long, dz / long, long - 0.15), `${room}: in sight`).toBeUndefined();
          }
          said.push(`${room} ${longest.toFixed(0)} ms, eye ${(Math.hypot(camera.x - inFrom(place, metres(2.9)).x, camera.z - inFrom(place, metres(2.9)).z) * 2).toFixed(1)} m off`);
        });
      }
      if (process.env.STATS) console.log(said.join('; '));
      if (places) having++;
    });
  });
}

it('is there in most of them', () => expect(having).toBeGreaterThanOrEqual(3));
