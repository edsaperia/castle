import { describe, expect, it } from 'vitest';
import { crack, CRACKLE_RATE, pouring } from '../src/vr/crackle';

const loudness = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);

describe('the lightning\'s sounds', () => {
  it('crackle all the while that it pours in, and are never cut off at their peaks', () => {
    const samples = pouring(3);
    for (let half = 0; half < 5; half++) expect(loudness(samples.slice(half * CRACKLE_RATE / 2, (half + 1) * CRACKLE_RATE / 2))).toBeGreaterThan(0.05);
    expect(Math.max(...samples.map(Math.abs))).toBeLessThan(1);
  });
  it('crack at once when a bolt is let go', () => {
    const samples = crack();
    expect(loudness(samples.slice(0, CRACKLE_RATE / 10))).toBeGreaterThan(2 * loudness(samples.slice(CRACKLE_RATE / 2)));
  });
});
