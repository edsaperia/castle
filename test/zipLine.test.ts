// The long shot's rope as the way out (src/heist/zipLine.ts): after a hit, Fox, Mouse and Dog go down it one after another;
// after a miss, each the way there was before. At Bearbridge 3, whose heist has the long shot.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { createMeshLevel } from '../src/player/meshLevel';
import { castleNamed } from '../src/campaign/castles';
import { out } from '../src/heist/beats/out';
import { placeGames } from '../src/heist/games';
import type { Beat, Plan } from '../src/heist/plan';
import { leavingBeats } from '../src/heist/rounds';
import { isClear } from '../src/heist/scenes/escapes';
import { AWAY_BY_ROPE } from '../src/heist/scenes/words';
import { awayByRope, escapesNow, outByRope, OUT_BY_ROPE, ropeEscape, underTheTop, zipLineOf } from '../src/heist/zipLine';
import { beginLaid, RIDE_TASK, type LaidLongShot } from '../src/minigames/longshot/laid';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { createRopes } from '../src/ropes/ropes';
import { standsAside } from '../src/ropes/sliding';
import { metres } from '../src/scale';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const all = (placing: Generator<void, Plan>): Plan => { for (;;) { const next = placing.next(); if (next.done) return next.value; } };
const shotOf = (plan: Plan) => plan.beats.find(({ game }) => game?.name === 'longshot' && (game.laid as LaidLongShot).part === 'shot')!;

describe('the long shot’s rope as the way out, at Bearbridge 3', () => {
  let castle: HeistCastle;
  let plan: Plan;
  heistInHooks(3, (own) => { castle = own; }, castleNamed('bearbridge')!.recipe);
  beforeAll(() => { plan = all(placeGames(castle.plan, castle.dressed, castle.level, castle.names)); }, 60_000);
  const hit = () => { const ropes = createRopes(); ropes.leave((shotOf(plan).game!.laid as LaidLongShot).roof.rope); return ropes; };

  it('is there only after a hit: the rope the shot’s roof found, in the castle', () => {
    expect(zipLineOf(plan, createRopes())).toBeUndefined();
    expect(zipLineOf(castle.plan, hit())).toBeUndefined();
    const zip = zipLineOf(plan, hit())!;
    expect(zip.rope.ends.map(({ at }) => at)).toEqual((shotOf(plan).game!.laid as LaidLongShot).roof.rope.ends.map(({ at }) => at));
    // Those of Fox, Mouse and Dog who are in the crew, in that order: Bat has his own way.
    expect(zip.riders).toEqual(['fox', 'mouse', 'dachshund'].filter((who) => plan.crew.includes(who as never)));
  });

  it('has the riders leave by the room under its top, and down it, one after another; the rest as before', () => {
    const zip = zipLineOf(plan, hit())!;
    const guide = { graph: castle.graph, storeys: castle.dressed.storeys, names: castle.names };
    const last = Math.max(...plan.beats.map(({ round }) => round ?? 1));
    const ways = leavingBeats(plan, last, 'fox', guide, 23);
    const outs = outByRope(ways, zip, guide, new Map(), plan.seed);
    const under = underTheTop(castle.graph, zip)!;
    const riders = outs.filter(({ who }) => zip.riders.includes(who));
    expect(riders.length).toBeGreaterThan(0);
    riders.forEach((beat, k) => {
      expect(beat.where.room).toBe(castle.graph.room[under]);
      expect(beat.route.path.at(-1)).toBe(under);
      expect(beat.words).toBe(OUT_BY_ROPE);
      const laid = beat.game!.laid as LaidLongShot;
      expect([beat.game!.name, beat.game!.room, laid.part, laid.who]).toEqual(['longshot', beat.where.room, 'ride', beat.who]);
      // Those before it in the leaving go down before it.
      expect(laid.before).toEqual(riders.slice(0, k).map(({ who }) => who));
    });
    // Bat's way out is his own.
    for (const beat of outs.filter(({ who }) => !zip.riders.includes(who))) expect(beat).toBe(ways.find(({ who }) => who === beat.who));
    // Under its top: the roof is not walked to, and the nearest place of the graph is lower and close across.
    const top = zip.rope.stands!.top;
    expect(Math.hypot(castle.graph.x[under] - top.x, castle.graph.y[under] + top.z)).toBeLessThan(metres(4));
  });

  it('is out once the ride down is over, out on the far bank, and not by its room', () => {
    const beat = { where: { room: 'a', floor: 1 }, game: { name: 'longshot' } } as unknown as Beat;
    expect(out.isDone(beat, { room: 'a', hasItem: false })).toBe(false);
    expect(out.isDone(beat, { room: undefined, hasItem: false, isGameOver: true })).toBe(true);
    // Any other way out is by its room, as before.
    expect(out.isDone({ ...beat, game: undefined }, { room: 'a', hasItem: false })).toBe(true);
  });

  it('is ridden by each, cut up to its top and down, to their own place by those who went before', () => {
    const ropes = hit();
    const zip = zipLineOf(plan, ropes)!;
    const laid: LaidLongShot = { part: 'ride', roof: zip.roof, round: 1, seed: 1, who: 'mouse', before: ['fox'], riders: ['fox', 'mouse', 'dachshund'] };
    const ride = beginLaid({ ropes, level: castle.level } as never, laid)!;
    expect([ride.who, ride.isCutTo, ride.says.task, ride.button]).toEqual(['mouse', true, RIDE_TASK, '']);
    // Fox is down already, where the first stands aside.
    expect(ride.friends!.map(({ who, at: { x, z } }) => ({ who, x, z }))).toEqual([{ who: 'fox', x: standsAside(zip.rope, 0, 3, castle.level).x, z: standsAside(zip.rope, 0, 3, castle.level).z }]);
    for (let i = 0; i < 60 * 60 && !ride.result; i++) ride.tick(1 / 60, NOTHING_ASKED);
    expect(ride.result).toBeDefined();
    // Mouse, the second of three, stands to the other side.
    expect(ride.ends).toMatchObject({ x: standsAside(zip.rope, 1, 3, castle.level).x, z: standsAside(zip.rope, 1, 3, castle.level).z });
    // None where the rope is not in the castle.
    expect(beginLaid({ ropes: createRopes(), level: castle.level } as never, laid)).toBeUndefined();
  });

  it('is each rider’s escape at the end: the last 4.5 s of the slide, and the landing in their own place', () => {
    const ropes = hit();
    const zip = zipLineOf(plan, ropes)!;
    const shot = ropeEscape(zip, 'mouse', castle.level)!;
    expect(shot.seconds).toBeCloseTo(4.5, 1);
    // Hanging from the rope as it begins, and down and stood aside at the end: Mouse, the second of three, to the other side
    // of the foot from Fox.
    expect(shot.at(0).body.standing).toBe(false);
    expect(shot.at(0).doing.hold).toMatchObject({ on: 'rope' });
    expect(shot.at(shot.seconds).body).toMatchObject({ ...standsAside(zip.rope, 1, 3, castle.level), standing: true });
    // Seen from beside the foot, an eye's height over the ground there, with air about it, and looking up at it on the rope
    // with nothing between, from the start of the shot to its end.
    const eye = shot.camera(0);
    const ground = castle.level.surfaceBelow(eye.x, eye.z, eye.y, eye.y - metres(3))!;
    expect(eye.y - ground).toBeCloseTo(metres(1.6), 6);
    expect(castle.level.nearest(eye.x, eye.z, eye.y - metres(0.3), eye.y + metres(0.3), metres(0.3))).toBeFalsy();
    expect(eye.pitch).toBeGreaterThan(0);
    for (const time of [0, shot.seconds / 2, shot.seconds]) {
      const { body } = shot.at(time);
      expect(isClear(castle.level, eye, { x: body.x, y: body.y + metres(0.9), z: body.z })).toBe(true);
    }
    // The escapes with theirs, and the rest as they were; the same each time while the ropes are the same.
    const bat = { who: 'bat' as const, seconds: 1, at: () => shot.at(0), camera: () => eye };
    const escapes = { bat };
    const now = escapesNow(escapes, plan, { ropes, level: castle.level })!;
    expect(now.bat).toBe(bat);
    expect(zip.riders.every((who) => now[who] !== undefined)).toBe(true);
    expect(escapesNow(escapes, plan, { ropes, level: castle.level })).toBe(now);
    expect(escapesNow(escapes, plan, { ropes: createRopes(), level: castle.level })).toEqual(escapes);
    // And what is said of them.
    expect(awayByRope(zip, 'fox', 'else')).toBe(AWAY_BY_ROPE.fox);
    expect(awayByRope(zip, 'bat', 'else')).toBe('else');
    expect(awayByRope(undefined, 'fox', 'else')).toBe('else');
  });
});

describe('the escape down the rope, where something stands by its foot', () => {
  it('is seen from the first place by the foot with air about it and a clear sight of the rope, not from inside a wall', () => {
    const M = metres(1);
    // A rope from 20 m up down to the ground 60 m off along x, and a block 4 m on from its foot and 1 to 5 m to its left
    // (+z), 6 m high, just where the first place to watch from would be.
    const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const level = createMeshLevel([box(-200, -1, -200, 200, 0, 200), box(62 * M, 0, 1 * M, 66 * M, 6 * M, 5 * M)]);
    const rope = { id: 1, ends: [{ at: { x: 0, y: 20 * M, z: 0 }, by: 'hook' as const }, { at: { x: 60 * M, y: 1.9 * M, z: 0 }, by: 'hook' as const }] as const, stands: { top: { x: -0.5 * M, y: 19.7 * M, z: 0 }, foot: { x: 61 * M, y: 0, z: 0 } } };
    const shot = ropeEscape({ roof: undefined as never, rope, riders: ['fox', 'mouse', 'dachshund'] }, 'fox', level)!;
    const eye = shot.camera(0);
    const isInBlock = eye.x > 62 * M && eye.x < 66 * M && eye.z > 1 * M && eye.z < 5 * M;
    expect(isInBlock).toBe(false);
    expect(level.nearest(eye.x, eye.z, eye.y - 0.3 * M, eye.y + 0.3 * M, 0.3 * M)).toBeFalsy();
  });
});
