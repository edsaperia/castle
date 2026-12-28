// From the tavern's table to the castle's wall (docs/TAVERN.md): the plan's lines over the real castle, the flight, the wall
// and the climb, how hard a heist is, and the castle in the window.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { MOUSEHOLD_BEFORE } from './helpers/mouseholdBefore';
import { blueprintOf } from '../src/castle/blueprint';
import { castleSolids, firstPlan, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { createHardness, HARDNESS, paced } from '../src/heist/hardness';
import type { Beat, Plan } from '../src/heist/plan';
import { createFollowCamera } from '../src/player/followCamera';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Player, Wish } from '../src/player/movement';
import { createWalk } from '../src/player/walk';
import { createRng } from '../src/rng';
import type { Grip } from '../src/play/climb';
import { climbStart, climbToWindow } from '../src/minigames/climb/onPage';
import { settle } from '../src/castle/wish';
import { flightTo, isClear, onPicture, overhead, thenLookDown, type Flight } from '../src/tavern/flight';
import { atOnce, climbOn, climbUp, findFoothold, type Foothold } from '../src/tavern/foothold';
import { onSheet, sheetScale } from '../src/tavern/planSheet';
import { castleNamed } from '../src/campaign/castles';
import { skylineOf } from '../src/tavern/skyline';
import { DIVE } from '../src/tavern/tavern';
import { USUAL_RECIPE } from './helpers/usualRecipe';

const EXTENT = { extent: { left: -20, right: 20, low: -20, top: 20 } };

describe('the plan’s lines and the real castle', () => {
  it('are of a size, so that one turns into the other: a wall is as long on the table’s picture as on the castle’s', () => {
    // By hand: the sheet's picture is 1024 by 719 pixels for 0.94 m by 0.66 m, and drawn 2.3 times enlarged with 30 left
    // over in its height: (719 / 2.3 - 30) * 2.3 = 650 pixels, or 0.5967 m, for the 40 units.
    const metres = 40 * sheetScale(EXTENT);
    expect(metres).toBeCloseTo(0.5967, 3);
    // On a picture 390 high, the table's shows 0.6 m from foot to top.
    const onTable = (metres / DIVE.tall) * 390;
    const on = onPicture(overhead(EXTENT, DIVE.tall / sheetScale(EXTENT)), 844, 390);
    // From one corner of the plan to the next: along the sheet's foot, which is an eighth of a turn from the plan's axes.
    const [half, eighth] = [20, Math.SQRT1_2];
    const corner = (u: number, v: number) => on({ x: (u + v) * eighth, y: 0, z: -(v - u) * eighth })!;
    const [left, right] = [corner(-half, -half), corner(half, -half)];
    expect(right[0] - left[0]).toBeCloseTo(onTable, 3);
    expect(right[1]).toBeCloseTo(left[1], 6);
    // The sheet's foot is the picture's.
    expect(left[1]).toBeGreaterThan(corner(-half, half)[1]);
    expect((left[0] + right[0]) / 2).toBeCloseTo(422, 6);
  });
});

// One of Mousehold's as it was: its plan filled the sheet, and the flight began among its towers, where there was no way on. And as it is now.
describe.each([[8020, MOUSEHOLD_BEFORE], [1037, castleNamed('mousehold')!.recipe]] as const)('a small castle, seed %i', (seed, recipe) => {
  let drawn: ReturnType<typeof blueprintOf>;
  let dressed: DressedCastle;
  let level: Level;
  beforeAll(() => { const { plan } = planFor(settle(recipe, seed), seed, true); drawn = blueprintOf(plan); dressed = dressCastle(plan); });
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });

  it('is drawn small enough on its sheet for the flight to begin clear over its towers', () => {
    const { x, y, z } = overhead(drawn, DIVE.tall / sheetScale(drawn));
    expect(level.surfaceBelow(x, z, y, y - 5)).toBeUndefined();
    expect(level.surfaceBelow(x, z, y, 0)).toBeGreaterThan(5);
  });

  it('is in the middle of its sheet, and a larger one fills it as ever', () => {
    expect(onSheet({ left: 2, right: 12, low: -4, top: 12 })).toEqual({ left: -6, right: 20, low: -9, top: 17 });
    expect(onSheet({ left: -20, right: 20, low: -18, top: 15 })).toEqual({ left: -20, right: 20, low: -18, top: 15 });
  });
});

describe('on a real castle', () => {
  let castle: { dressed: DressedCastle; plan: DressedCastle['storeys']['plan']; level: Level };
  let foothold: Foothold;
  let flight: Flight;
  beforeAll(() => {
    const plan = firstPlan({ ...USUAL_RECIPE, floors: 3, pathsToTopRoom: 1, otherDestinationRooms: 2 }, 6);
    const dressed = dressCastle(plan);
    const ground = new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2).translate(0, -0.02, 0);
    castle = { dressed, plan, level: createMeshLevel([ground, ...castleSolids(dressed)]) };
    foothold = atOnce(findFoothold(castle))!;
    const camera = createFollowCamera(castle.level).follow(createWalk(castle.level, foothold.player).view(), 0);
    const drawn = blueprintOf(plan);
    flight = atOnce(flightTo(drawn, DIVE.tall / sheetScale(drawn), { camera, fox: { ...foothold.player, y: foothold.player.y + 0.6 } }, castle.level))!;
  });

  it('there is a wall to climb: the fox is off the ground, outside, facing it, and a player who pushes forward gets over', () => {
    const { x, y, z, yaw } = foothold.player;
    expect(y).toBeGreaterThan(0.4);
    const { storeys } = castle.dressed;
    expect(storeys.isInside(storeys.cellAt(x, -z)!)).toBe(false);
    // Straight ahead, within an arm's length, is stone.
    expect(castle.level.cast!(x, y + 0.5, z, -Math.sin(yaw), 0, -Math.cos(yaw), 0.4)).toBeDefined();
    const over = climbUp(castle.level, foothold)!;
    expect(over.height).toBeGreaterThan(1.9);
    expect(over.seconds).toBeLessThan(20);
  });

  it('nobody falls off it, whatever they push', () => {
    const rng = createRng(4);
    for (let one = 0; one < 6; one++) {
      let player: Player = foothold.player;
      let grip: Grip | undefined = { on: 'wall', out: { ...foothold.out, y: 0 } };
      let wish: Wish = { right: 0, forward: 0, fast: false };
      for (let tick = 0; tick < 600 && grip; tick++) {
        if (tick % 40 === 0) wish = { right: rng() * 2 - 1, forward: rng() * 2 - 1, fast: false };
        ({ player, grip } = climbOn(castle.level, player, grip, foothold.player.y, wish));
        expect(player.y).toBeGreaterThanOrEqual(foothold.player.y);
      }
    }
  });

  it('the flight begins straight over it, ends where the player sees the fox from, and never jumps', () => {
    const [first, last] = [flight.at(0), flight.at(flight.seconds)];
    expect(first.pitch).toBeCloseTo(-Math.PI / 2, 6);
    expect(Math.hypot(last.x - foothold.player.x, last.z - foothold.player.z)).toBeLessThan(2);
    // 8 to 12 seconds, as it was asked for.
    expect(flight.seconds).toBeGreaterThanOrEqual(8);
    expect(flight.seconds).toBeLessThanOrEqual(12);
    let before = first;
    for (let time = 1 / 60; time <= flight.seconds; time += 1 / 60) {
      const now = flight.at(time);
      // At most 60 units, 120 m, a second, and 200 degrees.
      expect(Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z), `at ${time.toFixed(2)} s`).toBeLessThan(1);
      expect(Math.abs(Math.atan2(Math.sin(now.yaw - before.yaw), Math.cos(now.yaw - before.yaw))), `at ${time.toFixed(2)} s`).toBeLessThan(0.06);
      expect(Math.abs(now.pitch - before.pitch)).toBeLessThan(0.06);
      before = now;
    }
  });

  it('it goes round the outside, and through no stone', () => {
    for (let time = 0.1; time <= flight.seconds; time += 0.1) {
      const [a, b] = [flight.at(time - 0.1), flight.at(time)];
      const long = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (long > 1e-6) expect(castle.level.cast!(a.x, a.y, a.z, (b.x - a.x) / long, (b.y - a.y) / long, (b.z - a.z) / long, long), `at ${time.toFixed(1)} s`).toBeUndefined();
    }
    const angles = Array.from({ length: 50 }, (_, i) => flight.at(flight.seconds * (0.1 + i * 0.018))).map(({ x, z }) => Math.atan2(z, x));
    const swept = angles.slice(1).reduce((sum, angle, i) => sum + Math.atan2(Math.sin(angle - angles[i]), Math.cos(angle - angles[i])), 0);
    expect(Math.abs(swept)).toBeGreaterThan(Math.PI * 0.6);
  });

  it('a way through stone is found out, and with every way barred there is none', () => {
    const { x, y, z } = flight.at(flight.seconds * 0.6);
    const inTheWay = createMeshLevel([new THREE.BoxGeometry(1, 1, 1).translate(x, y, z)]);
    expect(isClear(flight, createMeshLevel([new THREE.BoxGeometry(1, 1, 1).translate(500, 0, 0)]))).toBe(true);
    expect(isClear(flight, inTheWay)).toBe(false);
    const lid = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, 8, 0)]);
    const drawn = blueprintOf(castle.plan);
    expect(atOnce(flightTo(drawn, 40, { camera: flight.at(flight.seconds), fox: foothold.player }, lid))).toBeUndefined();
  });

  it('the castle in the window is as high as this one, and as wide', () => {
    const rises = skylineOf(castle.plan);
    const { left, right } = blueprintOf(castle.plan).extent;
    expect(Math.min(...rises.map(({ at }) => at))).toBeGreaterThanOrEqual(left);
    expect(Math.max(...rises.map(({ at }) => at))).toBeLessThanOrEqual(right);
    // Three storeys of 2 units, and what the top room rises besides.
    const high = Math.max(...rises.map((rise) => rise.high));
    expect(high).toBeGreaterThanOrEqual(6);
    expect(high).toBeLessThanOrEqual(12);
    expect(rises.some(({ spire }) => spire > 0)).toBe(true);
  });
});

describe('the flight to a window high in the castle', () => {
  let level: Level;
  let end: ReturnType<typeof climbStart>;
  let flight: Flight | undefined;
  let plan: ReturnType<typeof planFor>['plan'];
  let dressed: DressedCastle;
  // Each step in a hook of its own, for CI's machines are slow.
  beforeAll(() => { plan = planFor(settle({}, 6), 6, true).plan; });
  beforeAll(() => { dressed = dressCastle(plan); });
  beforeAll(() => {
    level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
    end = climbStart(climbToWindow({ dressed, level }, 1, dressed.plan.seed)!);
    const drawn = blueprintOf(dressed.plan);
    const { x, y, z } = end.body;
    flight = atOnce(flightTo(drawn, DIVE.tall / sheetScale(drawn), { camera: end.camera, fox: { x, y: y + 0.6, z } }, level));
  });

  it('comes over the roofs, down before the wall to where the climb begins, and through no stone', () => {
    const last = flight!.at(flight!.seconds);
    for (const key of ['x', 'y', 'z', 'yaw', 'pitch'] as const) expect(last[key], key).toBeCloseTo(end.camera[key]);
    expect(isClear(flight!, level)).toBe(true);
    // 20 m over it or more while it goes round, and then down.
    expect(flight!.at(flight!.seconds * 0.5).y).toBeGreaterThan(last.y + 10);
  });

  it('may end with a look from over the fox, straight down the wall, and then swings round to where the climb is seen from', () => {
    const above = end.above!;
    const drawn = blueprintOf(plan);
    const { x, y, z } = end.body;
    const toAbove = atOnce(flightTo(drawn, DIVE.tall / sheetScale(drawn), { camera: above, fox: { x, y: y + 0.6, z } }, level))!;
    const whole = thenLookDown(toAbove, end.camera);
    // A second after it has come there it has hardly moved: over the fox, and looking down.
    const looking = whole.at(toAbove.seconds + 0.95);
    expect(Math.hypot(looking.x - above.x, looking.y - above.y, looking.z - above.z)).toBeLessThan(0.05);
    expect(looking.y).toBeGreaterThan(y + 0.9);
    expect(looking.pitch).toBeLessThan(-1.2);
    // The fox is in the picture, and so is what lies below.
    const at = onPicture(looking, 844, 390)({ x, y: y + 0.6, z })!;
    expect(at[0] > 200 && at[0] < 644 && at[1] > 0 && at[1] < 390, at.join()).toBe(true);
    const last = whole.at(whole.seconds);
    for (const key of ['x', 'y', 'z', 'pitch'] as const) expect(last[key], key).toBeCloseTo(end.camera[key]);
    // And through no stone on the way round.
    for (let time = toAbove.seconds + 0.05; time <= whole.seconds; time += 0.05) {
      const [one, next] = [whole.at(time - 0.05), whole.at(time)];
      const far = Math.hypot(next.x - one.x, next.y - one.y, next.z - one.z);
      if (far > 1e-6) expect(level.cast!(one.x, one.y, one.z, (next.x - one.x) / far, (next.y - one.y) / far, (next.z - one.z) / far, far + 0.02), `at ${time.toFixed(2)} s`).toBeUndefined();
    }
  });

  it('never whips round', () => {
    for (let time = 1 / 60; time <= flight!.seconds; time += 1 / 60) {
      const turned = flight!.at(time).yaw - flight!.at(time - 1 / 60).yaw;
      expect(Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned))) * 60, `at ${time.toFixed(2)} s`).toBeLessThan(2.5);
    }
  });
});

describe('how hard a heist is', () => {
  const beat = (target: number) => ({ target }) as Beat;
  const plan: Plan = { seed: 1, crew: ['fox'], beats: [beat(20), beat(50)] };

  it('gives more time or less, and more or less room to be late in', () => {
    expect(paced(plan, HARDNESS.easy.times).beats.map(({ target }) => target)).toEqual([27, 67.5]);
    expect(paced(plan, HARDNESS.usual.times)).toBe(plan);
    expect(paced(plan, HARDNESS.hard.times).beats.map(({ target }) => target)).toEqual([16, 40]);
    expect([HARDNESS.easy.inHand, HARDNESS.usual.inHand, HARDNESS.hard.inHand]).toEqual([60, 30, 20]);
  });

  it('is kept on the device, and is the usual where nothing sensible is kept', () => {
    const kept = new Map<string, string>();
    const store = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); } };
    createHardness(store).set('hard');
    expect(createHardness(store).now).toBe('hard');
    kept.forEach((_, key) => kept.set(key, 'impossible'));
    expect(createHardness(store).now).toBe('usual');
    expect(createHardness(undefined).now).toBe('usual');
  });
});
