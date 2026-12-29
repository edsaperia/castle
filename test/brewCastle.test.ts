import { beforeAll, describe, expect, it } from 'vitest';
import { brew as inHeist } from '../src/heist/games/brew';
import type { Beat, Plan } from '../src/heist/plan';
import type { BenchPlace } from '../src/minigames/bench';
import { NOTHING_ASKED, type Round } from '../src/minigames/frame';
import { DONE, HIGH, MIDDLE, POT, POURS, BREW, TOP, UNIT } from '../src/minigames/brew/measures';
import { brewing } from '../src/minigames/brew/onPage';
import { inRow } from '../src/minigames/brew/brew';
import { fits } from '../src/play/body';
import { metres } from '../src/scale';
import { heistsWithInHooks, type HeistCastle } from './helpers/heistCastles';

// The pot is asked for by itself here, with no guards in the plan yet: that there is one to drink it is `draught.test.ts`'s.
const having = heistsWithInHooks(3, { ...inHeist, place: (castle, { beats: _, ...asked }) => inHeist.place(castle, asked) });

describe.each([0, 1, 2])('the recipe in a heist, the one %i after the first that has it', (nth) => {
  let castle: HeistCastle;
  let plan: Plan;
  let [beat, place, round, own] = [] as unknown as [Beat, BenchPlace, Round, number];
  beforeAll(() => {
    ({ castle, plan } = having()[nth]);
    beat = plan.beats.find(({ game }) => game?.name === 'brew')!;
    ({ place, round, seed: own } = beat.game!.laid as { place: BenchPlace; round: Round; seed: number });
  });

  it('is Mouse’s, on clear floor in the very room, with the plan’s time added to the beat', () => {
    expect([beat.who, beat.game!.isRough, place.room]).toEqual(['mouse', true, beat.game!.room]);
    expect(beat.target).toBe(castle.plan.beats[plan.beats.indexOf(beat)].target + BREW[round].par);
    const { at, right, stand } = place;
    // Under both ends of the bench as well.
    for (const k of [-1, 0, 1]) expect(castle.level.nearest(at.x + right.x * k * metres(0.38), at.z + right.z * k * metres(0.38), at.y + metres(0.1), at.y + HIGH, metres(0.15))).toBeUndefined();
    expect(fits(castle.level, stand)).toBe(true);
  });

  it('is brewed by a finger on the picture, all of which is in sight', () => {
    const playing = brewing(place, round, own);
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
    for (const [x, y] of [[0, 0], [TOP.wide, 0], [0, TOP.high], [TOP.wide, TOP.high]]) {
      const on = onPicture(x, y);
      expect(Math.abs(on.x)).toBeLessThan(844 / 390);
      expect(Math.abs(on.y)).toBeLessThan(1);
    }
    const { run } = playing;
    const tap = ({ x, y }: { x: number; y: number }, seconds: number) => {
      for (const kind of ['down', 'up'] as const) playing.tick(1 / 60, { ...NOTHING_ASKED, touches: [{ kind, id: 1, isFinger: true, ...onPicture(x, y) }] });
      for (let i = 0; i < seconds * 60; i++) playing.tick(1 / 60, NOTHING_ASKED);
    };
    for (const bottle of run.answer) tap(inRow(bottle), 0.3);
    expect(run.rack).toEqual(run.answer);
    expect(playing.isDone).toBe(false);
    tap(POT, POURS.over + 0.1);
    expect(run.since).toBeGreaterThanOrEqual(0);
    // It turns by itself from then on: nothing to press, and nothing to leave (#590).
    expect(playing.isDone).toBe(true);
    tap({ x: 0, y: 0 }, DONE.over + 0.1);
    expect(playing.result?.grade).toBe('well');
    expect(playing.leaves).toMatchObject({ room: place.room, fact: 'potion made' });
  });
});
