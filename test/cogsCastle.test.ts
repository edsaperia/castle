import { beforeAll, describe, expect, it } from 'vitest';
import { placeRough } from '../src/heist/games';
import { cogs as inHeist } from '../src/heist/games/cogs';
import type { Beat, Plan } from '../src/heist/plan';
import type { Gate } from '../src/minigames/gate';
import { withShutWays } from '../src/castle/shutWays';
import { fits as stands, moveBody } from '../src/play/body';
import type { BenchPlace } from '../src/minigames/bench';
import { COGS, FINGER, HIGH, LIFTS, MIDDLE, TRAY, BOARD, UNIT } from '../src/minigames/cogs/measures';
import { starting } from '../src/minigames/cogs/onPage';
import type { Works } from '../src/minigames/cogs/works';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { metres } from '../src/scale';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

describe.each([1, 2, 6])('the clockwork in the heist of castle %i', (seed) => {
  let castle: HeistCastle;
  let plan: Plan | undefined;
  let [beat, place, works, gate] = [] as unknown as [Beat, BenchPlace, Works, Gate];
  heistInHooks(seed, (own) => { castle = own; });
  beforeAll(() => {
    const search = placeRough(castle.plan, castle.plan, castle.dressed, castle.level, castle.names, { games: [inHeist] });
    while (!plan) {
      const { done, value } = search.next();
      if (done) plan = value;
    }
    beat = plan.beats.find(({ game }) => game?.name === 'cogs')!;
    ({ place, works, gate } = beat.game!.laid as { place: BenchPlace; works: Works; gate: Gate });
  });

  it('is Mouse’s, on clear floor in the very room, with the plan’s time added to the beat', () => {
    expect([beat.who, beat.game!.isRough, place.room]).toEqual(['mouse', true, beat.game!.room]);
    expect(beat.target).toBe(castle.plan.beats[plan!.beats.indexOf(beat)].target + COGS[works.round].par);
    const { at, right, stand } = place;
    // Under both ends of the bench as well.
    for (const k of [-1, 0, 1]) expect(castle.level.nearest(at.x + right.x * k * metres(0.38), at.z + right.z * k * metres(0.38), at.y + metres(0.1), at.y + HIGH, metres(0.15))).toBeUndefined();
    expect(stands(castle.level, stand)).toBe(true);
  });

  it('lifts a grille in the way into the very next room, which is seen from the room it is in', () => {
    const rooms = [...beat.route.through, beat.where.room];
    expect(gate.into).toBe(rooms[rooms.indexOf(place.room) + 1]);
    const { at, seen, yaw, shuts } = gate;
    const { storeys } = castle.dressed;
    const roomAt = (x: number, z: number) => { const filling = storeys.at(Math.round(at.y / 2) + 1, storeys.cellAt(x, -z)); return typeof filling === 'object' ? filling.id : undefined; };
    const [ox, oz] = [shuts.out[0], -shuts.out[1]];
    expect([roomAt(at.x + ox * 0.5, at.z + oz * 0.5), roomAt(at.x - ox * 0.5, at.z - oz * 0.5), roomAt(seen.x, seen.z)]).toEqual([place.room, gate.into, place.room]);
    // Straight before it and looking at it, with nothing between; and it stands across the way out of it.
    const far = Math.hypot(at.x - seen.x, at.z - seen.z);
    expect([(at.x - seen.x) / far, (at.z - seen.z) / far]).toEqual([expect.closeTo(-Math.sin(seen.yaw), 6), expect.closeTo(-Math.cos(seen.yaw), 6)]);
    expect(castle.level.cast!(seen.x, seen.y, seen.z, -Math.sin(seen.yaw), 0, -Math.cos(seen.yaw), far)).toBeUndefined();
    expect(Math.cos(yaw) * ox - Math.sin(yaw) * oz).toBeCloseTo(0, 6);
  });

  it('lets nobody through until it is up, and everybody after', () => {
    const { at, shuts } = gate;
    const [ox, oz] = [shuts.out[0], -shuts.out[1]];
    const shut = new Set([shuts]);
    const level = withShutWays(castle.level, shut);
    /** How far one gets who walks at it from 1.2 m before it, for 2 m. */
    const walked = () => {
      const from = { x: at.x + ox * metres(1.2), y: at.y, z: at.z + oz * metres(1.2) };
      let on = from;
      for (let i = 0; i < 50; i++) on = { ...on, ...moveBody(level, on, { x: -ox * metres(0.04), y: 0, z: -oz * metres(0.04) }).at };
      return -((on.x - from.x) * ox + (on.z - from.z) * oz);
    };
    expect(walked()).toBeLessThan(metres(1.2));
    shut.delete(shuts);
    expect(walked()).toBeGreaterThan(metres(1.6));
  });

  it('is mended by a finger on the picture, all of which is in sight', () => {
    const playing = starting(place, works, gate);
    expect(playing.shuts).toBe(gate.shuts);
    expect(playing.camera(0)).toMatchObject({ x: gate.seen.x, z: gate.seen.z });
    for (let i = 0; i < 140; i++) playing.tick(1 / 60, NOTHING_ASKED);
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
    for (let i = 0; i < 60 * (LIFTS.over + 0.2); i++) playing.tick(1 / 60, NOTHING_ASKED);
    expect(playing.result?.grade).toBe('well');
    expect(playing.leaves).toMatchObject({ room: place.room, fact: 'grille up' });
    // Mouse is left turned to it (#366: strangers were turned away from what they had just opened).
    const [dx, dz] = [gate.at.x - playing.ends.x, gate.at.z - playing.ends.z];
    expect((-Math.sin(playing.ends.yaw) * dx - Math.cos(playing.ends.yaw) * dz) / Math.hypot(dx, dz)).toBeCloseTo(1, 9);
    // The last that is seen of it is the way it has opened.
    expect(playing.camera(0)).toMatchObject({ x: gate.seen.x, z: gate.seen.z });
  });
});
