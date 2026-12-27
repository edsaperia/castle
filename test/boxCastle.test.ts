import { beforeAll, describe, expect, it } from 'vitest';
import { placeRough } from '../src/heist/games';
import { box as inHeist } from '../src/heist/games/box';
import type { Beat, Plan } from '../src/heist/plan';
import { wayOut, type Lid } from '../src/minigames/box/lid';
import { PAR, SQUARE, STANDS, TOP } from '../src/minigames/box/measures';
import { opening } from '../src/minigames/box/onPage';
import { boxPlaceIn, type BoxPlace } from '../src/minigames/box/place';
import { NOTHING_ASKED, type Round } from '../src/minigames/frame';
import { fits } from '../src/play/body';
import { metres } from '../src/scale';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

describe.each([1, 3, 8])('a puzzle box in the heist of castle %i', (seed) => {
  let castle: HeistCastle;
  let plan: Plan | undefined;
  let [beat, laid] = [] as unknown as [Beat, { place: BoxPlace; lid: Lid; round: Round; seed: number }];
  heistInHooks(seed, (own) => { castle = own; });
  beforeAll(() => {
    const search = placeRough(castle.plan, castle.plan, castle.dressed, castle.level, castle.names, { games: [inHeist] });
    while (!plan) {
      const { done, value } = search.next();
      if (done) plan = value;
    }
    beat = plan.beats.find(({ game }) => game?.name === 'box')!;
    laid = beat.game!.laid as typeof laid;
  });

  it('is Mouse’s, in the very room, with the plan’s time added to the beat', () => {
    expect([beat.who, beat.game!.isRough, laid.place.room]).toEqual(['mouse', true, beat.game!.room]);
    expect(beat.target).toBe(castle.plan.beats[plan!.beats.indexOf(beat)].target + PAR[laid.round]);
  });

  it('is in a proper room, unless its beat has none with a place for it', () => {
    const kindOf = (id: string) => castle.dressed.storeys.plan.rooms.find((room) => room.id === id)!.kind;
    const isProper = (id: string) => ['chamber', 'destinationRoom'].includes(kindOf(id));
    const proper = [...beat.route.through, beat.where.room].filter((id) => isProper(id) && boxPlaceIn(castle, laid.seed, id));
    expect(isProper(laid.place.room)).toBe(proper.length > 0);
  });

  it('stands on clear floor in its room, with Mouse on level floor before it, looking at it', () => {
    const { at, away, right, stand } = laid.place;
    const { storeys } = castle.dressed;
    const filling = storeys.at(Math.round(at.y / 2) + 1, storeys.cellAt(at.x, -at.z));
    expect(typeof filling === 'object' && filling.id).toBe(laid.place.room);
    expect(castle.level.nearest(at.x, at.z, at.y + metres(0.1), at.y + TOP, metres(0.35))).toBeUndefined();
    expect(fits(castle.level, stand)).toBe(true);
    expect([at.x - stand.x, at.z - stand.z]).toEqual([expect.closeTo(away.x * STANDS, 6), expect.closeTo(away.z * STANDS, 6)]);
    expect([-Math.sin(stand.yaw), -Math.cos(stand.yaw)]).toEqual([expect.closeTo(away.x, 6), expect.closeTo(away.z, 6)]);
    // To the right of whoever looks that way.
    expect([right.x, right.z]).toEqual([expect.closeTo(Math.cos(stand.yaw), 6), expect.closeTo(-Math.sin(stand.yaw), 6)]);
  });

  it('is seen first from well behind Mouse, in every room that has a place for it', () => {
    const places = castle.dressed.storeys.plan.rooms.flatMap(({ id }) => boxPlaceIn(castle, 5, id) ?? []);
    expect(places.length).toBeGreaterThan(5);
    for (const { at } of places) expect(castle.level.nearest(at.x, at.z, at.y + metres(0.1), at.y + TOP, metres(0.35))).toBeUndefined();
    for (const { stand, behind } of places) expect(Math.hypot(behind.x - stand.x, behind.z - stand.z)).toBeGreaterThan(metres(1.1));
  });

  it('is opened by a finger on the picture, and leaves Mouse where it stood', () => {
    const { place, lid, round, seed: own } = laid;
    const playing = opening(place, lid, round, own);
    expect(playing.camera(0).distance).toBeUndefined();
    for (let i = 0; i < 90; i++) playing.tick(1 / 60, NOTHING_ASKED);
    const eye = playing.camera(0);
    // Over the lid Mouse's own head is not drawn.
    expect(eye.distance).toBe(0);
    /** Where a place on the lid, in squares, is on the picture: found by the eye's own three ways. */
    const onPicture = (x: number, y: number) => {
      const [u, v] = [(x - 3) * SQUARE, (y - 3) * SQUARE];
      const [dx, dy, dz] = [place.at.x + place.right.x * u + place.away.x * v - eye.x, place.at.y + TOP - eye.y, place.at.z + place.right.z * u + place.away.z * v - eye.z];
      const ahead = (-Math.sin(eye.yaw) * dx - Math.cos(eye.yaw) * dz) * Math.cos(eye.pitch) + dy * Math.sin(eye.pitch);
      const up = (Math.sin(eye.yaw) * dx + Math.cos(eye.yaw) * dz) * Math.sin(eye.pitch) + dy * Math.cos(eye.pitch);
      const tan = Math.tan(Math.PI / 6);
      return { x: (Math.cos(eye.yaw) * dx - Math.sin(eye.yaw) * dz) / ahead / tan, y: up / ahead / tan };
    };
    // The whole lid is in the picture, under the words.
    for (const [x, y] of [[0, 0], [6, 0], [0, 6], [6, 6]]) expect(Math.abs(onPicture(x, y).y)).toBeLessThan(0.85);
    for (const { bolt, to } of wayOut(lid)!) {
      const { long, isAcross, row } = lid.bolts[bolt];
      const middle = (at: number) => (isAcross ? onPicture(at + long / 2, row + 0.5) : onPicture(row + 0.5, at + long / 2));
      for (const [kind, at] of [['down', playing.run.at[bolt]], ['move', to], ['up', to]] as const) playing.tick(1 / 60, { ...NOTHING_ASKED, touches: [{ kind, id: 1, isFinger: true, ...middle(at) }] });
      for (let i = 0; i < 12; i++) playing.tick(1 / 60, NOTHING_ASKED);
    }
    expect(playing.run.slides).toBe(lid.best);
    for (let i = 0; i < 300; i++) playing.tick(1 / 60, NOTHING_ASKED);
    expect(playing.result?.grade).toBe('well');
    expect(playing.ends).toEqual(place.stand);
    expect(playing.leaves).toMatchObject({ room: place.room, fact: 'box open' });
  });
});
