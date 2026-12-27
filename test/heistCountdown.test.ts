// The heist's countdown (src/heist/countdown.ts), by hand-worked numbers.
import { describe, expect, it } from 'vitest';
import { beginScene, clockFace, runDown, sceneSeconds, sceneStart, startCountdown } from '../src/heist/countdown';
import type { Beat, Plan } from '../src/heist/plan';

const beat = (who: string, round: number, target: number, kind = 'walk') => ({ who, round, target, kind }) as unknown as Beat;
// The fox's scene of two beats (40 s and 20 s), the mouse's of one (30 s), then the mouse again in round 2 (50 s), then
// the mouse getting out (10 s).
const PLAN = { beats: [beat('fox', 1, 40), beat('fox', 1, 20), beat('mouse', 1, 30), beat('mouse', 2, 50), beat('mouse', 3, 10, 'out')] } as unknown as Plan;

describe('the countdown', () => {
  it('cuts the plan into scenes: one of the crew, in one round, getting out or not', () => {
    expect(PLAN.beats.map((_, i) => sceneStart(PLAN, i))).toEqual([0, 0, 2, 3, 4]);
  });

  it('gives each scene its beats’ targets half as long again', () => {
    // (40 + 20) × 1.5 = 90; 30 × 1.5 = 45; 50 × 1.5 = 75; 10 × 1.5 = 15.
    expect([0, 2, 3, 4].map((i) => sceneSeconds(PLAN, i))).toEqual([90, 45, 75, 15]);
  });

  it('adds a scene’s time once, as it begins, and keeps what is left over', () => {
    let countdown = startCountdown(30);
    countdown = beginScene(countdown, PLAN, 0);
    expect(countdown.left).toBe(120);
    expect(countdown.added).toEqual({ seconds: 90, ago: 0 });
    // The second beat of the same scene adds nothing.
    countdown = beginScene(runDown(countdown, 70), PLAN, 1);
    expect(countdown.left).toBe(50);
    expect(countdown.added).toEqual({ seconds: 90, ago: 70 });
    // The mouse's scene: 50 left over, and 45 more.
    countdown = beginScene(countdown, PLAN, 2);
    expect(countdown.left).toBe(95);
    expect(countdown.scenes).toEqual([0, 2]);
  });

  it('never goes below nothing', () => {
    expect(runDown(startCountdown(5), 8).left).toBe(0);
  });

  it('reads as a clock, the seconds rounded up, so that 0:00 is the end', () => {
    expect([65, 9.2, 0.4, 0, 600].map(clockFace)).toEqual(['1:05', '0:10', '0:01', '0:00', '10:00']);
  });
});
