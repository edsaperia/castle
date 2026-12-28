import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { settle } from '../src/castle/wish';
import { findLongShotRoof, harderFor, TIED, type LongShotRoof } from '../src/minigames/fit/crossbow/roof';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { FLIES, LONG, POST, SHOULDER, WIND_PULLS } from '../src/minigames/longshot/measures';
import { startLongShot } from '../src/minigames/longshot/longshot';
import { longShotScene, rangeOn, RIDE_TASK, ropeLeft } from '../src/minigames/longshot/scene';
import { createRopes, type Ropes } from '../src/ropes/ropes';
import { metres } from '../src/scale';
import { castleInHooks } from './helpers/castleInHooks';
import { longShooter, TICK } from './helpers/longShooters';

type Made = Parameters<Parameters<typeof castleInHooks>[2]>[0];
const run = <T>(search: Generator<void, T>): T => { for (;;) { const next = search.next(); if (next.done) return next.value; } };

describe.each([1, 2, 3])('the long shot as one scene on Bearbridge %i', (seed) => {
  let castle: Made;
  let roof: LongShotRoof;
  castleInHooks(settle(CASTLES.find(({ id }) => id === 'bearbridge')!.recipe, seed), seed, (made) => { castle = made; });
  beforeAll(() => { roof = run(findLongShotRoof(castle, 1))!; });

  it('shoots from the edge it found, at the board of a lantern post where the rope is tied on the far side', () => {
    const range = rangeOn(roof, 3, 5);
    expect(range.feet).toEqual(roof.shoots);
    // The mark is the rope's far end, its lower: the board's middle, 1.9 m up the post.
    expect(range.mark).toEqual(roof.rope.ends[1].at);
    expect(range.mark.y - range.ground).toBeCloseTo(TIED, 6);
    expect(TIED).toBeCloseTo(POST.high - metres(0.7), 6);
    // As long as the long shot asks, it shoots in the rounds' own wind.
    expect(range.harder).toBe(1);
  });

  it('blows harder and has a smaller board, by the same share, where the post is nearer than 35 m', () => {
    // 35 / 28 = 1.25.
    expect(harderFor(metres(28))).toBeCloseTo(1.25, 6);
    expect(harderFor(metres(40))).toBe(1);
    // And the run has it so. The last dot is where it would be after the whole flight the dots show, T seconds: the
    // straight way, and half the wind's pull times T². Twice as hard, the pull is twice as much; so the hard dot less the
    // easy one is the easy one's pull, ½ × wind × pull × T², across the way.
    const range = rangeOn(roof, 3, 5);
    const [easy, hard] = [startLongShot(range), startLongShot({ ...range, harder: 2 })];
    for (let i = 0; i < 90; i++) for (const one of [easy, hard]) one.tick(TICK, NOTHING_ASKED);
    const [a, b] = [easy.dots.at(-1)!, hard.dots.at(-1)!];
    const eye = { x: range.feet.x, y: range.feet.y + SHOULDER, z: range.feet.z };
    const T = (Math.hypot(range.mark.x - eye.x, range.mark.y - eye.y, range.mark.z - eye.z) / FLIES) * LONG[3].dots;
    expect(easy.wind).toBeCloseTo(hard.wind, 6);
    expect(Math.abs(easy.wind)).toBeGreaterThan(0.05);
    expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)).toBeCloseTo(0.5 * Math.abs(easy.wind) * WIND_PULLS * T * T, 4);
    expect(b.y - a.y).toBeCloseTo(0, 6);
  });

  it('is put together by Mouse, then shot by Fox with no plan between, and a hit leaves the line as a rope across', () => {
    const ropes: Ropes = createRopes();
    const scene = longShotScene({ ...castle, ropes }, roof, 3, 5);
    expect([scene.part, scene.who]).toEqual(['together', 'mouse']);
    // Nothing done: the lock's help puts the pieces in and Dog winds by herself.
    let ticks = 0;
    while (scene.part === 'together' && ticks++ < 200 / TICK) scene.tick(TICK, { ...NOTHING_ASKED, wide: 2 });
    expect([scene.part, scene.who, scene.isByTouch]).toEqual(['shot', 'fox', false]);
    // Fox is at the edge, behind the bow.
    expect(Math.hypot(scene.body.x - roof.shoots.x, scene.body.z - roof.shoots.z)).toBeLessThan(metres(0.6));
    // Mouse is where she was, among the friends, while Fox shoots.
    expect(scene.friends!.some(({ who }) => who === 'mouse')).toBe(true);
    expect(ropes.all.length).toBe(0);
    const range = rangeOn(roof, 3, 5);
    const shooter = longShooter('master', range, 1);
    ticks = 0;
    let shotFor = 0;
    while (!scene.result && ticks++ < 120 / TICK) {
      // The shooter reads the shot's own run, and is played through the scene.
      scene.tick(TICK, scene.run ? shooter(scene.run) : NOTHING_ASKED);
      if (scene.part === 'ride' && !shotFor) shotFor = scene.seconds;
    }
    expect(scene.result).toBeDefined();
    // Then down the rope it is, Fox first and the two who were on the roof after him, till all three stand at its foot;
    // and the ride costs nothing on the clock, which stopped with the shot.
    expect(scene.part).toBe('ride');
    expect(scene.ride!.isDone).toBe(true);
    expect(scene.ride!.ride.riders.map(({ who }) => who)).toEqual(['fox', 'mouse', 'dachshund']);
    // Each where they stepped aside to, round the foot on ground no more than 0.3 m higher or lower than it, so that
    // nobody steps off a bank: Fox and Mouse √(0.5² + 1.1²) = 1.21 m from it, where the ground lets them, and apart; and
    // Dog, the last, at the foot itself.
    const { foot } = ropeLeft(roof).stands!;
    const [fox, mouse, dog] = [scene.ends, ...scene.friends!.map(({ at }) => at)];
    const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
    for (const one of [fox, mouse]) {
      expect([0, metres(Math.hypot(0.5, 1.1))].some((far) => Math.abs(apart(one, foot) - far) < 1e-6)).toBe(true);
      expect(Math.abs(one.y - foot.y)).toBeLessThanOrEqual(metres(0.3));
      expect(castle.level.surfaceBelow(one.x, one.z, one.y + 0.01, one.y - 0.01)).toBeDefined();
    }
    expect(apart(fox, mouse)).toBeGreaterThan(metres(0.8));
    expect(dog).toMatchObject({ x: foot.x, y: foot.y, z: foot.z });
    // The words are the ride's, and nothing is asked of the hands.
    expect([scene.says.task, scene.button, scene.meter]).toEqual([RIDE_TASK, '', undefined]);
    expect(shotFor).toBeGreaterThan(0);
    expect(scene.seconds).toBe(shotFor);
    expect(ropes.all.length).toBe(1);
    const [left] = ropes.all;
    expect(left.ends).toEqual(ropeLeft(roof).ends);
    // From our edge to where the umbrella holds on the post.
    expect(left.ends.some(({ at }) => at.x === range.mark.x && at.y === range.mark.y && at.z === range.mark.z)).toBe(true);
    expect(left.ends[0].at.y).toBeGreaterThanOrEqual(left.ends[1].at.y);
    expect(scene.result!.seconds).toBeGreaterThan(0);
  });

  it('leaves no rope from a miss: the umbrella goes on past the post', () => {
    const ropes: Ropes = createRopes();
    const scene = longShotScene({ ...castle, ropes }, roof, 3, 5);
    let ticks = 0;
    while (scene.part === 'together' && ticks++ < 200 / TICK) scene.tick(TICK, { ...NOTHING_ASKED, wide: 2 });
    // To the glass, the bow pushed hard to one side all the while, and let go there.
    for (let i = 0; i < Math.round(1.5 / TICK); i++) scene.tick(TICK, { ...NOTHING_ASKED, isHeld: true, right: 1 });
    ticks = 0;
    while (!scene.result && ticks++ < 60 / TICK) scene.tick(TICK, NOTHING_ASKED);
    expect(scene.run!.flown?.isHit).toBe(false);
    expect(ropes.all.length).toBe(0);
    // Nobody rides down anything: Fox is still on the roof.
    expect(scene.part).toBe('shot');
    expect(Math.hypot(scene.ends.x - roof.shoots.x, scene.ends.z - roof.shoots.z)).toBeLessThan(metres(0.6));
    expect(scene.result).toBeDefined();
  });

  it('has the lantern in the glass for one who holds at once, before any aiming', () => {
    const range = rangeOn(roof, 3, 5);
    const run = startLongShot(range);
    for (let i = 0; i < Math.round(1 / TICK); i++) run.tick(TICK, { ...NOTHING_ASKED, isHeld: true });
    expect(run.glass).toBe(1);
    const { camera } = run;
    const ahead = { x: -Math.sin(camera.yaw) * Math.cos(camera.pitch), y: Math.sin(camera.pitch), z: -Math.cos(camera.yaw) * Math.cos(camera.pitch) };
    const to = { x: range.mark.x - camera.x, y: range.mark.y - camera.y, z: range.mark.z - camera.z };
    const angle = Math.acos((ahead.x * to.x + ahead.y * to.y + ahead.z * to.z) / Math.hypot(to.x, to.y, to.z));
    // The glass's clear middle is atan(0.052 / 0.11) = 25° across from its middle; the lantern well inside it.
    expect(angle).toBeLessThan(Math.atan(0.052 / 0.11) * 0.8);
  });
});
