import { describe, expect, it } from 'vitest';
import { designsOf, fitFurniture, FURNITURE_KINDS, hasCandles, heightOf, isFlat, sizesOf } from '../src/furnitureFitting';

// Every number here is in grid units (2 m), and half of the metres in docs/FURNITURE.md.
const near = (value: number) => expect.closeTo(value, 6);
const ANY = { width: 5, depth: 5, height: 5 };

describe('the furniture of a chamber', () => {
  it('is of the largest size that a space has room for', () => {
    const size = (width: number) => fitFurniture('Four-poster bed', 'Red', { ...ANY, width })?.width;
    // It is made 1.9 m wide and 1.5 m.
    expect(size(1.2)).toEqual(near(0.95));
    expect(size(0.95)).toEqual(near(0.95));
    expect(size(0.94)).toEqual(near(0.75));
    expect(size(0.74)).toBeUndefined();
  });

  it('is nothing where it is too deep or too high', () => {
    // A wardrobe is 0.62 m deep and 2.1 m high.
    expect(fitFurniture('Wardrobe', 'Carved', { ...ANY, depth: 0.31, height: 1.05 })).toMatchObject({ width: near(0.825), depth: near(0.31), height: near(1.05) });
    expect(fitFurniture('Wardrobe', 'Carved', { ...ANY, depth: 0.3 })).toBeUndefined();
    expect(fitFurniture('Wardrobe', 'Carved', { ...ANY, height: 1.04 })).toBeUndefined();
  });

  it('is lower in some designs: a dresser is 1.95 m with plates, and 1.01 m without', () => {
    expect(heightOf('Dresser', 'With plates')).toEqual(near(0.975));
    expect(heightOf('Dresser', 'With drawers')).toEqual(near(0.505));
  });

  it('has floor to be used from: before all of it, and beside its beds', () => {
    for (const kind of FURNITURE_KINDS) {
      for (const design of designsOf(kind)) {
        const sizes = sizesOf(kind, design);
        expect(sizes.map(({ width }) => width)).toEqual(sizes.map(({ width }) => width).sort((a, b) => b - a));
        for (const { front, sides } of sizes) {
          // The middle of a player, who is 0.5 m wide, can come at least this near.
          if (!isFlat(kind)) expect(front, kind).toBeGreaterThan(0.17);
          if (/bed$/.test(kind) && kind !== 'Day bed') expect(sides, kind).toBeGreaterThanOrEqual(0.25);
        }
      }
    }
  });

  it('has candles on desks, tables for cards and for reading, and some consoles', () => {
    const lit = FURNITURE_KINDS.flatMap((kind) => designsOf(kind).filter((design) => hasCandles(kind, design)).map((design) => `${kind}: ${design}`));
    expect(lit).toEqual(['Desk: Books and candles', 'Desk: Papers', 'Desk: A small globe', 'Console table: Candlesticks', 'Card table: Round', 'Card table: Square', 'Reading table: Open books', 'Reading table: Maps', 'Plain table: Laid for supper', 'Plain table: Scratched for a game', 'Chained book: Open', 'Lock shelf: Locks and a candle', 'Gaoler table: With supper']);
  });
});
