import { describe, expect, it } from 'vitest';
import { fitBrazier, fitFireplace, fitFirePit, fitLongHearth, fitTapestry } from '../src/fitting';

// In grid units (2 m), worked out by hand from the sizes in docs/FURNISHINGS.md.
const near = (value: number) => expect.closeTo(value, 5);

describe('a fireplace', () => {
  it.each([
    // Two sides of 0.22 and frieze units of 0.2, within 0.6 of the wall. The opening is as wide as the units,
    // and 0.25 high with 0.45 of its width, up to 1.05.
    ['an octagon’s wall', { width: 1, height: 1.9 }, { units: 2, width: 0.84, opening: [0.4, 0.43] }],
    ['a tilted square’s wall', { width: 1.707, height: 1.9 }, { units: 2, width: 0.84, opening: [0.4, 0.43] }],
    ['a hall two squares wide', { width: 3.414, height: 3.9 }, { units: 8, width: 2.04, opening: [1.6, 0.97] }],
    ['a great hall', { width: 7, height: 3.9 }, { units: 12, width: 2.84, opening: [2.4, 1.05] }],
  ] as const)('suits %s', (_, wall, { units, width, opening }) => {
    expect(fitFireplace(wall)).toEqual({ units, width: near(width), height: wall.height, opening: { width: near(opening[0]), height: near(opening[1]) } });
  });

  it('keeps its mantel within three quarters of a low wall, and is nothing where it cannot', () => {
    // The mantel is 0.25 above the opening. At 1.2 high it may reach 0.9, so the opening 0.65: 0.4 / 0.45 = 0.888 wide, 4 units.
    expect(fitFireplace({ width: 7, height: 1.2 })?.units).toBe(4);
    expect(fitFireplace({ width: 7, height: 0.9 })).toBeUndefined();
    expect(fitFireplace({ width: 0.8, height: 1.9 })).toBeUndefined();
  });
});

describe('a fire in the floor', () => {
  it('is a ring of whole kerb stones, with 0.6 to pass all round', () => {
    // An octagon leaves 2.174 - 1.2 = 0.974. Stones of 0.2 on a ring, 0.06 of them outside it: 13 make 0.8276 + 0.12.
    expect(fitFirePit({ width: 2.174, length: 2.174 })).toEqual({ stones: 13, width: near(0.947606), length: near(0.947606) });
    expect(fitFirePit({ width: 30, length: 30 })?.stones).toBe(20);
    expect(fitFirePit({ width: 1.467, length: 9 })).toBeUndefined();
  });

  it('is a long hearth of whole middle units', () => {
    // 0.6 wide, with ends of 0.2 and middles of 0.4: in a hall 6.588 long, 5.388 is left.
    expect(fitLongHearth({ width: 2.174, length: 6.588 })).toEqual({ middles: 8, width: 0.6, length: near(3.6) });
    expect(fitLongHearth({ width: 2.174, length: 3.174 })).toEqual({ middles: 3, width: 0.6, length: near(1.6) });
    expect(fitLongHearth({ width: 1.7, length: 9 })).toBeUndefined();
  });

  it('is a brazier of whole bars', () => {
    // 0.4 to pass all round: 1.1 leaves 0.3, whose rim is 0.942 long, with a bar every 0.08 or so.
    expect(fitBrazier({ width: 1.1, length: 3 })).toEqual({ bars: 12, width: near(0.3), length: near(0.3) });
    expect(fitBrazier({ width: 9, length: 9 })).toEqual({ bars: 18, width: 0.45, length: 0.45 });
    expect(fitBrazier({ width: 0.9, length: 9 })).toBeUndefined();
  });
});

describe('a tapestry', () => {
  it('has whole repeats inside its border, below its rod', () => {
    // 0.1 of border and 0.05 of rod at each side; the border and 0.08 of rod and loops above and below.
    expect(fitTapestry({ width: 1, height: 1.9 }, 'Millefleur')).toEqual({ across: 1, up: 4, width: near(0.7), height: near(1.88) });
    expect(fitTapestry({ width: 6.8, height: 3.9 }, 'Heraldic')).toEqual({ across: 16, up: 9, width: near(6.7), height: near(3.88) });
    // Scenes are twice as large.
    expect(fitTapestry({ width: 6.8, height: 3.9 }, 'Hunting scenes')).toEqual({ across: 8, up: 4, width: near(6.7), height: near(3.48) });
    expect(fitTapestry({ width: 1, height: 1.9 }, 'Castle scenes')).toBeUndefined();
  });
});
