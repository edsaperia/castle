// The gaoler who can be woken: what of a player's footsteps he hears, that he stirs before he wakes, and what it costs.
import { describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { createGaoler } from '../src/guards/gaoler';
import { createLightSleeper, footsteps, SLEEPER, type SleeperTells } from '../src/heist/lightSleeper';
import { CROUCH_SPEED, FAST_SPEED, WALK_SPEED } from '../src/player/measures';
import { placePlayer } from '../src/player/movement';
import { metres } from '../src/scale';

const AT = { x: 0, y: 0, z: 0, yaw: 0 };
const someone = (far: number, speed = 0, crouching = false) => ({ ...placePlayer(far, 0, 0), standing: true, vx: 0, vz: speed, crouching });

/** What is told in so many seconds of somebody so far off, going at a speed there; and when. */
function told(seconds: number, far: number, speed: number, { crouching = false, soundness = SLEEPER.soundness as number, isClear = true, isHidden = false, then = speed } = {}) {
  const [gaoler, sleeper] = [createGaoler({ at: AT, soundness }), createLightSleeper()];
  const all: [SleeperTells, number][] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    const tells = sleeper.tick(1 / 60, gaoler, someone(far, all.some(([what]) => what === 'wakes') ? then : speed, crouching), () => isClear && !(isHidden && all.some(([what]) => what === 'wakes')));
    if (tells) all.push([tells, t]);
    gaoler.tick(1 / 60);
  }
  return { what: all.map(([what]) => what), all, gaoler };
}

describe('the gaoler who sleeps lightly', () => {
  it('sees by his candle no further than 7 m, and in a light room right across it', () => {
    const seenAt = (far: number, sees?: number) => {
      const [gaoler, sleeper] = [createGaoler({ at: AT, soundness: SLEEPER.soundness }), createLightSleeper()];
      gaoler.hears(2);
      return Array.from({ length: 90 }, () => sleeper.tick(1 / 60, gaoler, someone(far), () => true, true, sees)).includes('sees');
    };
    expect([seenAt(metres(6)), seenAt(metres(9)), seenAt(metres(9), SLEEPER.seesInLight)]).toEqual([true, false, true]);
  });

  it('hears a run from 9 m, a walk from 3.5 m, and nobody who creeps or stands', () => {
    expect(footsteps(someone(metres(4.5), FAST_SPEED), metres(4.5))).toBeCloseTo(SLEEPER.run.loud / 2);
    expect(footsteps(someone(metres(9), FAST_SPEED), metres(9))).toBe(0);
    expect(footsteps(someone(metres(1.75), WALK_SPEED), metres(1.75))).toBeCloseTo(SLEEPER.walk.loud / 2);
    expect(footsteps(someone(metres(3.6), WALK_SPEED), metres(3.6))).toBe(0);
    expect(footsteps(someone(metres(1), CROUCH_SPEED, true), metres(1))).toBe(0);
    expect(footsteps(someone(metres(1)), metres(1))).toBe(0);
  });

  it('is woken by whoever runs by him: he stirs first, in time to stop, and then has them up', () => {
    const { all, what } = told(6, metres(2), FAST_SPEED);
    expect(what).toEqual(['stirs', 'wakes', 'sees']);
    const [stirs, wakes, sees] = all.map(([, at]) => at);
    // A breath to stop in; and once he looks up, a moment to get out of his light.
    expect(wakes - stirs).toBeGreaterThan(0.7);
    expect(sees - wakes).toBeGreaterThanOrEqual(SLEEPER.notices - 0.05);
  });

  it('sleeps on for whoever creeps, for whoever walks by for as long as the keys take, and stirs no more for one who stops', () => {
    expect(told(20, metres(1), CROUCH_SPEED, { crouching: true }).what).toEqual([]);
    expect(told(4, metres(1.2), WALK_SPEED).what).toEqual([]);
    const [gaoler, sleeper] = [createGaoler({ at: AT, soundness: SLEEPER.soundness }), createLightSleeper()];
    const heard: SleeperTells[] = [];
    for (let t = 0; t < 12; t += 1 / 60) {
      const tells = sleeper.tick(1 / 60, gaoler, someone(metres(2), heard.length ? 0 : FAST_SPEED), () => true);
      if (tells) heard.push(tells);
      gaoler.tick(1 / 60);
    }
    expect(heard).toEqual(['stirs']);
    expect(gaoler.state).toBe('asleep');
  });

  it('has nobody up whom he cannot see, and falls asleep again', () => {
    const { what, gaoler } = told(20, metres(2), FAST_SPEED, { isHidden: true, then: 0 });
    expect(what).toEqual(['stirs', 'wakes']);
    expect(gaoler.state).toBe('asleep');
  });

  it('hears nobody run behind a wall, for they could not know whom they had woken', () => {
    expect(told(20, metres(2), FAST_SPEED, { isClear: false }).what).toEqual([]);
  });

  it('is told of from the far end of his own room, for light wakes him from there, but not from as far off elsewhere', () => {
    for (const [isInHisRoom, says] of [[true, ['stirs', 'wakes']], [false, []]] as const) {
      const [gaoler, sleeper] = [createGaoler({ at: AT, soundness: SLEEPER.soundness }), createLightSleeper()];
      const heard: SleeperTells[] = [];
      for (let t = 0; t < 4; t += 1 / 60) {
        if (gaoler.state !== 'awake') gaoler.hears(0.8 / 60);
        const tells = sleeper.tick(1 / 60, gaoler, someone(metres(11)), () => true, isInHisRoom);
        if (tells) heard.push(tells);
        gaoler.tick(1 / 60);
      }
      expect(heard).toEqual(says);
    }
  });

  it('is not to be woken where the jail is met first, nor by anybody on another floor', () => {
    expect(told(20, metres(1), FAST_SPEED, { soundness: 1 }).what).not.toContain('wakes');
    expect(CASTLES.map(({ isGaolerLight = false }) => isGaolerLight)).toEqual([false, true, true, true, true, true, true]);
    const [gaoler, sleeper] = [createGaoler({ at: { ...AT, y: 2 }, soundness: SLEEPER.soundness }), createLightSleeper()];
    for (let t = 0; t < 10; t += 1 / 60) expect(sleeper.tick(1 / 60, gaoler, someone(metres(1), FAST_SPEED), () => true)).toBeUndefined();
  });
});
