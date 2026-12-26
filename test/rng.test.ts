import { describe, expect, it } from 'vitest';
import { createRng } from '../src/rng';

const take = (seed: number, count: number) => {
  const rng = createRng(seed);
  return Array.from({ length: count }, () => rng());
};

describe('the seeded random generator', () => {
  it('gives the same sequence for the same seed', () => {
    expect(take(42, 100)).toEqual(take(42, 100));
  });

  it('gives a different sequence for a different seed', () => {
    expect(take(42, 100)).not.toEqual(take(43, 100));
  });

  it('keeps two generators apart when their calls are interleaved', () => {
    const [a, b] = [createRng(1), createRng(2)];
    const interleaved = Array.from({ length: 20 }, () => [a(), b()]);
    expect(interleaved.map(([x]) => x)).toEqual(take(1, 20));
    expect(interleaved.map(([, y]) => y)).toEqual(take(2, 20));
  });

  it('stays in [0, 1) and fills it evenly', () => {
    const tenths = new Array<number>(10).fill(0);
    for (const x of take(7, 10000)) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      tenths[Math.floor(x * 10)]++;
    }
    for (const count of tenths) {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    }
  });
});
