import { describe, expect, it } from 'vitest';
import {
  fitBanquetTable, fitBookshelf, fitCarpet, fitGreatWindow, fitHighTable, fitLancetRow, fitRoseWindow, fitRow,
} from '../src/fitting';

// Every number here is in grid units (2 m) and worked out by hand from the sizes in docs/FURNISHINGS.md.
const near = (value: number) => expect.closeTo(value, 5);

describe('a row of repeats', () => {
  it('has as many whole repeats as fit between its ends', () => {
    expect(fitRow(5, { ends: 1, unit: 0.5 })).toEqual({ repeats: 8, size: 5 });
    expect(fitRow(5.4, { ends: 1, unit: 0.5 })).toEqual({ repeats: 8, size: 5 });
    expect(fitRow(5.5, { ends: 1, unit: 0.5 })).toEqual({ repeats: 9, size: 5.5 });
  });

  it('counts a repeat that fits exactly, whatever the rounding of the sum', () => {
    // To a computer 0.7 / 0.1 is a hair under 7, and 0.3 - 0.1 a hair under 0.2.
    expect(fitRow(0.7, { ends: 0, unit: 0.1 })?.repeats).toBe(7);
    expect(fitRow(0.3, { ends: 0.1, unit: 0.1 })?.repeats).toBe(2);
  });

  it('is nothing when the fewest do not fit, and stops at the most', () => {
    expect(fitRow(1.4, { ends: 1, unit: 0.5 })).toBeUndefined();
    expect(fitRow(1.4, { ends: 1, unit: 0.5, fewest: 0 })).toEqual({ repeats: 0, size: 1 });
    expect(fitRow(0.9, { ends: 1, unit: 0.5, fewest: 0 })).toBeUndefined();
    expect(fitRow(50, { ends: 1, unit: 0.5, most: 4 })).toEqual({ repeats: 4, size: 3 });
  });
});

describe('a lancet row', () => {
  it.each([
    // A frame of 0.08 and then 0.4 for each light; a frame of 0.16 and then 0.48 for each panel.
    [{ width: 1, height: 1.9 }, { lights: 2, panels: 3, width: 0.88, height: 1.6 }],
    [{ width: 1.707, height: 1.9 }, { lights: 4, panels: 3, width: 1.68, height: 1.6 }],
    [{ width: 6.83, height: 3.9 }, { lights: 16, panels: 7, width: 6.48, height: 3.52 }],
  ])('for a wall %o', (wall, { lights, panels, width, height }) => {
    expect(fitLancetRow(wall)).toEqual({ lights, panels, width: near(width), height: near(height) });
  });

  it('is nothing on a wall too small for one light', () => {
    expect(fitLancetRow({ width: 0.4, height: 2 })).toBeUndefined();
    expect(fitLancetRow({ width: 2, height: 1 })).toBeUndefined();
  });
});

describe('a great window', () => {
  it('has as many lights as the width allows, if the height leaves room for its head', () => {
    // Two lights: 2 × 0.5 + 2 × 0.12 wide. Height: a sill of 0.12, one panel of 0.63 less the 0.363731 of the
    // light's own head, and the arch: sqrt(1.12² - 0.5²) = 1.002198.
    expect(fitGreatWindow({ width: 1.707, height: 1.9 })).toEqual({ lights: 2, panels: 1, width: near(1.24), height: near(1.388467) });
    // Three lights would fit across, but the arch over them rises too high for 1.4.
    expect(fitGreatWindow({ width: 1.8, height: 1.4 })?.lights).toBe(2);
    // Eight lights: the arch is sqrt(4.12² - 2²) = 3.602; with 4 panels 0.12 + 2.156269 + 3.602 = 5.878.
    expect(fitGreatWindow({ width: 4.4, height: 6 })).toEqual({ lights: 8, panels: 4, width: near(4.24), height: near(5.878268) });
  });

  it('has at most 12 lights, however wide the wall', () => {
    expect(fitGreatWindow({ width: 40, height: 40 })?.lights).toBe(12);
  });

  it('is nothing on a wall too small for two lights', () => {
    expect(fitGreatWindow({ width: 1.2, height: 4 })).toBeUndefined();
    expect(fitGreatWindow({ width: 4, height: 1.3 })).toBeUndefined();
  });
});

describe('a rose window', () => {
  it.each([
    [{ width: 1, height: 1.9 }, { petals: 8, rings: 1, diameter: 1 }],
    [{ width: 3, height: 2 }, { petals: 12, rings: 2, diameter: 2 }],
    [{ width: 4, height: 5 }, { petals: 24, rings: 3, diameter: 4 }],
    [{ width: 9, height: 9 }, { petals: 32, rings: 3, diameter: 6 }],
  ])('for a wall %o', (wall, { petals, rings, diameter }) => {
    expect(fitRoseWindow(wall)).toEqual({ petals, rings, width: diameter, height: diameter });
  });

  it('is nothing on a wall under 0.6', () => {
    expect(fitRoseWindow({ width: 0.5, height: 3 })).toBeUndefined();
  });
});

describe('a carpet', () => {
  it('has whole repeats of its field each way, inside its border', () => {
    // A rug's border is 0.15 all round and its field unit 0.4.
    expect(fitCarpet({ width: 2, length: 3 })).toEqual({ kind: 'Large rug', across: 4, along: 6, width: near(1.9), length: near(2.7) });
    // A runner is one field unit wide, with a border of 0.1.
    expect(fitCarpet({ width: 0.9, length: 7 }, 'Runner')).toEqual({ kind: 'Runner', across: 1, along: 17, width: near(0.6), length: near(7) });
    expect(fitCarpet({ width: 5, length: 7 }, 'Runner')?.across).toBe(1);
  });

  it('is nothing on a floor too small for one repeat', () => {
    expect(fitCarpet({ width: 0.6, length: 3 })).toBeUndefined();
    expect(fitCarpet({ width: 0.5, length: 3 }, 'Runner')).toBeUndefined();
  });
});

describe('a banquet table', () => {
  it('leaves 0.4 to walk in at each end, and room for its benches at each side', () => {
    // Two ends of 0.3 and middle units of 0.6. Inside a wall 0.12 thick on each side an octagon is 2.174 across,
    // one tilted square 1.467, and a hall of four in a row 6.588.
    expect(fitBanquetTable({ width: 2.174, length: 2.174 })).toEqual({ kind: 'Trestle table', middles: 1, width: 0.4, length: near(1.2) });
    expect(fitBanquetTable({ width: 1.467, length: 1.467 })).toEqual({ kind: 'Trestle table', middles: 0, width: 0.4, length: near(0.6) });
    expect(fitBanquetTable({ width: 2.174, length: 6.588 }, 'Feasting table')).toEqual({ kind: 'Feasting table', middles: 8, width: 0.65, length: near(5.4) });
  });

  it.each([
    // The table of rooms in docs/FURNISHINGS.md: what is clear inside, and the length of each kind.
    ['a tilted square', 1.467, 1.467, 0.6, undefined],
    ['an octagon', 2.174, 2.174, 1.2, 1.2],
    ['a hall of 2 tilted squares', 1.467, 3.174, 1.8, undefined],
    ['a hall of 4 tilted squares', 1.467, 6.588, 5.4, undefined],
    ['a hall of 2 octagons', 2.174, 4.588, 3.6, 3.6],
  ])('suits %s', (_, width, length, trestle, feasting) => {
    const long = (kind: 'Trestle table' | 'Feasting table') => fitBanquetTable({ width, length }, kind)?.length;
    expect(long('Trestle table')).toBeCloseTo(trestle);
    if (feasting) expect(long('Feasting table')).toBeCloseTo(feasting);
    else expect(long('Feasting table')).toBeUndefined();
  });

  it('is nothing in a room too narrow to sit at it, or too short', () => {
    // A trestle table with room to sit and climb in takes 0.4 + 2 × 0.45.
    expect(fitBanquetTable({ width: 1.29, length: 5 })).toBeUndefined();
    expect(fitBanquetTable({ width: 1.3, length: 5 })?.middles).toBe(6);
    expect(fitBanquetTable({ width: 3, length: 1.3 })).toBeUndefined();
  });

  it('on a dais is 0.3 shorter at each end than the dais', () => {
    // The dais is 1.4 deep. 5 wide: a table of 2 × 0.3 + 6 × 0.6 = 4.2, on a dais of 4.8.
    expect(fitHighTable({ width: 5, length: 3 })).toEqual({ middles: 6, table: near(4.2), width: near(4.8), length: 1.4 });
    expect(fitHighTable({ width: 5, length: 1.3 })).toBeUndefined();
    expect(fitHighTable({ width: 1.1, length: 3 })).toBeUndefined();
  });
});

describe('a bookshelf', () => {
  it('has whole bays of 0.6 and whole shelves of 0.2', () => {
    expect(fitBookshelf({ width: 2, height: 1.9 })).toEqual({ bays: 3, shelves: 9, width: near(1.8), height: near(1.8) });
    expect(fitBookshelf({ width: 0.5, height: 1.9 })).toBeUndefined();
  });
});
