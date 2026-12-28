import { beforeAll, describe, expect, it } from 'vitest';
import { createCastle } from '../src/castle/createCastle';
import { NOTHING_ASKED, ROUNDS } from '../src/minigames/frame';
import { parOf, startLongShot, type LongRun } from '../src/minigames/longshot/longshot';
import { FAR, LONG, SHOULDER } from '../src/minigames/longshot/measures';
import { findRange, type Range } from '../src/minigames/longshot/place';
import { fits } from '../src/play/body';
import { metres } from '../src/scale';
import { longShooter, longShotOut, openRange, TICK } from './helpers/longShooters';

const HOLD = { ...NOTHING_ASKED, isHeld: true };
const pass = (run: LongRun, seconds: number, asked = NOTHING_ASKED) => { for (let i = 0; i < Math.round(seconds / TICK); i++) run.tick(TICK, asked); };
const kinds = (run: LongRun) => run.happenings.map(({ kind }) => kind);

describe('the long shot', () => {
  it('has one bolt, which is loosed only by letting go with the eye at the glass', () => {
    const run = startLongShot(openRange(1, 1));
    // A tap is no shot, for the eye has not come to the glass.
    pass(run, 0.1, HOLD);
    pass(run, 0.3);
    expect(run.flown).toBeUndefined();
    pass(run, 1, HOLD);
    pass(run, 0.05);
    expect(kinds(run)).toContain('loosed');
    pass(run, 8);
    expect(kinds(run).filter((kind) => kind === 'loosed')).toHaveLength(1);
    expect(run.result).toBeDefined();
  });

  it('comes away from the glass when the breath is out, and the bolt is still there', () => {
    const run = startLongShot(openRange(1, 1));
    pass(run, LONG[1].breath + 0.9, HOLD);
    expect(kinds(run)).toContain('gasps');
    pass(run, 0.05);
    expect(run.flown).toBeUndefined();
  });

  it('is taken aside by the wind that blows as it is loosed: aimed straight in a wind it goes by, and in a lull it does not', () => {
    const range = openRange(3, 2);
    const at = (is: (wind: number) => boolean): LongRun => {
      // Aims straight at the board, whatever the wind, and lets go when it is as asked.
      const run = startLongShot(range);
      const straight = longShooter('master', { ...range }, 1);
      let still = 0;
      for (let i = 0; i < 60 * 60 && !run.flown; i++) {
        const asked = straight({ ...withoutWind(run) });
        still = run.glass >= 1 ? still + TICK : 0;
        run.tick(TICK, { ...asked, isHeld: !(still > 0.8 && is(run.wind)) && run.breath > 0 });
      }
      return run;
    };
    const blown = at((wind) => wind > 0.6);
    const calm = at((wind) => Math.abs(wind) < 0.04);
    expect(blown.off!.right).toBeGreaterThan(LONG[3].board);
    expect(blown.flown!.isHit).toBe(false);
    expect(calm.flown!.isHit).toBe(true);
  });

  it('ends by itself when nobody shoots', () => {
    const run = startLongShot(openRange(2, 1));
    pass(run, parOf(run.range) * 5 + 1);
    expect(run.flown).toBeUndefined();
    expect(run.result?.grade).toBe('badly');
  });

  it.each(ROUNDS)('at round %i can be hit in any wind by one who holds off for it', (round) => {
    for (let seed = 1; seed <= 20; seed++) {
      const range = openRange(round, seed);
      const run = longShotOut(range, longShooter('master', range, seed));
      expect([seed, run.flown?.isHit, run.result?.grade]).toEqual([seed, true, 'well']);
    }
  });
});

/** The run as it would be read with no wind to see. */
const withoutWind = (run: LongRun): LongRun => ({ yaw: run.yaw, pitch: run.pitch, glass: run.glass, breath: run.breath, wind: 0 }) as LongRun;

describe('a long shot from a castle', () => {
  let castle: ReturnType<typeof createCastle>;
  beforeAll(() => { castle = createCastle({ floors: 3, pathsToTopRoom: 2, otherDestinationRooms: 3, symmetry: 'none', entrance: 'any' }, 3); });
  it('is from a wall-walk to a post on the ground beyond it, in plain sight, the same each time', () => {
    const find = (): Range | undefined => {
      const search = findRange(castle.dressed.storeys, castle.level, 1, 7);
      for (;;) { const { done, value } = search.next(); if (done) return value; }
    };
    const range = find()!;
    expect(range).toBeDefined();
    const { feet, mark, ground } = range;
    expect(castle.plan.rooms.find(({ id }) => id === range.room)!.kind).toBe('wallWalk');
    expect(fits(castle.level, feet)).toBe(true);
    expect(feet.y - ground).toBeGreaterThanOrEqual(FAR.drop);
    const eye = { x: feet.x, y: feet.y + SHOULDER, z: feet.z };
    const far = Math.hypot(mark.x - eye.x, mark.y - eye.y, mark.z - eye.z);
    expect(far).toBeGreaterThan(FAR.least * 0.95);
    expect(castle.level.cast!(eye.x, eye.y, eye.z, (mark.x - eye.x) / far, (mark.y - eye.y) / far, (mark.z - eye.z) / far, far - metres(0.6))).toBeUndefined();
    expect(find()).toEqual(range);
  });
});
