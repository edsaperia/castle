import { beforeAll, describe, expect, it } from 'vitest';
import { AFTER, BENCH, crossbowIn, LEAST_CLEAR, MOUSE, puttingTogether, TASK, TASK_WHOLE } from '../src/minigames/fit/crossbow/onPage';
import { metresPerHand } from '../src/minigames/fit/crossbow/view';
import { NOTHING_ASKED, type Asked } from '../src/minigames/frame';
import { fits } from '../src/play/body';
import { metres } from '../src/scale';
import type { Standing } from './helpers/grandChecks';
import { standInHooks } from './helpers/castleInHooks';
import { fingerFor, metalOf } from './helpers/fitters';

const TICK = 1 / 60;
type Together = NonNullable<ReturnType<typeof crossbowIn>>;

describe.each([1, 6])('the long shot put together in castle %i', (seed) => {
  let castle: Standing;
  let playing: Together;
  standInHooks({}, seed, (made) => { castle = made; });
  beforeAll(() => { playing = crossbowIn(castle, 3, 5)!; });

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
    expect(own.says.task).toBe(TASK);
    expect(own.meter).toBeUndefined();
    const eye = own.camera(0);
    // From over Mouse's shoulder, 2.6 m up and 1.9 + 0.15 = 2.05 m back across the roof from what it looks at, and 0.3 m
    // aside: tipped atan(2.6 / √(2.05² + 0.3²)) = 51.4° down. Mouse herself is drawn straight under it, so that only the
    // top of her hood is at the foot of the picture (#382).
    expect(eye.distance).toBeUndefined();
    expect(eye.pitch).toBeCloseTo(-Math.atan2(2.6, Math.hypot(2.05, 0.3)), 2);
    const mouse = own.body;
    const ahead = (one: { x: number; z: number }) => (one.x - place.at.x) * place.away.x + (one.z - place.at.z) * place.away.z;
    expect(ahead(mouse)).toBeCloseTo(-MOUSE.back, 6);
    expect(ahead(eye)).toBeCloseTo(ahead(mouse), 6);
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
    expect(run.homes).toBe(4);
    // Then one looks through the bottle for a second, along it and away from Fox, low over the roof.
    while (own.after !== 'glass') wait(TICK);
    wait(AFTER.toGlass + AFTER.looks / 2);
    expect(own.after).toBe('glass');
    const glass = own.camera(0);
    expect(glass.pitch).toBeCloseTo(0, 6);
    expect(Math.cos(glass.yaw - place.stand.yaw)).toBeCloseTo(1, 6);
    expect(glass.y - place.at.y).toBeCloseTo(metres(0.12 + 0.17), 6);
    wait(AFTER.looks / 2 + AFTER.fromGlass + 0.1);
    // Dog winds it only while it is held: nothing in a second let go, and all of it in 1 / 0.7 = 1.43 s held.
    expect(own.after).toBe('winds');
    expect(own.button).toBe('Wind');
    // Whole, the task is no longer the pieces, and the meter shows how far it is wound, as a thing done (#382).
    expect(own.says.task).toBe(TASK_WHOLE);
    expect(own.meterIs).toBe('done');
    expect(own.meterName).toBe('Wound');
    wait(1);
    expect(own.wound).toBe(0);
    expect(own.meter).toBe(0);
    for (let i = 0; i < Math.round(1.2 / TICK); i++) own.tick(TICK, { ...NOTHING_ASKED, wide: 2, isHeld: true });
    expect(own.wound).toBeCloseTo(0.84, 1);
    expect(own.meter).toBe(own.wound);
    expect(own.friends!.find(({ who }) => who === 'dachshund')!.doing.play).toBe('pull');
    for (let i = 0; i < Math.round(0.3 / TICK); i++) own.tick(TICK, { ...NOTHING_ASKED, wide: 2, isHeld: true });
    expect(own.wound).toBe(1);
    expect(own.meter).toBe(1);
    // Then Fox comes behind the neck and puts the umbrella in; and only when the eye has gone back is it over.
    wait(AFTER.bolt);
    expect(own.after).toBe('back');
    const fox = own.friends!.find(({ who }) => who === 'fox')!;
    expect(own.result).toBeUndefined();
    expect(own.meter).toBeUndefined();
    wait(AFTER.back + 0.1);
    expect(own.after).toBe('done');
    expect(own.result).toMatchObject({ grade: 'well', clean: 4, mistakes: 0 });
    expect(own.verdict).toBe('Together, and every piece right first time.');
    expect(own.ends).toEqual(place.stand);
    // Fox stood 1.05 m behind the belly, and the belly is in front of the picture's middle.
    expect(Math.hypot(fox.at.x - place.at.x, fox.at.z - place.at.z)).toBeGreaterThan(metres(0.5));
  });
});
