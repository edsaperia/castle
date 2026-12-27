import { beforeAll, describe, expect, it } from 'vitest';
import type { Castle } from '../src/castle/createCastle';
import { settle } from '../src/castle/wish';
import { fits } from '../src/play/body';
import { metres } from '../src/scale';
import { SPACING, openingsOf, sizeOf } from '../src/minigames/glide/course';
import { asideAt, beside, wayAt, type Glide } from '../src/minigames/glide/hoops';
import { glideIn, gliding } from '../src/minigames/glide/onPage';
import { FLYING } from '../src/minigames/glide/measures';
import { castleInHooks } from './helpers/castleInHooks';
import { GLIDERS, glider, TICK, wild } from './helpers/gliders';

describe('the way down to a real castle, on its land', () => {
  let [castle, easy, hard] = [] as unknown as [Castle, Glide, Glide];
  castleInHooks(settle({}, 6), 6, (made) => { castle = made; });
  beforeAll(() => { easy = glideIn(castle, 1, 6)!; });
  beforeAll(() => { hard = glideIn(castle, 5, 6)!; });

  /** The nearest that anything comes to a place, looked for along 26 straight lines: another way than the one the course is found by. */
  function nearest(at: { x: number; y: number; z: number }, far: number): number {
    let least = far;
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
      const long = Math.hypot(dx, dy, dz);
      if (long > 0) least = Math.min(least, castle.level.cast!(at.x, at.y, at.z, dx / long, dy / long, dz / long, far)?.distance ?? far);
    }
    return least;
  }

  it('begins high over it and outside it, and comes in at a window of an upper floor', () => {
    const { far, high } = sizeOf(castle.dressed);
    for (const { course } of [easy, hard]) {
      const start = course.points[0];
      expect(start.y).toBeGreaterThan(high);
      expect(Math.hypot(start.x, start.z)).toBeGreaterThan(far);
      const { window } = course;
      expect(castle.dressed.windows.some(({ room, foot, top, floor }) => room === window.room && foot === window.foot && top === window.top && floor >= 3)).toBe(true);
      expect(course.points.at(-1)).toEqual({ x: window.x, y: window.y, z: window.z });
      expect(fits(castle.level, window.inside)).toBe(true);
    }
  });

  it('is clear of stone and trees by more than the bat’s wings, all the way to the window', () => {
    for (const { course } of [easy, hard]) {
      for (let s = 0; s < course.length - metres(3.5); s += 0.25) expect(nearest(wayAt(course, s), 2), `at ${s}`).toBeGreaterThan(metres(0.8));
    }
  });

  it('never goes through anything, wherever the bat is flown to, nor the camera after it', () => {
    for (const glide of [easy, hard]) for (const by of [wild(3), glider(GLIDERS.poor, 1), glider(GLIDERS.practised, 1)]) {
      const playing = gliding(glide, false);
      let [bat, eye] = [playing.run.at, playing.camera(TICK)];
      while (playing.run.doing === 'flies' && playing.run.s < glide.course.length - metres(2)) {
        playing.tick(TICK, by(playing.run));
        const [on, seen] = [playing.run.at, playing.camera(TICK)];
        for (const [a, b] of [[bat, on], [eye, seen]]) {
          const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
          const far = Math.hypot(dx, dy, dz);
          if (far > 1e-6) expect(castle.level.cast!(a.x, a.y, a.z, dx / far, dy / far, dz / far, far), `at ${playing.run.s}`).toBeUndefined();
        }
        [bat, eye] = [on, seen];
      }
    }
  });

  it('is no steeper than a dive, and has no turn sharper than the bat can make', () => {
    for (const { course } of [easy, hard]) {
      for (let s = 1; s < course.length; s += 1) {
        const [a, b] = [wayAt(course, s - 1), wayAt(course, s)];
        // Steeper than 45 degrees only by the rounding of a curve.
        expect(Math.abs(b.slope)).toBeLessThan((50 * Math.PI) / 180);
        // A circle of 10 m, and a third to spare for how the line is drawn.
        expect(Math.abs(Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)))).toBeLessThan((1 / metres(10)) * 1.35);
      }
    }
  });

  it('has rings clear of the stone, however they move, each in sight from the one before', () => {
    for (const { course, hoops } of [easy, hard]) {
      hoops.forEach((hoop, i) => {
        for (const share of [0, 0.25, 0.5, 0.75]) {
          const time = (share - hoop.phase) * hoop.takes;
          const middle = beside(course, hoop.s, asideAt(hoop, time), hoop.up);
          expect(nearest(middle, 3), `ring ${i}`).toBeGreaterThan(hoop.radius * FLYING.heart);
        }
        if (i === 0) return;
        const [a, b] = [wayAt(course, hoops[i - 1].s), wayAt(course, hoop.s)];
        const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
        const far = Math.hypot(dx, dy, dz);
        expect(castle.level.cast!(a.x, a.y, a.z, dx / far, dy / far, dz / far, far), `ring ${i}`).toBeUndefined();
      });
    }
  });

  it('is the same again, and another with another seed', () => {
    expect(glideIn(castle, 1, 6)!.course.points).toEqual(easy.course.points);
    expect(glideIn(castle, 1, 7)!.course.window).not.toEqual(easy.course.window);
  });

  it('has windows to choose from, each with somewhere to stand inside and not outside', () => {
    const all = [...openingsOf(castle.dressed, castle.level, 1)];
    expect(all.length).toBeGreaterThan(20);
    for (const { inside, x, z, out } of all) expect((inside.x - x) * out[0] + (inside.z - z) * out[1]).toBeLessThan(-0.2);
    expect(SPACING).toBe(0.5);
  });
});
