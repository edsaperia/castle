import { describe, expect, it } from 'vitest';
import { GROUNDS_MAP, groundsMap, inside, isKept, layGrounds, mownAt, PATH_WIDTH, type Lawnable } from '../src/castle/grounds';

/** Level land with a castle 40 across in its middle and nothing else. */
const field = (more: Partial<Lawnable> = {}): Lawnable => ({
  heightAt: () => 0, isClear: (u, v) => Math.max(Math.abs(u), Math.abs(v)) > 21, fromRoad: () => Infinity, trees: [], ...more,
});
const lay = (land: Lawnable, roll = 0.5) => layGrounds(land, [0, 0], () => roll).plots;

describe('the grounds', () => {
  it('lie all round a castle on level land, clear of it, in plots that touch only along their paths', () => {
    const plots = lay(field());
    expect(plots.length).toBeGreaterThan(20);
    for (const quarter of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) expect(plots.some(({ at }) => at[0] * quarter[0] > 0 && at[1] * quarter[1] > 0)).toBe(true);
    for (const { at, half } of plots) {
      expect(Math.max(Math.abs(at[0]) - half[0], Math.abs(at[1]) - half[1])).toBeGreaterThan(21);
      for (const other of plots) {
        if (other.at === at) continue;
        const gap = Math.max(Math.abs(other.at[0] - at[0]) - half[0] - other.half[0], Math.abs(other.at[1] - at[1]) - half[1] - other.half[1]);
        expect(gap).toBeGreaterThan(PATH_WIDTH - 1e-9);
      }
    }
  });

  it('leave out what is steep, wet or wooded', () => {
    // It falls 1 in 4 to the right of 24; there is water beyond 24 to the left; and a wood behind.
    const wood = Array.from({ length: 900 }, (_, i): [number, number] => [(i % 60) * 1.6 - 48, -24 - Math.floor(i / 60) * 1.6]);
    const plots = lay(field({
      heightAt: (u) => -Math.max(0, u - 24) * 0.25, trees: wood,
      isClear: (u, v) => Math.max(Math.abs(u), Math.abs(v)) > 21 && u > -24,
    }));
    expect(plots.length).toBeGreaterThan(3);
    for (const { at, half } of plots) {
      expect(at[0] + half[0]).toBeLessThan(24.7);
      expect(at[0] - half[0]).toBeGreaterThan(-24);
      expect(at[1]).toBeGreaterThan(21);
    }
    expect(lay(field({ heightAt: (u, v) => (u + v) * 0.3 }))).toEqual([]);
  });

  it('keep what is to be planted off the road, and let it run over lawn', () => {
    const plots = lay(field({ fromRoad: (u, v) => (v > 0 ? Math.abs(u - 1) : Infinity) }), 0.6);
    const crossed = plots.filter(({ isCrossed }) => isCrossed);
    expect(crossed.length).toBeGreaterThan(2);
    for (const { kind, beds } of crossed) expect([kind, beds]).toEqual(['lawn', []]);
    for (const { at, half, isCrossed } of plots) if (!isCrossed && at[1] > 0) expect(Math.abs(at[0] - 1) - half[0]).toBeGreaterThan(0.95);
  });

  it('have one maze at most, over four plots, and beds inside their plots', () => {
    const plots = lay(field(), 0.6);
    expect(plots.filter(({ kind }) => kind === 'maze').map(({ half }) => half[0] * 2)).toEqual([expect.closeTo(11.2, 9)]);
    const planted = plots.filter(({ kind }) => kind === 'beds');
    expect(planted.length).toBeGreaterThan(5);
    for (const { at, half, beds } of planted) {
      expect(beds).toHaveLength(4);
      for (const bed of beds) for (const axis of [0, 1]) expect(Math.abs(bed.at[axis] - at[axis]) + bed.half[axis]).toBeLessThan(half[axis] - 0.4);
    }
    expect(new Set(lay(field(), 0.9).map(({ kind }) => kind))).toEqual(new Set(['maze', 'knot garden']));
  });

  it('say which paths run round each plot, and that no wild grass grows on any of it', () => {
    const plots = lay(field());
    for (const { at: [u, v], half: [a, b], paths } of plots) {
      expect(paths.map((path) => inside(path, ...([[u - a - 0.4, v], [u + a + 0.4, v], [u, v - b - 0.4], [u, v + b + 0.4]][paths.indexOf(path)] as [number, number])))).toEqual(Array(4).fill(expect.closeTo(0.4, 9)));
      expect(isKept({ plots, lawn: new Uint8Array(95 * 95), middle: [0, 0] }, u, v)).toBe(true);
      expect(isKept({ plots, lawn: new Uint8Array(95 * 95), middle: [0, 0] }, u + a + 0.4, v)).toBe(true);
    }
    expect(isKept({ plots, lawn: new Uint8Array(95 * 95), middle: [0, 0] }, 0, 0)).toBe(false);
  });

  it('are mown all round, but for steep, wooded and unclear land', () => {
    // A wood to the right of 30, a bank of 1 in 2 beyond 30 the other way.
    const wood = Array.from({ length: 400 }, (_, i): [number, number] => [31 + (i % 10) * 1.6, -32 + Math.floor(i / 10) * 1.6]);
    const grounds = layGrounds(field({ trees: wood, heightAt: (u) => -Math.max(0, -30 - u) * 0.5 }), [0, 0], () => 0.5);
    expect([[26, 0], [-26, 0], [0, 30], [0, -30], [10, 40]].map(([u, v]) => mownAt(grounds, u, v))).toEqual([1, 1, 1, 1, 1]);
    // In the castle, the wood and the bank, and beyond the grounds.
    expect([[0, 0], [18, 0], [36, 0], [-36, 0], [0, 49], [60, 0]].map(([u, v]) => mownAt(grounds, u, v))).toEqual([0, 0, 0, 0, 0, 0]);
    expect([isKept(grounds, 10, 40), isKept(grounds, 36, 0)]).toEqual([true, false]);
    // One tree by itself stands in the lawn, and so would two.
    expect(mownAt(layGrounds(field({ trees: [[0, 30], [1, 30]] }), [0, 0], () => 0.5), 0, 31)).toBe(1);
    // A scrap of 7 by 7 is no lawn.
    expect(Math.max(...layGrounds(field({ isClear: (u, v) => Math.abs(u) < 3.5 && Math.abs(v - 30) < 3.5 }), [0, 0], () => 0.5).lawn)).toBe(0);
  });

  it('are drawn from a map that says how far inside a lawn, a path and a bed each place is', () => {
    const { size, across } = GROUNDS_MAP;
    const plot = { at: [10, 20] as const, half: [2.6, 2.6] as const, kind: 'knot garden' as const, isCrossed: false, beds: [{ at: [10, 20] as const, half: [1, 1] as const }], paths: [] as never };
    const pixels = groundsMap({ plots: [plot], lawn: new Uint8Array(95 * 95), middle: [4, 0] });
    const at = (u: number, v: number) => {
      const [column, row] = [u - 4, v].map((value) => Math.floor((value / across + 0.5) * size));
      return [0, 1, 2].map((channel) => (pixels[(row * size + column) * 4 + channel] / 255 - 0.5) * 4);
    };
    // One map's dot is a quarter of a unit across.
    const middle = at(10, 20);
    expect(middle[0]).toBeCloseTo(2, 1);
    expect(middle[2]).toBeGreaterThan(0.8);
    const path = at(10, 23);
    expect(path[0]).toBeLessThan(-0.2);
    expect(path[1]).toBeGreaterThan(0.2);
    expect(at(30, 30)).toEqual([-2, -2, -2]);
  });
});
