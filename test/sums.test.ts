// The small sums that many parts use (#267), worked out by hand.
import { describe, expect, it } from 'vitest';
import { clamp, ease, turnTo } from '../src/sums';
import { ease as craneEase } from '../src/minigames/crane';

describe('the small sums', () => {
  it('holds a value between 0 and 1, or the bounds it is told', () => {
    expect([clamp(-1), clamp(0.3), clamp(2)]).toEqual([0, 0.3, 1]);
    expect([clamp(5, 0, 3), clamp(-5, -2, 2), clamp(1, 0, 3)]).toEqual([3, -2, 1]);
  });

  it('eases from 0 to 1 smoothly, and is still before and after: 3k² - 2k³', () => {
    expect([ease(-1), ease(0), ease(0.25), ease(0.5), ease(1), ease(2)]).toEqual([0, 0, 0.15625, 0.5, 1, 1]);
    expect(craneEase).toBe(ease);
  });

  it('turns the least way round, from -π to π', () => {
    expect(turnTo(0, Math.PI / 2)).toBeCloseTo(Math.PI / 2, 12);
    // From 3 to -3 is 6 back, or 2π - 6 forward.
    expect(turnTo(3, -3)).toBeCloseTo(2 * Math.PI - 6, 12);
    expect(turnTo(-3, 3)).toBeCloseTo(6 - 2 * Math.PI, 12);
  });
});
