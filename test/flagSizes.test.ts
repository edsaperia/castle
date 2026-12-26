import { describe, expect, it } from 'vitest';
import { fitBanner, fitFlag, fitPennant, fitStreamers, pennantHeight } from '../src/fitting';
import { createSky } from '../src/sky/sky';
import { WEATHERS } from '../src/sky/settings';

// Every number here is in grid units (2 m) and worked out by hand from the sizes in docs/FLAGS.md.
const near = (value: number) => expect.closeTo(value, 6);

describe('a hanging banner', () => {
  // A square head and a square tail, whole squares between them, and 0.06 of rod above.
  it('has as many whole middles as fit between its head and its tail', () => {
    // 0.6 wide: 0.06 + 2 × 0.6 = 1.26 with no middle, and 0.6 more for each.
    expect(fitBanner({ width: 0.7, height: 2 })).toEqual({ width: 0.6, middles: 1, height: near(1.86) });
    expect(fitBanner({ width: 0.7, height: 1.3 })).toEqual({ width: 0.6, middles: 0, height: near(1.26) });
    // Two storeys, 4, and 0.8 wide: 0.06 + 1.6 = 1.66, and 2 more of 0.8 are 3.26; a third is 4.06, too many.
    expect(fitBanner({ width: 0.8, height: 4 })).toEqual({ width: 0.8, middles: 2, height: near(3.26) });
    // Three storeys, 6, and 1 wide: 0.06 + 2 = 2.06, and 3 more are 5.06.
    expect(fitBanner({ width: 1.1, height: 6 })).toEqual({ width: 1, middles: 3, height: near(5.06) });
  });

  it('is narrower where the wall is too low for a wide one', () => {
    // 1.2 wide would need 2.46, 1 wide 2.06, and 0.8 wide 1.66.
    expect(fitBanner({ width: 1.5, height: 1.7 })).toEqual({ width: 0.8, middles: 0, height: near(1.66) });
  });

  it('is nothing where the smallest, 0.4 by 0.86, does not fit', () => {
    expect(fitBanner({ width: 0.39, height: 5 })).toBeUndefined();
    expect(fitBanner({ width: 2, height: 0.85 })).toBeUndefined();
    expect(fitBanner({ width: 0.4, height: 0.86 })).toEqual({ width: 0.4, middles: 0, height: near(0.86) });
  });
});

describe('a flag', () => {
  it('is half as long again as it is high, and at most two fifths of its pole, so that it clears the ground when limp', () => {
    // As long as the space: 1.5 long and 1 high, on a pole of 3.
    expect(fitFlag({ width: 1.5, height: 3 })).toEqual({ width: 1.5, height: 1, pole: 3 });
    // Held back by a pole of 1.2: two fifths of it is 0.48, so 0.72 long.
    expect(fitFlag({ width: 5, height: 1.2 })).toEqual({ width: near(0.72), height: near(0.48), pole: 1.2 });
    expect(fitFlag({ width: 0.2, height: 3 })).toBeUndefined();
  });
});

describe('a pennant', () => {
  it('is 0.16 as high as it is long, and hangs clear of the foot of its pole when limp', () => {
    expect(fitPennant({ width: 2, height: 5 })).toEqual({ width: 2, height: near(0.32), pole: 5 });
    // A pole of 1.1 carries 1.
    expect(fitPennant({ width: 2, height: 1.1 })).toEqual({ width: near(1), height: near(0.16), pole: 1.1 });
    expect(fitPennant({ width: 0.3, height: 5 })).toBeUndefined();
  });

  it('tapers evenly from its pole to an eighth of its height', () => {
    expect(pennantHeight(0.4, 0)).toBeCloseTo(0.4, 9);
    // Half way: the middle of 0.4 and 0.05.
    expect(pennantHeight(0.4, 0.5)).toBeCloseTo(0.225, 9);
    expect(pennantHeight(0.4, 1)).toBeCloseTo(0.05, 9);
  });
});

describe('streamers', () => {
  it('are as many pennants as fit a row, half a unit from the end of one to the next pole', () => {
    // Each 1 long on a pole of 1.5. In 6: four and three gaps are 5.5, and a fifth would be 7.
    expect(fitStreamers({ width: 6, height: 1.5 })).toEqual({ width: 1, height: near(0.16), pole: 1.5, repeats: 4, row: near(5.5) });
    expect(fitStreamers({ width: 0.9, height: 1.5 })).toBeUndefined();
  });
});

describe('the wind', () => {
  const windIn = (weather: (typeof WEATHERS)[number]) => createSky({ hour: 12, season: 'winter', weather }).wind;
  it('is all but still in mist, and strongest in a storm', () => {
    expect(windIn('mist')).toBeLessThanOrEqual(0.05);
    expect(windIn('storm')).toBe(1);
    for (const weather of WEATHERS) if (weather !== 'storm') expect(windIn(weather), weather).toBeLessThan(0.75);
    expect(windIn('rain')).toBeGreaterThan(windIn('clear'));
    expect(windIn('clear')).toBeGreaterThan(windIn('hazy'));
  });
});
