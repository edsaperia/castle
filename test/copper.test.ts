import { describe, expect, it } from 'vitest';
import { worn } from '../src/materials/copper';
import { tilingSurface } from '../src/materials/library';

describe('copper', () => {
  const { colour, glow, width, height } = tilingSurface('Copper', 1);
  /** The mean red, green and blue along the picture where something is so worn. */
  const at = (wear: number, pixels = colour) => {
    const row = Math.floor(worn(wear) * height);
    return [0, 1, 2].map((k) => Array.from({ length: width }, (_, x) => pixels[(row * width + x) * 4 + k]).reduce((sum, value) => sum + value, 0) / width);
  };

  it('is warm where it is dry: redder than it is green, and greener than it is blue', () => {
    for (const wear of [0.03, 0.2, 0.4]) {
      const [r, g, b] = at(wear);
      expect(r, `at ${wear}`).toBeGreaterThan(g * 1.3);
      expect(g, `at ${wear}`).toBeGreaterThan(b);
    }
  });

  it('is green where water has been', () => {
    const [r, g, b] = at(0.95);
    expect(g).toBeGreaterThan(r * 1.2);
    expect(g).toBeGreaterThan(b);
  });

  it('is brightest along its polished edge, which is still seen in the dark', () => {
    const light = (wear: number, pixels = colour) => at(wear, pixels).reduce((sum, value) => sum + value, 0);
    expect(light(0.03)).toBeGreaterThan(light(0.2));
    expect(light(0.2)).toBeGreaterThan(light(0.45));
    expect(light(0, glow)).toBeGreaterThan(40);
    expect(light(0.4, glow)).toBeLessThan(2);
  });
});
