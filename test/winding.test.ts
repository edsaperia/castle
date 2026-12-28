// Round a spiral stair by pushing forward and nothing else, in a real castle.
import { describe, expect, it } from 'vitest';
import { spiralsOf } from '../src/castle/pieceLevel';
import type { Spiral } from '../src/player/level';
import { createFollowCamera, type FollowView } from '../src/player/followCamera';
import { placePlayer, STAND_STILL } from '../src/player/movement';
import { createWalk } from '../src/player/walk';
import { exitsOf } from '../src/heist/guide';
import { steerRound, windingOf, type Going } from '../src/player/winding';
import { EYE_HEIGHT } from '../src/player/measures';
import { indoors } from './helpers/cameraIndoors';
import { bodyHides, isSeenPast } from './helpers/cameraWalk';
import { isInPicture } from './helpers/spiralWalk';
import { firstHeistInHooks, type HeistCastle } from './helpers/heistCastles';

const TICK = 1 / 60;
const FORWARD = { ...STAND_STILL, forward: 1 };

describe('a spiral stair', () => {
  let castle!: HeistCastle;
  firstHeistInHooks({ what: 'three spiral stairs or more', mayHave: ({ stairs }) => stairs.filter(({ kind }) => kind === 'spiral').length > 2, has: (made) => made }, (made) => { castle = made; });

  /** On its steps, half way between two floors, facing along them, up or down, and so far off that. */
  function startOn({ at: [cx, cz], foot }: Spiral, way: 1 | -1, off = 0) {
    for (let k = 0; k < 48; k++) {
      const angle = (k * Math.PI) / 24;
      const [x, z] = [cx + 0.62 * Math.cos(angle), cz - 0.62 * Math.sin(angle)];
      const y = castle.level.surfaceBelow(x, z, foot + 1.2, foot + 0.8);
      if (y !== undefined) return placePlayer(x, y + 0.01, z, Math.atan2(Math.sin(angle) * way, Math.cos(angle) * way) + off);
    }
    return undefined;
  }
  function pushOn(start: ReturnType<typeof placePlayer>, seconds: number, winds = true) {
    const walk = createWalk(castle.level, start);
    for (let k = 0; k < 10; k++) walk.advance(TICK, STAND_STILL);
    for (let k = 0; k < seconds / TICK; k++) {
      if (winds) walk.look(windingOf(castle.level, walk.player, FORWARD, TICK), 0);
      walk.advance(TICK, FORWARD);
    }
    return walk.player;
  }

  it('is gone up or down to the next landing by pushing forward, whichever way one leans at first, and not without', () => {
    const stairs = spiralsOf(castle.dressed);
    expect(stairs.length).toBeGreaterThan(2);
    let tried = 0;
    for (const stair of stairs) for (const way of [1, -1] as const) for (const off of [-0.9, 0, 0.9]) {
      const start = startOn(stair, way, off);
      if (!start) continue;
      tried++;
      // Half a turn is 1.95 grid units of walking at 0.7 a second: 2.8 s, and a little for the turn at first.
      const { y } = pushOn(start, 3.6);
      expect((y - start.y) * way, `${stair.at} ${way} ${off}`).toBeGreaterThan(0.8);
    }
    expect(tried).toBeGreaterThan(12);
    const start = startOn(stairs[0], -1)!;
    expect(start.y - pushOn(start, 3.6, false).y).toBeLessThan(0.7);
  });

  // Up and down apart, for each has every stair of the castle walked.
  it.each((['up', 'down'] as const).flatMap((way) => [0, 0.8, -0.8].map((askew) => [way, askew] as const)))('leads whoever knows their way %s from one door to the next, by nothing but pushing forward: in at a landing %d aslant, round, and out at the other', (way, askew) => {
    const [from, to] = way === 'up' ? [0, 1] : [1, 0];
    const { storeys } = castle.dressed;
    let tried = 0;
    for (const room of storeys.plan.rooms.filter(({ kind }) => kind === 'stairTower')) for (const { bottom, top } of storeys.plan.stairs.filter((one) => one.kind === 'spiral' && one.room === room.id)) {
      const doors = [bottom.floor, top.floor].map((floor) => ({ y: (floor - 1) * 2, door: exitsOf(storeys, room.id, floor)[0] }));
      if (doors.some(({ door }) => !door)) continue;
      const [cx, cy] = storeys.cells.get(bottom.cell)!.centre;
      const [a, b] = [doors[from], doors[to]];
      // Just inside the door, facing the middle, or as far to a side of it as a stranger did.
      const far = Math.hypot(a.door.x - cx, a.door.y - cy);
      const [x, z] = [cx + ((a.door.x - cx) * 0.9) / far, -(cy + ((a.door.y - cy) * 0.9) / far)];
      const start = placePlayer(x, a.y + 0.02, z, Math.atan2(x - cx, z + cy) + askew);
      const walk = createWalk(castle.level, start);
      let nearest = Infinity;
      const offAt = { y: b.y, door: [b.door.x, -b.door.y] as const };
      for (let k = 0; k < 12 / TICK; k++) {
        walk.look(windingOf(castle.level, walk.player, FORWARD, TICK, offAt), 0);
        walk.advance(TICK, FORWARD);
        if (Math.abs(walk.player.y - b.y) < 0.1) nearest = Math.min(nearest, Math.hypot(walk.player.x - b.door.x, walk.player.z + b.door.y));
      }
      tried++;
      expect(nearest, `${room.id} from ${a.y} to ${b.y}`).toBeLessThan(0.35);
    }
    expect(tried).toBeGreaterThan(2);
  });

  it('turns nobody who stands, steps back, goes sideways, faces the wall or is anywhere else', () => {
    const [stair] = spiralsOf(castle.dressed);
    const start = { ...startOn(stair, -1, 0.3)!, standing: true };
    expect(windingOf(castle.level, start, FORWARD, TICK)).not.toBe(0);
    for (const wish of [STAND_STILL, { ...FORWARD, forward: -1 }, { ...FORWARD, forward: 0.4, right: 1 }]) expect(windingOf(castle.level, start, wish, TICK)).toBe(0);
    expect(windingOf(castle.level, { ...start, yaw: start.yaw + 1.2 }, FORWARD, TICK)).toBe(0);
    expect(windingOf(castle.level, { ...start, x: start.x + 4 }, FORWARD, TICK)).toBe(0);
    expect(windingOf(castle.level, { ...start, standing: false }, FORWARD, TICK)).toBe(0);
  });

  // Every stair of the castle, a third of them at a time.
  it.each([0, 1, 2, 3, 4, 5])('has the camera look down the steps still, once one stands there and turns to the wall: stairs %i of 6', (sixth) => {
    let tried = 0;
    for (const stair of spiralsOf(castle.dressed).filter((_, i) => i % 6 === sixth)) {
      const start = startOn(stair, -1);
      if (!start) continue;
      tried++;
      const camera = createFollowCamera(castle.level);
      const walk = createWalk(castle.level, start);
      let pitch = 0;
      const follow = (wish: typeof FORWARD) => { walk.look(windingOf(castle.level, walk.player, wish, TICK), 0); walk.advance(TICK, wish); ({ pitch } = camera.follow(walk.view(), TICK)); };
      for (let k = 0; k < 80; k++) follow(FORWARD);
      expect(pitch, `${stair.at}`).toBeLessThan(-0.35);
      // Turned right round, up the steps, it looks nearly level again: from across the well some 15 degrees down on the animal, of the 32 down them.
      for (const [turn, least] of [[0.8, -0.35], [-1.6, -0.35], [0.8 + Math.PI, -0.29]] as const) {
        walk.look(turn, 0);
        for (let k = 0; k < 90; k++) follow(STAND_STILL);
        if (Math.abs(turn) < 2) expect(pitch, `${stair.at} turned ${turn}`).toBeLessThan(least);
        else expect(pitch, `${stair.at} turned round`).toBeGreaterThan(least);
      }
    }
    expect(tried).toBeGreaterThan(1);
  });

  // Two strangers in Goosemere went back up, or under the steps, twice each: the picture faced the wall.
  it.each([0, 1, 2])('shows the steps down to whoever stands at the head of one and is to go down, whichever way they came to face: stairs %i of 3', (third) => {
    let [looks, shown] = [0, 0];
    for (const { at: [cx, cz], head } of spiralsOf(castle.dressed).filter((_, i) => i % 3 === third).slice(0, 2)) {
      const tread = (angle: number, near: number) => castle.level.surfaceBelow(cx + 0.62 * Math.cos(angle), cz - 0.62 * Math.sin(angle), near + 0.1, near - 0.9);
      const isLevel = (angle: number) => Math.abs((tread(angle, head) ?? 0) - head) < 0.03;
      // The edge of the landing, from which they go down clockwise.
      const edge = Array.from({ length: 48 }, (_, k) => (k * Math.PI) / 24).find((angle) => isLevel(angle) && !isLevel(angle - Math.PI / 24))!;
      const stands = edge + 0.35;
      const [x, z] = [cx + 0.62 * Math.cos(stands), cz - 0.62 * Math.sin(stands)];
      const eye = { x, y: head + EYE_HEIGHT, z, yaw: 0, pitch: 0 };
      for (const faces of [-0.8, 0, 0.8, 1.6, 2.4, Math.PI]) {
        const camera = createFollowCamera(castle.level);
        camera.on = -1;
        let seen: FollowView | undefined;
        // In from the door as well as from a stand, for a stranger who had walked in saw a wall and nobody.
        const yaw = Math.atan2(cx - x, cz - z) - faces;
        for (let k = 0; k < 60; k++) seen = camera.follow({ ...eye, x: x + ((x - cx) / 0.62) * (1 - k / 60) * 0.8, z: z + ((z - cz) / 0.62) * (1 - k / 60) * 0.8, yaw }, TICK);
        for (let k = 0; k < 60; k++) seen = camera.follow({ ...eye, yaw }, TICK);
        expect(indoors(castle.level, { ...eye, yaw }, seen!).animal, `faces ${faces}`).toBeGreaterThan(0.3);
        const from = [seen!.x, seen!.y, seen!.z];
        let near = head;
        const steps = [0.3, 0.6, 0.9, 1.2, 1.5, 1.8].filter((on) => {
          near = tread(edge - on, near) ?? near;
          const step = [cx + 0.62 * Math.cos(edge - on), near + 0.03, cz - 0.62 * Math.sin(edge - on)];
          return isInPicture(seen!, step) && isSeenPast(castle.level, from, step, [x, eye.y, z]) && !bodyHides(from, step, [x, head, z]);
        });
        looks++;
        if (steps.length >= 3) shown++;
      }
    }
    expect(looks).toBeGreaterThan(3);
    expect(shown / looks).toBeGreaterThan(0.7);
  });

  it.each([['up', 1], ['down', -1]] as const)('takes whoever stands on the steps and pushes forward the way they are to go, %s, unless they face right back', (_, way) => {
    let [tried, right] = [0, 0];
    for (const stair of spiralsOf(castle.dressed).slice(0, 2)) for (const faces of [-1.1, -0.4, 0, 0.8]) {
      const start = startOn(stair, way, 0);
      if (!start) continue;
      tried++;
      // Straight out to the wall, or so far to the side of the way on.
      const walk = createWalk(castle.level, { ...start, yaw: Math.atan2(stair.at[0] - start.x, stair.at[1] - start.z) + faces * way });
      const camera = createFollowCamera(castle.level);
      camera.on = way;
      const offAt = { y: way > 0 ? stair.head : stair.foot, door: [stair.at[0] + 40, stair.at[1]] as const };
      let going: Going | undefined;
      for (let k = 0; k < 30; k++) camera.follow(walk.view(), 2 * TICK);
      for (let k = 0; k < 90; k++) {
        const round = steerRound(castle.level, walk.player, FORWARD, TICK, camera.turned, offAt, going);
        going = round.going;
        walk.look(round.turn, 0);
        walk.advance(TICK, round.wish);
        camera.follow(walk.view(), TICK);
      }
      if ((walk.player.y - start.y) * way > 0.12) right++;
    }
    expect(tried).toBeGreaterThan(5);
    expect(right / tried).toBeGreaterThan(0.8);
  });
});
