import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { settle } from '../src/castle/wish';
import { findLongShotRoof, type LongShotRoof } from '../src/minigames/fit/crossbow/roof';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { POST } from '../src/minigames/longshot/measures';
import { longShotScene, rangeOn, ropeLeft } from '../src/minigames/longshot/scene';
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

  it('shoots from the edge it found, at a lantern post standing on the far end of the rope across the river', () => {
    const range = rangeOn(roof, 3, 5);
    expect(range.feet).toEqual(roof.shoots);
    const [a, b] = roof.rope.ends.map(({ at }) => at);
    const far = Math.hypot(a.x - roof.shoots.x, a.z - roof.shoots.z) > Math.hypot(b.x - roof.shoots.x, b.z - roof.shoots.z) ? a : b;
    expect([range.mark.x, range.mark.z]).toEqual([far.x, far.z]);
    // The post's foot is on the top that the rope lies on (0.08 m under its end), and its board is 0.7 m under its top.
    expect(range.ground).toBeCloseTo(far.y - metres(0.08), 6);
    expect(range.mark.y - range.ground).toBeCloseTo(POST.high - metres(0.7), 6);
    const { storeys } = castle.dressed;
    expect(storeys.isOverChannel(storeys.cellAt((range.feet.x + range.mark.x) / 2, -(range.feet.z + range.mark.z) / 2))).toBe(true);
  });

  it('is put together by Mouse, then shot by Fox with no plan between, and a hit leaves the line as a rope across', () => {
    const ropes: Ropes = createRopes();
    const scene = longShotScene({ ...castle, ropes }, roof, 3, 5);
    expect([scene.part, scene.who]).toEqual(['together', 'mouse']);
    // Nothing done: the lock's help puts the pieces in and Dog winds by himself.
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
    while (!scene.result && ticks++ < 120 / TICK) {
      // The shooter reads the shot's own run, and is played through the scene.
      scene.tick(TICK, scene.run ? shooter(scene.run) : NOTHING_ASKED);
    }
    expect(scene.result).toBeDefined();
    expect(ropes.all.length).toBe(1);
    const [left] = ropes.all;
    expect(left.ends).toEqual(ropeLeft(roof, range).ends);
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
    expect(scene.result).toBeDefined();
  });
});
