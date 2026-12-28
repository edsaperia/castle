// What a player sees who walks the ways of the campaign's heists and stops to look about: `npm run cameralooks` (docs/FOX.md).
// Some four minutes for the eight; `ONLY=houndsmoor:3` does one. It asserts nothing: its figures are for before and after.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../../src/campaign/castles';
import { createFollowCamera } from '../../src/player/followCamera';
import { isAlone, isGone, isLost, isWalled, walkAndLook, walkedOf, type Indoors } from '../../test/helpers/cameraIndoors';
import { heistInHooks, type HeistCastle } from '../../test/helpers/heistCastles';

const HEISTS = (process.env.ONLY ?? 'mousehold:1 belfry-crag:2 houndsmoor:3 goosemere:7 bearbridge:4 owlscar:6 owlscar:10 foxhall:2').split(' ').map((one) => one.split(':'));
const PLACES = ['doorway', 'narrow room', 'stair', 'spiral stair', 'corner', 'room'] as const;
const all: Indoors[] = [];

const share = (pictures: readonly Indoors[], is: (one: Indoors) => boolean) => `${((100 * pictures.filter(is).length) / Math.max(1, pictures.length)).toFixed(1)}%`.padStart(7);
const line = (name: string, pictures: readonly Indoors[]) => pictures.length
  ? [`  ${name.padEnd(14)}${(pictures.length / 10).toFixed(0).padStart(6)} s, less than a third of the animal${share(pictures, isLost)}, nobody${share(pictures, isGone)}, nobody and a wall ahead${share(pictures, isAlone)}, mostly close stone${share(pictures, isWalled)}`]
  : [];

describe.each(HEISTS)('the ways of the heist of %s %s', (id, seed) => {
  let castle: HeistCastle;
  const own: Indoors[] = [];
  heistInHooks(Number(seed), (made) => { castle = made; }, castleNamed(id)!.recipe);
  beforeAll(() => {
    for (const { route } of castle.plan.beats) for (const points of walkedOf(castle.graph, route, castle.level)) own.push(...walkAndLook(castle.level, points, createFollowCamera(castle.level)));
    all.push(...own);
  }, 600_000);
  it('has pictures to count', () => {
    console.log([`${id} ${seed}`, ...line('all', own)].join('\n'));
    expect(own.length).toBeGreaterThan(500);
  });
});

afterAll(() => {
  const kinds = [['walking', ({ since }: Indoors) => since === undefined], ['turning, and just after', ({ since = Infinity }: Indoors) => since < 1.5], ['settled, 1.5 s after a turn', ({ since = 0 }: Indoors) => since >= 1.5]] as const;
  for (const [name, is] of kinds) {
    const own = all.filter(is);
    console.log([name, ...line('all', own), ...PLACES.flatMap((place) => line(place, own.filter(({ where }) => where === place)))].join('\n'));
  }
});
