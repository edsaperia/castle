import { beforeAll, describe, expect, it } from 'vitest';
import { placeRough } from '../src/heist/games';
import { cogs as inHeist } from '../src/heist/games/cogs';
import type { Beat, Plan } from '../src/heist/plan';
import type { BenchPlace } from '../src/minigames/bench';
import { COGS, FINGER, HIGH, MIDDLE, RUNS, TRAY, BOARD, UNIT } from '../src/minigames/cogs/measures';
import { starting } from '../src/minigames/cogs/onPage';
import type { Works } from '../src/minigames/cogs/works';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { fits } from '../src/play/body';
import { metres } from '../src/scale';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

describe.each([1, 3, 12])('the clockwork in the heist of castle %i', (seed) => {
  let castle: HeistCastle;
  let plan: Plan | undefined;
  let [beat, place, works] = [] as unknown as [Beat, BenchPlace, Works];
  heistInHooks(seed, (own) => { castle = own; });
  beforeAll(() => {
    const search = placeRough(castle.plan, castle.plan, castle.dressed, castle.level, castle.names, { games: [inHeist] });
    while (!plan) {
      const { done, value } = search.next();
      if (done) plan = value;
    }
    beat = plan.beats.find(({ game }) => game?.name === 'cogs')!;
    ({ place, works } = beat.game!.laid as { place: BenchPlace; works: Works });
  });

  it('is Mouse’s, on clear floor in the very room, with the plan’s time added to the beat', () => {
    expect([beat.who, beat.game!.isRough, place.room]).toEqual(['mouse', true, beat.game!.room]);
    expect(beat.target).toBe(castle.plan.beats[plan!.beats.indexOf(beat)].target + COGS[works.round].par);
    const { at, right, stand } = place;
    // Under both ends of the bench as well.
    for (const k of [-1, 0, 1]) expect(castle.level.nearest(at.x + right.x * k * metres(0.38), at.z + right.z * k * metres(0.38), at.y + metres(0.1), at.y + HIGH, metres(0.15))).toBeUndefined();
    expect(fits(castle.level, stand)).toBe(true);
  });

  it('is mended by a finger on the picture, all of which is in sight', () => {
    const playing = starting(place, works);
    for (let i = 0; i < 90; i++) playing.tick(1 / 60, NOTHING_ASKED);
    const eye = playing.camera(0);
    expect(eye.distance).toBe(0);
    /** Where a place on the works is on the picture: found by the eye's own three ways. */
    const onPicture = (x: number, y: number) => {
      const [u, v] = [(x - MIDDLE.x) * UNIT, (y - MIDDLE.y) * UNIT];
      const [dx, dy, dz] = [place.at.x + place.right.x * u + place.away.x * v - eye.x, place.at.y + HIGH - eye.y, place.at.z + place.right.z * u + place.away.z * v - eye.z];
      const ahead = (-Math.sin(eye.yaw) * dx - Math.cos(eye.yaw) * dz) * Math.cos(eye.pitch) + dy * Math.sin(eye.pitch);
      const up = (Math.sin(eye.yaw) * dx + Math.cos(eye.yaw) * dz) * Math.sin(eye.pitch) + dy * Math.cos(eye.pitch);
      const tan = Math.tan(Math.PI / 6);
      return { x: (Math.cos(eye.yaw) * dx - Math.sin(eye.yaw) * dz) / ahead / tan, y: up / ahead / tan };
    };
    for (const [x, y] of [[0, 0], [TRAY.to, 0], [0, BOARD.high], [TRAY.to, BOARD.high]]) {
      const on = onPicture(x, y);
      expect(Math.abs(on.x)).toBeLessThan(844 / 390);
      expect(Math.abs(on.y)).toBeLessThan(1);
    }
    const { run } = playing;
    const touch = (kind: 'down' | 'move' | 'up', x: number, y: number) => playing.tick(1 / 60, { ...NOTHING_ASKED, touches: [{ kind, id: 1, isFinger: true, ...onPicture(x, y) }] });
    works.answer.forEach((peg, cog) => {
      // A spare one stays where it is.
      if (peg === undefined) return;
      touch('down', run.at[cog].x, run.at[cog].y);
      for (let i = 0; i < 12; i++) playing.tick(1 / 60, NOTHING_ASKED);
      touch('move', works.pegs[peg].x, works.pegs[peg].y - FINGER.over);
      touch('up', works.pegs[peg].x, works.pegs[peg].y - FINGER.over);
      expect(run.placed[cog]).toBe(peg);
    });
    for (let i = 0; i < 60 * (RUNS.over + 0.2); i++) playing.tick(1 / 60, NOTHING_ASKED);
    expect(playing.result?.grade).toBe('well');
    expect(playing.leaves).toMatchObject({ room: place.room, fact: 'clock runs' });
  });
});
