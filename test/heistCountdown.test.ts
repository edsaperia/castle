// The heist's countdown (src/heist/countdown.ts), by hand-worked numbers.
import { describe, expect, it } from 'vitest';
import { shareBetween, takenOn, loseTime, beginScene, givenMore, clockFace, runDown, sceneSeconds, sceneStart, startCountdown, warningBetween } from '../src/heist/countdown';
import type { Beat, Plan } from '../src/heist/plan';

const beat = (who: string, round: number, target: number, kind = 'walk') => ({ who, round, target, kind }) as unknown as Beat;
// The fox's scene of two beats (40 s and 20 s), the mouse's of one (30 s), then the mouse again in round 2 (50 s), then
// the mouse getting out (10 s).
const PLAN = { beats: [beat('fox', 1, 40), beat('fox', 1, 20), beat('mouse', 1, 30), beat('mouse', 2, 50), beat('mouse', 3, 10, 'out')] } as unknown as Plan;

describe('the countdown', () => {
  it('cuts the plan into scenes: one of the crew, in one round, getting out or not', () => {
    expect(PLAN.beats.map((_, i) => sceneStart(PLAN, i))).toEqual([0, 0, 2, 3, 4]);
  });

  it('gives each scene its beats’ targets times 1.75, to the nearest second', () => {
    // (40 + 20) × 1.75 = 105; 30 × 1.75 = 52.5, so 53; 50 × 1.75 = 87.5, so 88; 10 × 1.75 = 17.5, so 18.
    expect([0, 2, 3, 4].map((i) => sceneSeconds(PLAN, i))).toEqual([105, 53, 88, 18]);
  });

  it('adds a scene’s time once, as it begins, and keeps what is left over', () => {
    let countdown = startCountdown(30);
    countdown = beginScene(countdown, PLAN, 0);
    expect(countdown.left).toBe(135);
    expect(countdown.added).toEqual({ seconds: 105, ago: 0 });
    // The second beat of the same scene adds nothing.
    countdown = beginScene(runDown(countdown, 85), PLAN, 1);
    expect(countdown.left).toBe(50);
    expect(countdown.added).toEqual({ seconds: 105, ago: 85 });
    // The mouse's scene: 50 left over, and 53 more.
    countdown = beginScene(countdown, PLAN, 2);
    expect(countdown.left).toBe(103);
    expect(countdown.scenes).toEqual([0, 2]);
  });

  it('takes no more than so much on from one scene to the next, but all there is to begin with', () => {
    // 60 to begin with, and 105 for the first scene.
    const first = beginScene(startCountdown(60), PLAN, 0, 45);
    expect(first.left).toBe(165);
    // 95 left over: 45 of it, and 53 more.
    const next = beginScene(runDown(first, 70), PLAN, 2, 45);
    expect(next.left).toBe(98);
    // 18 left over: all of it, and 88 more.
    expect(beginScene(runDown(next, 80), PLAN, 3, 45).left).toBe(106);
    expect([takenOn(20, 45), takenOn(200, 45)]).toEqual([20, 45]);
  });

  it('never goes down as one goes straight on with the great prize in their paws, and is made up where little is left', () => {
    // 18 for the way out. 150 left over stays 150, and nothing is said of it; 40 is 58; 60, of which 45 is taken on, is 63.
    const at = (left: number) => beginScene({ left, scenes: [0] }, PLAN, 4, 45, true);
    expect([at(150).left, at(150).added]).toEqual([150, undefined]);
    expect([at(40).left, at(40).added]).toEqual([58, { seconds: 18, ago: 0 }]);
    expect([at(60).left, at(60).added]).toEqual([63, { seconds: 3, ago: 0 }]);
    expect(at(150).scenes).toEqual([0, 4]);
  });

  it('never goes below nothing', () => {
    expect(runDown(startCountdown(5), 8).left).toBe(0);
  });

  it('reads as a clock, the seconds rounded up, so that 0:00 is the end', () => {
    expect([65, 9.2, 0.4, 0, 600].map(clockFace)).toEqual(['1:05', '0:10', '0:01', '0:00', '10:00']);
  });

  it('warns once at half a minute left and once at ten seconds, as time passes them', () => {
    expect(warningBetween(31, 30)).toBe(30);
    expect(warningBetween(30, 29)).toBeUndefined();
    expect(warningBetween(10.5, 10)).toBe(10);
    // A long picture past both says the more urgent.
    expect(warningBetween(40, 5)).toBe(10);
    expect(warningBetween(60, 45)).toBeUndefined();
  });

  it('comes to half and to a quarter of what the scene began with, once each, and only in a scene long enough to tell them and the warnings apart', () => {
    const begun = beginScene(startCountdown(100), PLAN, 0);
    expect(begun.full).toBe(begun.left);
    const full = 240;
    expect(shareBetween(121, { left: 120, full })).toBe('half');
    expect(shareBetween(120, { left: 119, full })).toBeUndefined();
    expect(shareBetween(61, { left: 60, full })).toBe('quarter');
    // One long picture past both is the nearer of them.
    expect(shareBetween(130, { left: 50, full })).toBe('quarter');
    // A quarter of 140 s is 35 s, about when the warning at 30 comes: neither of them is heard.
    expect(shareBetween(36, { left: 34, full: 140 })).toBeUndefined();
    expect(shareBetween(71, { left: 70, full: 140 })).toBeUndefined();
    // Before any scene has begun.
    expect(shareBetween(71, { left: 0 })).toBeUndefined();
  });
});

describe('a crash', () => {
  const at = (left: number) => ({ left, scenes: [] });
  it('takes its seconds off at once, and is shown for a while, two close together as one', () => {
    const once = loseTime(at(60), 3);
    expect(once).toMatchObject({ left: 57, lost: { seconds: 3, ago: 0 } });
    const later = runDown(once, 1);
    expect(later).toMatchObject({ left: 56, lost: { seconds: 3, ago: 1 } });
    expect(loseTime(later, 3)).toMatchObject({ left: 53, lost: { seconds: 6, ago: 0 } });
    expect(loseTime(runDown(later, 5), 3).lost).toEqual({ seconds: 3, ago: 0 });
  });

  it('never blows a plan by itself: a second is left, or what there was', () => {
    expect(loseTime(at(3.5), 3).left).toBe(1);
    expect(loseTime(at(2), 3).left).toBe(1);
    expect(loseTime(at(0.4), 3).left).toBe(0.4);
  });

  it('gives a scene more time all through: what is left, what it had as it began, and what was added', () => {
    // A scene began with 80 s added to 10 left over, and 30 s have gone: then a minigame of 20 s is placed in it.
    const now = { left: 60, full: 90, added: { seconds: 80, ago: 30 }, scenes: [0] };
    expect(givenMore(now, 20)).toEqual({ left: 80, full: 110, added: { seconds: 100, ago: 30 }, scenes: [0] });
    // Before any scene has begun there is nothing added to say more of.
    expect(givenMore({ left: 30, scenes: [] }, 20)).toEqual({ left: 50, scenes: [] });
  });
});
