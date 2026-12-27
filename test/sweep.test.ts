import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { NOTHING_ASKED, ROUNDS } from '../src/minigames/frame';
import { darkness, lanesFor, lengthFor, wayThrough, type Lanes, type Light } from '../src/minigames/sweep/floor';
import { BACK, HALF, SWEEP } from '../src/minigames/sweep/measures';
import { findGallery, placeAt, type Gallery } from '../src/minigames/sweep/place';
import { parOf, startSweep, type SweepRun } from '../src/minigames/sweep/sweep';
import { fits } from '../src/play/body';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { metres } from '../src/scale';
import { sweeper, sweepOut, TICK } from './helpers/sweepers';

const M = metres(1);
const pass = (run: SweepRun, seconds: number, asked = NOTHING_ASKED) => { for (let i = 0; i < Math.round(seconds / TICK); i++) run.tick(TICK, asked); };
const kinds = (run: SweepRun) => run.happenings.map(({ kind }) => kind);
/** One pool of light that stands still, 1 m wide to each side, so far along and to the right. */
const still = (far: number, side: number): Light => ({ far: far * M, side: side * M, swings: 0, every: 4, phase: 0, pool: M });
const floor = (lights: Light[], long = 9): Lanes => ({ round: 1, half: 2 * M, long: long * M, lights, strips: [0, 3 * M, 6 * M, long * M].filter((far, i, all) => i === 0 || far > all[i - 1]) });
const dash = (run: SweepRun, right = 0, up = 0) => {
  pass(run, 0.2, { ...NOTHING_ASKED, right, up, isHeld: true });
  run.tick(TICK, { ...NOTHING_ASKED, right, up });
  pass(run, 1.2);
};

describe('the sweep', () => {
  it('dashes where the stick points when the button is let go, and is across at the far end', () => {
    const run = startSweep(floor([], 6.5));
    pass(run, 0.5, { ...NOTHING_ASKED, up: 1 });
    expect(run.fox.far).toBe(0);
    dash(run);
    expect(run.fox.far).toBeCloseTo(3 * M);
    // To another side of the same dark place, and then over two rows at once.
    dash(run, 1, -1);
    expect(run.fox.far).toBeCloseTo(3 * M);
    expect(run.fox.side).toBeGreaterThan(1.7 * M);
    dash(run, 0, 1);
    pass(run, 1);
    expect(kinds(run)).toContain('across');
    expect(run.result?.grade).toBe('well');
  });

  it('is seen in the light, even dashing through it, and is back in the last dark place', () => {
    const run = startSweep(floor([still(1.6, 0)]));
    pass(run, 0.5);
    dash(run);
    expect(kinds(run)).toContain('seen');
    pass(run, BACK);
    expect(run.fox.far).toBe(0);
    expect(run.times).toBe(1);
    expect(run.size).toBeLessThan(1);
  });

  it('gives a second back for passing the edge of a light by a whisker, and none for passing it well clear', () => {
    // The edge of the light, and half of Fox, 1.11 m from its middle: past it by 10 cm, and by 60.
    const near = startSweep(floor([still(1.6, 1.21)]));
    const clear = startSweep(floor([still(1.6, 1.71)]));
    for (const run of [near, clear]) { pass(run, 0.5); dash(run); }
    expect([near.whiskers, clear.whiskers]).toEqual([1, 0]);
    expect([near.times, clear.times]).toEqual([0, 0]);
    expect(near.took).toBeLessThan(clear.took);
  });

  it('ends by itself when nothing is done', () => {
    const run = startSweep(floor([]));
    pass(run, parOf(run.lanes) * 4 + 2);
    expect(run.result?.grade).toBe('badly');
  });

  it.each(ROUNDS)('at round %i has a way through in the dark from whatever moment, and it can be played', (round) => {
    for (const seed of [1, 2, 3, 4]) {
      // As wide as it can be, for there it always comes out; a narrower floor may be refused, and another is looked for.
      const lanes = lanesFor(round, seed, HALF.most);
      if (!lanes) continue;
      expect(lanes.long).toBe(lengthFor(round));
      const steps = wayThrough(lanes, 3.7)!;
      expect(steps).toBeDefined();
      for (const step of steps) expect(darkness(lanes.lights, step, step.lands)).toBeGreaterThan(0);
      const run = sweepOut(lanes, sweeper('master', seed));
      expect([seed, run.isAcross, run.result?.grade]).toEqual([seed, true, 'well']);
    }
    expect([1, 2, 3, 4].some((seed) => lanesFor(round, seed, HALF.most))).toBe(true);
  });
});

describe('a sweep in a castle', () => {
  let dressed: DressedCastle;
  let level: Level;
  beforeAll(() => { dressed = dressCastle(firstPlan({ floors: 3, pathsToTopRoom: 2, otherDestinationRooms: 3, symmetry: 'none', entrance: 'any' }, 3)); });
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });
  it('is on a bare floor all the way, the same each time', () => {
    const find = (): Gallery | undefined => {
      const search = findGallery(dressed.storeys, level, 1, 4);
      for (;;) { const { done, value } = search.next(); if (done) return value; }
    };
    const found = find()!;
    expect(found).toBeDefined();
    expect(found.lanes.lights).toHaveLength(SWEEP[1].rows);
    for (let far = 0; far <= found.lanes.long; far += 0.25) for (const side of [-0.9, 0, 0.9]) {
      const at = placeAt(found, { far, side: side * (found.lanes.half - 0.2) });
      expect([far, side, fits(level, at)]).toEqual([far, side, true]);
    }
    expect(find()).toEqual(found);
  });
});
