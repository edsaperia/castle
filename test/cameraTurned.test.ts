// Whoever stops and turns on the spot, as strangers do at every door: is the animal in the picture a second later?
import { beforeAll, describe, expect, it } from 'vitest';
import { TALL } from '../src/crew/tall';
import { createFollowCamera, type FollowView } from '../src/player/followCamera';
import { EYE_HEIGHT } from '../src/player/measures';
import { indoors } from './helpers/cameraIndoors';
import { pointsOf } from './helpers/cameraWalk';
import { doorwaysOf } from './helpers/doorwayWalks';
import { heistsInHooks, type HeistCastle } from './helpers/heistCastles';

const TICK = 1 / 60;

const castles = heistsInHooks(2);
/** How often the picture was turned aside, to be given back, in both. */
let given = 0;
describe.each([0, 1])('the camera behind one who stops along the ways of the heist of the page’s castle %i after the first, and turns', (nth) => {
  let castle: HeistCastle;
  beforeAll(() => { castle = castles()[nth]; });

  // Every fourth place of each way, turned each way by a quarter: each way in a hook of its own, for a slow machine.
  let [stopped, missed] = [0, 0];
  for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) beforeAll(() => {
    const { graph, level, plan } = castle;
    const stops = plan.beats.flatMap(({ route }) => pointsOf(graph, route.path, level).filter((_, i) => i % 4 === 1)).slice(0, 16);
    for (const [x, y, z] of stops) {
      const camera = createFollowCamera(level);
      let seen: FollowView | undefined;
      for (let k = 0; k < 75; k++) seen = camera.follow({ x, y: y + EYE_HEIGHT, z, yaw: turn * Math.min(1, k / 15), pitch: 0 }, TICK);
      stopped++;
      if (seen!.isFirstPerson || (seen!.body ?? 1) < 0.5) missed++;
    }
  });
  it('has the animal in the picture a second later, but in a tight corner', () => {
    // Before the camera looked aside, it was in a third of them that it was not.
    console.log(`camera turned, castle ${nth}: ${stopped} stops, the animal missing or faint in ${((missed / stopped) * 100).toFixed(1)}%`);
    expect(stopped).toBeGreaterThan(50);
    expect(missed / stopped).toBeLessThan(0.15);
  });

  it('has the animal in the picture of one who stands in a doorway and turns to its side, and not only a wall', () => {
    const { dressed, level } = castle;
    let [tried, gone] = [0, 0];
    for (const { at: [x, y], through: [tx, ty], base } of doorwaysOf(dressed, (_, length) => length).filter((_, i) => i % 6 === 0).slice(0, 7)) for (const turn of [Math.PI / 2, -Math.PI / 2]) {
      const floor = level.surfaceBelow(x, -y, base + 0.2, base - 0.2);
      const camera = createFollowCamera(level);
      const eye = { x, y: (floor ?? base) + EYE_HEIGHT, z: -y, yaw: 0, pitch: 0 };
      const facing = Math.atan2(-tx, ty);
      let seen: FollowView | undefined;
      for (let k = 0; k < 120; k++) seen = camera.follow({ ...eye, yaw: facing + turn * Math.min(1, k / 30) }, TICK);
      // An arch as wide as a room has no side to stand before.
      const side = facing + turn;
      if (floor === undefined || !level.cast!(x, eye.y, -y, -Math.sin(side), 0, -Math.cos(side), 0.75)) continue;
      tried++;
      if (indoors(level, { ...eye, yaw: side }, seen!).animal < 0.1) gone++;
    }
    console.log(`camera turned, castle ${nth}: ${tried} times in a doorway, nobody in the picture in ${gone}`);
    // Before it looked far round, there was nobody in the picture in half of them.
    expect(tried).toBeGreaterThan(7);
    expect(gone / tried).toBeLessThan(0.15);
  });

  it.each(['dachshund', 'mouse'] as const)('has the head of the %s in the picture too, who is so much shorter than the fox', (who) => {
    const { graph, level, plan } = castle;
    const stops = plan.beats.flatMap(({ route }) => pointsOf(graph, route.path, level).filter((_, i) => i % 5 === 2)).slice(0, 10);
    let [tried, missing] = [0, 0];
    for (const [x, y, z] of stops) for (const turn of [0, Math.PI / 2, -Math.PI / 2]) {
      const camera = createFollowCamera(level);
      camera.tall = TALL[who];
      const eye = { x, y: y + EYE_HEIGHT, z, yaw: turn, pitch: 0 };
      let seen: FollowView | undefined;
      for (let k = 0; k < 40; k++) seen = camera.follow({ ...eye, yaw: turn * Math.min(1, k / 10) }, 2 * TICK);
      tried++;
      if (!indoors(level, eye, seen!, TALL[who]).head) missing++;
    }
    console.log(`camera turned, castle ${nth}, the ${who}: her head out of the picture in ${missing} of ${tried}`);
    expect(tried).toBeGreaterThan(20);
    expect(missing / tried).toBeLessThan(0.15);
  });

  it('gives the way it looks to whoever pushes the stick, and the picture stays as it was', () => {
    const { graph, level, plan } = castle;
    const stops = plan.beats.flatMap(({ route }) => pointsOf(graph, route.path, level).filter((_, i) => i % 4 === 1)).slice(0, 16);
    for (const [x, y, z] of stops) for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const camera = createFollowCamera(level);
      const eye = { x, y: y + EYE_HEIGHT, z, yaw, pitch: 0 };
      let before = camera.follow(eye, TICK);
      for (let k = 0; k < 90; k++) before = camera.follow(eye, TICK);
      const by = camera.takeAside();
      if (by === 0) continue;
      given++;
      expect(camera.looksAside).toBe(0);
      let after = before;
      for (let k = 0; k < 60; k++) after = camera.follow({ ...eye, yaw: yaw + by }, TICK);
      expect(Math.abs(Math.atan2(Math.sin(after.yaw - before.yaw), Math.cos(after.yaw - before.yaw)))).toBeLessThan(0.02);
      expect(Math.hypot(after.x - before.x, after.y - before.y, after.z - before.z)).toBeLessThan(0.2);
    }
  });

  it('turns the picture as far as a swipe asks, and leans against it by 17° at the most, at nine stops of ten', () => {
    const { graph, level, plan } = castle;
    const stops = plan.beats.flatMap(({ route }) => pointsOf(graph, route.path, level).filter((_, i) => i % 4 === 1)).slice(0, 16);
    let tried = 0;
    const short: string[] = [];
    for (const [x, y, z] of stops) for (const turn of [1, -1]) {
      const camera = createFollowCamera(level);
      const at = (yaw: number) => camera.follow({ x, y: y + EYE_HEIGHT, z, yaw, pitch: 0 }, TICK);
      let before = at(0);
      for (let k = 0; k < 60; k++) before = at(0);
      const from = camera.takeAside();
      let after = before;
      for (let k = 1; k <= 75; k++) after = at(from + turn * Math.min(1, k / 15));
      // At the eye there is no picture of it, and across a spiral stair's well (its tenth place) the steps lead.
      if (after.isFirstPerson || after.place === 10) continue;
      tried++;
      const moved = Math.atan2(Math.sin(after.yaw - before.yaw), Math.cos(after.yaw - before.yaw)) * turn;
      if (moved <= 1 - 0.32) short.push(`${x}, ${z}, ${turn}: ${moved}`);
    }
    expect(tried).toBeGreaterThan(10);
    // In a corner here and there the stone leaves it no way to.
    expect(short.length, short.join('; ')).toBeLessThanOrEqual(tried * 0.1);
  });
});

it('it is turned aside at some of those stops', () => expect(given).toBeGreaterThan(2));
