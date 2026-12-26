import { describe, expect, it } from 'vitest';
import { pointIndex, type Heightfield } from '../src/terrain/heightfield';
import { findLakes } from '../src/terrain/lakes';
import { generateTerrain, type Terrain } from '../src/terrain/terrain';
import { chooseViewpoint } from '../src/terrain/viewpoint';

/** A square heightfield with spacing 1, from rows of heights written out as the ground looks from above. */
function field(rows: number[][]): Heightfield {
  return { size: rows.length, spacing: 1, heights: Float32Array.from(rows.flat()) };
}

/** Steepest rise over run at a point, measured here from the raw heights by central differences. */
function slopeAt({ size, spacing, heights }: Heightfield, column: number, row: number): number {
  const at = (c: number, r: number) =>
    heights[Math.min(size - 1, Math.max(0, r)) * size + Math.min(size - 1, Math.max(0, c))];
  const dx = (at(column + 1, row) - at(column - 1, row)) / (2 * spacing);
  const dy = (at(column, row + 1) - at(column, row - 1)) / (2 * spacing);
  return Math.hypot(dx, dy);
}

describe('filled lakes, on heightfields built by hand', () => {
  it('fills a hollow exactly to its lowest spill point', () => {
    // The rim is 9 everywhere but for one gap at 4 (top row, middle).
    const ground = field([
      [9, 9, 4, 9, 9],
      [9, 1, 2, 1, 9],
      [9, 2, 0, 2, 9],
      [9, 1, 5, 1, 9],
      [9, 9, 9, 9, 9],
    ]);
    const { lakes, lakeOf } = findLakes(ground, { smallest: 1 });
    expect(lakes).toEqual([{ level: 4, points: 8 }]);
    // The 5 stands out of the water as an island.
    expect(Array.from(lakeOf)).toEqual([
      -1, -1, -1, -1, -1,
      -1, 0, 0, 0, -1,
      -1, 0, 0, 0, -1,
      -1, 0, -1, 0, -1,
      -1, -1, -1, -1, -1,
    ]);
  });

  it('keeps two hollows at their own levels, the upper one spilling into the lower', () => {
    const ground = field([
      [9, 9, 9, 9, 9, 9, 9],
      [9, 2, 2, 7, 1, 1, 9],
      [9, 2, 2, 8, 1, 1, 3],
      [9, 9, 9, 9, 9, 9, 9],
      [9, 9, 9, 9, 9, 9, 9],
      [9, 9, 9, 9, 9, 9, 9],
      [9, 9, 9, 9, 9, 9, 9],
    ]);
    const { lakes } = findLakes(ground, { smallest: 1 });
    expect([...lakes].sort((a, b) => a.level - b.level)).toEqual([
      { level: 3, points: 4 },
      { level: 7, points: 4 },
    ]);
  });

  it('drains a hollow that reaches the edge of the map', () => {
    const ground = field([
      [9, 9, 9, 9],
      [9, 2, 2, 9],
      [9, 2, 1, 9],
      [9, 9, 0, 9],
    ]);
    const { lakes, lakeOf } = findLakes(ground, { smallest: 1 });
    expect(lakes).toEqual([]);
    expect(lakeOf.every((lake) => lake === -1)).toBe(true);
  });

  it('fills a hollow too small for a lake with soil, up to the same level', () => {
    const ground = field([
      [9, 9, 9, 9],
      [9, 2, 3, 6],
      [9, 9, 9, 9],
      [9, 9, 9, 9],
    ]);
    const { lakes } = findLakes(ground, { smallest: 3 });
    expect(lakes).toEqual([]);
    expect(ground.heights[pointIndex(ground, 1, 1)]).toBe(6);
    expect(ground.heights[pointIndex(ground, 2, 1)]).toBe(6);
  });
});

const SEEDS = [1, 2, 3, 77, 4242];
const terrains = new Map<number, Terrain>();
function terrain(seed: number): Terrain {
  if (!terrains.has(seed)) terrains.set(seed, generateTerrain({ seed }));
  return terrains.get(seed)!;
}

describe('the same seed', () => {
  it('gives the same terrain', () => {
    const again = generateTerrain({ seed: 1 });
    expect(again.field.heights).toEqual(terrain(1).field.heights);
    expect(again.lakeOf).toEqual(terrain(1).lakeOf);
    expect(again.trees).toEqual(terrain(1).trees);
    expect(again.site).toEqual(terrain(1).site);
  });

  it('is needed: another seed gives other heights', () => {
    const [a, b] = [terrain(1).field.heights, terrain(2).field.heights];
    let differing = 0;
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 0.5) differing++;
    expect(differing / a.length).toBeGreaterThan(0.8);
  });
});

describe.each(SEEDS)('seed %i', (seed) => {
  it('has only finite heights', () => {
    expect(terrain(seed).field.heights.every(Number.isFinite)).toBe(true);
  });

  it('has lakes that are flat and full', () => {
    const { field: ground, lakeOf, lakes } = terrain(seed);
    const { size, heights } = ground;
    expect(lakes.length).toBeGreaterThan(0);
    const counted = lakes.map(() => 0);
    // The lowest ground beside each lake: were any of it under the lake's level, the lake would run out there.
    const lowestShore = lakes.map(() => Infinity);
    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        const lake = lakeOf[row * size + column];
        if (lake < 0) continue;
        counted[lake]++;
        const onEdge = row === 0 || column === 0 || row === size - 1 || column === size - 1;
        if (onEdge) throw new Error(`lake ${lake} touches the edge of the map`);
        if (heights[row * size + column] >= lakes[lake].level) throw new Error(`lake ${lake} has dry ground marked as water`);
        for (let r = row - 1; r <= row + 1; r++) {
          for (let c = column - 1; c <= column + 1; c++) {
            const beside = lakeOf[r * size + c];
            if (beside === lake) continue;
            if (beside >= 0) throw new Error(`lakes ${lake} and ${beside} touch`);
            lowestShore[lake] = Math.min(lowestShore[lake], heights[r * size + c]);
          }
        }
      }
    }
    expect(counted).toEqual(lakes.map((lake) => lake.points));
    expect(lowestShore).toEqual(lakes.map((lake) => lake.level));
  });

  it('has no hollow left without water', () => {
    const { field: ground, lakeOf } = terrain(seed);
    const { size, heights } = ground;
    // Dry ground always has a way down or along to the edge, so no dry point is lower than all eight around it.
    let pits = 0;
    for (let row = 1; row < size - 1; row++) {
      for (let column = 1; column < size - 1; column++) {
        const i = row * size + column;
        if (lakeOf[i] >= 0) continue;
        const around = [i - size - 1, i - size, i - size + 1, i - 1, i + 1, i + size - 1, i + size, i + size + 1];
        if (around.every((j) => heights[j] > heights[i])) pits++;
      }
    }
    expect(pits).toBe(0);
  });

  it('has snow only above the snow line, and lower on gentle slopes than on steep ones', () => {
    const { field: ground, snow, snowLine } = terrain(seed);
    const { size, heights } = ground;
    let lowest = Infinity;
    let steepest = 0;
    let snowy = 0;
    for (let i = 0; i < snow.length; i++) {
      if (snow[i] === 0) continue;
      snowy++;
      lowest = Math.min(lowest, heights[i]);
      steepest = Math.max(steepest, slopeAt(ground, i % size, Math.floor(i / size)));
      // Every 1 of rise over run lifts the line by 10.
      expect(heights[i]).toBeGreaterThan(snowLine + 10 * slopeAt(ground, i % size, Math.floor(i / size)) - 0.01);
    }
    expect(snowy).toBeGreaterThan(100);
    expect(lowest).toBeGreaterThan(snowLine);
  });

  it('has trees only where trees grow', () => {
    const { field: ground, trees, lakeOf, riverDepth, snow, treeLine, snowLine, site } = terrain(seed);
    const { size, spacing } = ground;
    expect(trees.length).toBeGreaterThan(1000);
    expect(treeLine).toBeLessThan(snowLine);
    const wrong = { water: 0, river: 0, snow: 0, steep: 0, high: 0, site: 0 };
    for (const tree of trees) {
      // All four points around the tree must be fit for it.
      const column = Math.floor(tree.x / spacing + (size - 1) / 2);
      const row = Math.floor(tree.y / spacing + (size - 1) / 2);
      for (const [c, r] of [[column, row], [column + 1, row], [column, row + 1], [column + 1, row + 1]]) {
        const i = r * size + c;
        if (lakeOf[i] >= 0) wrong.water++;
        if (riverDepth[i] > 0) wrong.river++;
        if (snow[i] > 0) wrong.snow++;
        if (slopeAt(ground, c, r) > 0.85) wrong.steep++;
        if (ground.heights[i] > treeLine) wrong.high++;
      }
      if (Math.hypot(tree.x - site.x, tree.y - site.y) < site.radius) wrong.site++;
    }
    expect(wrong).toEqual({ water: 0, river: 0, snow: 0, steep: 0, high: 0, site: 0 });
  });

  it('has a castle site as flat as it says, dry and near the middle', () => {
    const { field: ground, site, lakeOf, riverDepth } = terrain(seed);
    const { size, spacing, heights } = ground;
    let [lowest, highest, wet] = [Infinity, -Infinity, 0];
    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        const x = (column - (size - 1) / 2) * spacing;
        const y = (row - (size - 1) / 2) * spacing;
        if (Math.hypot(x - site.x, y - site.y) > site.radius) continue;
        const i = row * size + column;
        lowest = Math.min(lowest, heights[i]);
        highest = Math.max(highest, heights[i]);
        if (lakeOf[i] >= 0 || riverDepth[i] > 0) wet++;
      }
    }
    expect(site.radius).toBe(24);
    expect(highest - lowest).toBeCloseTo(site.relief, 6);
    expect(site.relief).toBeLessThanOrEqual(1);
    expect(site.height).toBeGreaterThanOrEqual(lowest);
    expect(site.height).toBeLessThanOrEqual(highest);
    expect(wet).toBe(0);
    expect(Math.hypot(site.x, site.y)).toBeLessThanOrEqual(60);
  });

  it('has a first view of the site with no ground in the way', () => {
    const { field: ground, site } = terrain(seed);
    const from = chooseViewpoint(terrain(seed), 135, 44, { x: -1, y: 0 });
    expect(Math.hypot(from.x - site.x, from.y - site.y)).toBeCloseTo(135, 6);
    let lowestGap = Infinity;
    for (let t = 0; t <= 1; t += 0.01) {
      const at = (a: number, b: number) => a + (b - a) * t;
      const column = Math.round(at(site.x, from.x) / ground.spacing + (ground.size - 1) / 2);
      const row = Math.round(at(site.y, from.y) / ground.spacing + (ground.size - 1) / 2);
      if (column < 0 || row < 0 || column >= ground.size || row >= ground.size) continue;
      lowestGap = Math.min(lowestGap, at(site.height + 6, from.height) - ground.heights[row * ground.size + column]);
    }
    expect(lowestGap).toBeGreaterThan(0);
  });
});

describe('the settings', () => {
  const highest = (t: Terrain) => t.field.heights.reduce((a, b) => Math.max(a, b));

  it('make higher or lower mountains', () => {
    expect(highest(generateTerrain({ seed: 1, mountainHeight: 1.5 }))).toBeGreaterThan(highest(terrain(1)) * 1.15);
  });

  it('make more or less lake', () => {
    const water = (t: Terrain) => t.lakes.reduce((sum, lake) => sum + lake.points, 0);
    expect(water(generateTerrain({ seed: 1, lakeDepth: 2 }))).toBeGreaterThan(water(terrain(1)));
    expect(water(generateTerrain({ seed: 1, lakeDepth: 0 }))).toBeLessThan(water(terrain(1)));
  });

  it('move the snow line', () => {
    const snowy = (t: Terrain) => t.snow.reduce((count, amount) => count + (amount > 0 ? 1 : 0), 0);
    expect(snowy(generateTerrain({ seed: 1, snowLine: 30 }))).toBeGreaterThan(snowy(terrain(1)));
  });
});

describe('time', () => {
  it('makes a full map in under 3 seconds', () => {
    generateTerrain({ seed: 5 });
    const start = performance.now();
    generateTerrain({ seed: 6 });
    const taken = performance.now() - start;
    console.log(`one full map: ${taken.toFixed(0)} ms`);
    expect(taken).toBeLessThan(3000);
  });
});
