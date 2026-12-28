import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { settle } from '../src/castle/wish';
import { DRY, findLongShotRoof, FURTHEST, LONG_ROPE, LOWEST, ROOF, TIED, type LongShotRoof } from '../src/minigames/fit/crossbow/roof';
import { fits } from '../src/play/body';
import { crossbowIn } from '../src/minigames/fit/crossbow/onPage';
import { ACROSS } from '../src/ropes/stringing';
import { metres } from '../src/scale';
import { BODY_HEIGHT } from '../src/player/measures';
import { castleInHooks } from './helpers/castleInHooks';

const recipeOf = (id: string) => CASTLES.find((one) => one.id === id)!.recipe;
type Made = Parameters<Parameters<typeof castleInHooks>[2]>[0];
const run = <T>(search: Generator<void, T>): T => { for (;;) { const next = search.next(); if (next.done) return next.value; } };

describe.each([1, 2, 3])('the roof of the long shot at Bearbridge %i', (seed) => {
  let castle: Made;
  let roof: LongShotRoof | undefined;
  castleInHooks(settle(recipeOf('bearbridge'), seed), seed, (made) => { castle = made; });
  let together: NonNullable<ReturnType<typeof crossbowIn>>;
  beforeAll(() => { roof = run(findLongShotRoof(castle, 1)); });
  beforeAll(() => { together = crossbowIn(castle, 3, 1)!; });

  it('is found, with a rope as long as the long shot asks, over the river and on beyond it', () => {
    expect(roof).toBeDefined();
    const [a, b] = roof!.rope.ends.map(({ at }) => at);
    // 35 m to 70 m across, as from the battlements; and `long` says so.
    const long = Math.hypot(a.x - b.x, a.z - b.z);
    expect(long).toBeGreaterThanOrEqual(LONG_ROPE.least - 0.01);
    expect(long).toBeLessThanOrEqual(LONG_ROPE.most + 0.01);
    expect(roof!.long).toBeCloseTo(long, 6);
    // Water under some of it: the river through the castle, or lower than the banks beyond it.
    const { storeys } = castle.dressed;
    const isWater = (x: number, z: number) => storeys.isOverChannel(storeys.cellAt(x, -z)) || (castle.level.surfaceBelow(x, z, 40, -60) ?? 0) < -0.6;
    expect([1, 2, 3, 4, 5, 6, 7].some((i) => isWater(a.x + ((b.x - a.x) * i) / 8, a.z + ((b.z - a.z) * i) / 8))).toBe(true);
  });

  it('goes down from our edge all the way, to where it is tied on a post on dry ground, with nothing under it', () => {
    const { shoots, rope } = roof!;
    const [ours, far] = [...rope.ends].map(({ at }) => at).sort((a, b) => Math.hypot(a.x - shoots.x, a.z - shoots.z) - Math.hypot(b.x - shoots.x, b.z - shoots.z));
    // Our end is at the edge, 0.6 m on and 1 m up from where Fox stands; it is the higher end.
    expect(Math.hypot(ours.x - shoots.x, ours.z - shoots.z)).toBeLessThan(metres(1));
    expect(rope.ends[0].at).toEqual(ours);
    expect(far.y).toBeLessThan(ours.y);
    // The far end is the board's middle, 1.9 m up its post, and the post's foot is dry.
    const foot = castle.level.surfaceBelow(far.x, far.z, far.y, far.y - 10)!;
    expect(far.y - foot).toBeCloseTo(TIED, 1);
    expect(foot).toBeGreaterThanOrEqual(DRY);
    expect(shoots.y).toBeGreaterThanOrEqual(LOWEST);
    // Clear under it for one who hangs from it, all the way but for 0.9 m at each end, every half metre.
    const long = Math.hypot(far.x - ours.x, far.y - ours.y, far.z - ours.z);
    for (let along = ACROSS.ends; along <= long - ACROSS.ends; along += metres(0.5)) {
      const k = along / long;
      const [x, y, z] = [ours.x + (far.x - ours.x) * k, ours.y + (far.y - ours.y) * k, ours.z + (far.z - ours.z) * k];
      expect(castle.level.nearest(x, z, y - BODY_HEIGHT, y + metres(0.3), ACROSS.clear), `${along.toFixed(1)} along`).toBeUndefined();
    }
  });

  it('lays the putting together on level, clear floor, with Mouse behind it, no further from the edge than 12 m', () => {
    const { place, shoots } = roof!;
    const { at, stand, away } = place;
    for (const one of [at, stand]) expect(castle.level.surfaceBelow(one.x, one.z, at.y + metres(0.4), at.y - metres(0.4))).toBeCloseTo(at.y, 1);
    expect(castle.level.nearest(at.x, at.z, at.y + metres(0.06), at.y + metres(1.2), ROOF.clears.at(-1)!)).toBeUndefined();
    expect(fits(castle.level, stand)).toBe(true);
    expect(Math.hypot(at.x - stand.x, at.z - stand.z)).toBeCloseTo(ROOF.stands, 6);
    expect([-Math.sin(stand.yaw), -Math.cos(stand.yaw)]).toEqual([expect.closeTo(away.x, 6), expect.closeTo(away.z, 6)]);
    expect(Math.hypot(at.x - shoots.x, at.z - shoots.z)).toBeLessThanOrEqual(FURTHEST);
  });

  it('is where `?minigame=fit&crossbow` puts it together', () => {
    expect(together.place).toEqual(roof!.place);
  });
});

describe('a castle with no river through it', () => {
  let castle: Made;
  castleInHooks(settle(recipeOf('goosemere'), 1), 1, (made) => { castle = made; });
  it('has no roof for the long shot over a river', () => {
    expect(run(findLongShotRoof(castle, 1))).toBeUndefined();
  });
});
