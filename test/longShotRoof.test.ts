import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { settle } from '../src/castle/wish';
import { DRY, findLongShotRoof, FURTHEST, LOWEST, RISES, ROOF, type LongShotRoof } from '../src/minigames/fit/crossbow/roof';
import { fits } from '../src/play/body';
import { crossbowIn } from '../src/minigames/fit/crossbow/onPage';
import { ACROSS } from '../src/ropes/stringing';
import { metres } from '../src/scale';
import { castleInHooks } from './helpers/castleInHooks';

const recipeOf = (id: string) => CASTLES.find((one) => one.id === id)!.recipe;
type Made = Parameters<Parameters<typeof castleInHooks>[2]>[0];
const run = <T>(search: Generator<void, T>): T => { for (;;) { const next = search.next(); if (next.done) return next.value; } };

describe.each([1, 2, 3])('the roof of the long shot at Bearbridge %i', (seed) => {
  let castle: Made;
  let roof: LongShotRoof | undefined;
  castleInHooks(settle(recipeOf('bearbridge'), seed), seed, (made) => { castle = made; });
  beforeAll(() => { roof = run(findLongShotRoof(castle, 1)); });

  it('is found, with the rope over the river that runs through the castle', () => {
    expect(roof).toBeDefined();
    const [a, b] = roof!.rope.ends.map(({ at }) => at);
    const { storeys } = castle.dressed;
    expect(storeys.isOverChannel(storeys.cellAt((a.x + b.x) / 2, -(a.z + b.z) / 2))).toBe(true);
    // As `ropeAcross` has it: 4.5 m to 16 m across.
    const long = Math.hypot(a.x - b.x, a.z - b.z);
    expect(long).toBeGreaterThanOrEqual(ACROSS.least - 0.01);
    expect(long).toBeLessThanOrEqual(ACROSS.most + 0.01);
  });

  it('has the rope go from our edge, level or down, to dry ground or a roof beyond, never into the water', () => {
    const { shoots, rope } = roof!;
    const [ours, far] = [...rope.ends].map(({ at }) => at).sort((a, b) => Math.hypot(a.x - shoots.x, a.z - shoots.z) - Math.hypot(b.x - shoots.x, b.z - shoots.z));
    // Our end is at the edge, 0.6 m on and 1 m up from where Fox stands.
    expect(Math.hypot(ours.x - shoots.x, ours.z - shoots.z)).toBeLessThan(metres(1));
    expect(far.y - ours.y).toBeLessThanOrEqual(RISES);
    expect(far.y).toBeGreaterThanOrEqual(DRY);
    expect(shoots.y).toBeGreaterThanOrEqual(LOWEST);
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
    expect(crossbowIn(castle, 3, 1)!.place).toEqual(roof!.place);
  });
});

describe('a castle with no river through it', () => {
  let castle: Made;
  castleInHooks(settle(recipeOf('goosemere'), 1), 1, (made) => { castle = made; });
  it('has no roof for the long shot over a river', () => {
    expect(run(findLongShotRoof(castle, 1))).toBeUndefined();
  });
});
