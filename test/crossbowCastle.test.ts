import { beforeAll, describe, expect, it } from 'vitest';
import { BENCH, crossbowIn, LEAST_CLEAR, puttingTogether } from '../src/minigames/fit/crossbow/onPage';
import { metresPerHand } from '../src/minigames/fit/crossbow/view';
import type { BenchPlace } from '../src/minigames/bench';
import { NOTHING_ASKED, type Asked } from '../src/minigames/frame';
import type { Playing } from '../src/minigames/minigame';
import type { FitRun } from '../src/minigames/fit/fit';
import { fits } from '../src/play/body';
import { metres } from '../src/scale';
import type { Standing } from './helpers/grandChecks';
import { standInHooks } from './helpers/castleInHooks';
import { fingerFor, metalOf } from './helpers/fitters';

const TICK = 1 / 60;
type Together = Playing & { run: FitRun; place: BenchPlace };

describe.each([1, 6])('the long shot put together in castle %i', (seed) => {
  let castle: Standing;
  let playing: Together;
  standInHooks({}, seed, (made) => { castle = made; });
  beforeAll(() => { playing = crossbowIn(castle, 3, 5) as Together; });

  it('finds clear floor, with Mouse on level floor back from it, looking at it', () => {
    expect(playing).toBeDefined();
    const { at, stand, away } = playing.place;
    expect(castle.level.nearest(at.x, at.z, at.y + metres(0.1), at.y + metres(1), LEAST_CLEAR)).toBeUndefined();
    expect(fits(castle.level, stand)).toBe(true);
    expect(Math.hypot(at.x - stand.x, at.z - stand.z)).toBeCloseTo(BENCH.stands, 6);
    expect([-Math.sin(stand.yaw), -Math.cos(stand.yaw)]).toEqual([expect.closeTo(away.x, 6), expect.closeTo(away.z, 6)]);
  });

  it('is put together by a finger on the picture as the eye sees it, and Fox puts the umbrella in', () => {
    const own = puttingTogether(playing.place, 3, 5);
    const { run, place } = own;
    for (let i = 0; i < 120; i++) own.tick(TICK, { ...NOTHING_ASKED, wide: 2 });
    const eye = own.camera(0);
    // Straight down over the lute, and Mouse's own head is not drawn.
    expect(eye.distance).toBe(0);
    expect(eye.pitch).toBeLessThan(-1.5);
    const perHand = metres(metresPerHand(run));
    /** Where a place in the run's hands is on the picture, found by the eye's own three ways, as the page would draw it. */
    const onPicture = ({ x, y }: { x: number; y: number }) => {
      const [dx, dy, dz] = [place.at.x + (place.right.x * x + place.away.x * y) * perHand - eye.x, place.at.y - eye.y, place.at.z + (place.right.z * x + place.away.z * y) * perHand - eye.z];
      const ahead = (-Math.sin(eye.yaw) * dx - Math.cos(eye.yaw) * dz) * Math.cos(eye.pitch) + dy * Math.sin(eye.pitch);
      const up = (Math.sin(eye.yaw) * dx + Math.cos(eye.yaw) * dz) * Math.sin(eye.pitch) + dy * Math.cos(eye.pitch);
      const tan = Math.tan(Math.PI / 6);
      return { x: (Math.cos(eye.yaw) * dx - Math.sin(eye.yaw) * dz) / ahead / tan, y: up / ahead / tan };
    };
    const finger = (kind: 'down' | 'move' | 'up', at: { x: number; y: number }): Asked => ({ ...NOTHING_ASKED, wide: 2, touches: [{ kind, id: 1, isFinger: true, ...onPicture(at) }] });
    const wait = (seconds: number) => { for (let i = 0; i < Math.round(seconds / TICK); i++) own.tick(TICK, { ...NOTHING_ASKED, wide: 2 }); };
    run.puzzle.pieces.forEach(({ home }, piece) => {
      for (let taps = (4 - run.pieces[piece].turn) % 4; taps > 0; taps--) {
        own.tick(TICK, finger('down', metalOf(run, piece)));
        own.tick(TICK, finger('up', metalOf(run, piece)));
        wait(0.5);
      }
      const to = fingerFor(run, { piece, at: home });
      for (const [kind, at] of [['down', metalOf(run, piece)], ['move', to], ['up', to]] as const) own.tick(TICK, finger(kind, at));
      wait(0.6);
      expect(run.pieces[piece].slot, `piece ${piece}`).toEqual({ x: home.x, y: home.y });
    });
    expect(run.homes).toBe(3);
    // Fox comes behind the neck, and the umbrella goes in as the bolt goes back.
    wait(3);
    expect(run.bolt).toBe(1);
    const fox = own.friends![0];
    expect(fox.who).toBe('fox');
    expect(Math.hypot(fox.at.x - place.at.x, fox.at.z - place.at.z)).toBeCloseTo(metres(1.05), 2);
    wait(6);
    expect(own.result).toMatchObject({ grade: 'well', clean: 3, mistakes: 0 });
    expect(own.verdict).toBe('Together, and every piece right first time.');
    expect(own.ends).toEqual(place.stand);
  });
});
