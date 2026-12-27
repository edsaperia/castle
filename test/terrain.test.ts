import { describe, expect, it } from 'vitest';
import type { SiteKind } from '../src/recipe/recipe';
import { pointIndex, positionOf, type Heightfield } from '../src/terrain/heightfield';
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

describe('the sea, on heightfields built by hand', () => {
  // The sea is at 5. It comes in at the 1 on the left edge, and the pass of 4 lets it on into the hollow of 2.
  // The 3 lies lower than the sea too, but behind ground of 8 and 7: it is a lake, and stands at 7.
  const coastline = () => ({
    ...field([
      [9, 9, 9, 9, 9, 9, 9],
      [1, 4, 2, 9, 8, 9, 9],
      [9, 9, 9, 7, 3, 8, 9],
      [9, 9, 9, 9, 9, 9, 9],
      [9, 9, 9, 9, 9, 9, 6],
      [9, 9, 9, 9, 9, 9, 9],
      [9, 9, 9, 9, 9, 9, 9],
    ]),
    seaLevel: 5,
  });

  it('floods what it can reach from the edge, and leaves a low hollow inland to its own lake', () => {
    const { lakes, lakeOf } = findLakes(coastline(), { smallest: 1 });
    expect([...lakes].sort((a, b) => a.level - b.level)).toEqual([
      { level: 5, points: 3, isSea: true },
      { level: 7, points: 1 },
    ]);
    const sea = lakes.findIndex((lake) => lake.isSea);
    expect([7, 8, 9].map((i) => lakeOf[i])).toEqual([sea, sea, sea]);
  });

  it('is where all water runs: a hollow at the edge inland is filled with soil, up to where it would spill', () => {
    const ground = coastline();
    findLakes(ground, { smallest: 1 });
    expect(ground.heights[pointIndex(ground, 6, 4)]).toBe(9);
  });

  it('is one sea, though it comes in at two places', () => {
    const ground = { ...field([[1, 9, 9, 9], [9, 9, 9, 9], [9, 9, 9, 9], [9, 9, 2, 2]]), seaLevel: 5 };
    expect(findLakes(ground, { smallest: 1 }).lakes).toEqual([{ level: 5, points: 3, isSea: true }]);
  });
});

const SEEDS = [1, 2, 3, 77, 4242];
const SITE_KINDS: SiteKind[] = ['valley', 'crag', 'coast', 'river', 'gorge'];
const CASES = SITE_KINDS.flatMap((siteKind) => SEEDS.map((seed) => [siteKind, seed] as const));
const terrains = new Map<string, Terrain>();
function terrain(seed: number, siteKind: SiteKind = 'valley'): Terrain {
  const name = `${siteKind} ${seed}`;
  if (!terrains.has(name)) terrains.set(name, generateTerrain({ seed, siteKind }));
  return terrains.get(name)!;
}

/** How far a place is outside the site's channel; less than 0 inside it, and Infinity where there is none. */
function besideChannel({ x, y, channel }: Terrain['site'], px: number, py: number): number {
  if (!channel) return Infinity;
  const [dx, dy] = [Math.cos(channel.angle), Math.sin(channel.angle)];
  return Math.abs((px - x) * dy - (py - y) * dx) - channel.halfWidth;
}

describe('the site kinds from before there were rivers and gorges', () => {
  // Recorded from the generator as it was then (commit e18ebd1, PR #29): the heights, lakes, rivers, trees and site.
  it.each([
    ['valley', 1, '5e5785b36e397e94'],
    ['valley', 2, 'f9370568d67fc001'],
    ['valley', 3, '70a454cba724e939'],
    ['valley', 77, '55f49e297f33c9b4'],
    ['valley', 4242, 'c8ac5185d459a75a'],
    ['crag', 1, '2acab136811bcec6'],
    ['crag', 2, '0c332fb2c09ec6c8'],
    ['crag', 3, '6049330a270add43'],
    ['crag', 77, 'a7ba92fb153ddc62'],
    ['crag', 4242, '9020a1c7c6774910'],
    ['coast', 1, 'b0d5287310621c23'],
    ['coast', 2, '6d92fdd4e04b6672'],
    ['coast', 3, '9bf63c8d0d095a0c'],
    ['coast', 77, 'ce74b61c3a08d7dc'],
    ['coast', 4242, 'edeceb487603c569'],
  ] as const)('still give the same land: %s, seed %i', async (siteKind, seed, expected) => {
    const { field: { heights }, lakeOf, riverDepth, trees, site } = terrain(seed, siteKind);
    const parts = [heights, lakeOf, riverDepth].map((values) => new Uint8Array(values.buffer as ArrayBuffer));
    const all = new Uint8Array(await new Blob([...parts, JSON.stringify([trees, site])]).arrayBuffer());
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', all));
    expect([...bytes.slice(0, 8)].map((byte) => byte.toString(16).padStart(2, '0')).join('')).toBe(expected);
  });
});

describe('the same seed', () => {
  it('gives the same terrain', () => {
    const again = generateTerrain({ seed: 1 });
    expect(again.field.heights).toEqual(terrain(1).field.heights);
    expect(again.lakeOf).toEqual(terrain(1).lakeOf);
    expect(again.trees).toEqual(terrain(1).trees);
    expect(again.site).toEqual(terrain(1).site);
  });

  it.each(['crag', 'coast', 'river', 'gorge'] as const)('gives the same terrain for the same site kind: %s', (siteKind) => {
    const [once, again] = [terrain(1, siteKind), generateTerrain({ seed: 1, siteKind })];
    expect(again.field.heights).toEqual(once.field.heights);
    expect(again.lakeOf).toEqual(once.lakeOf);
    expect(again.trees).toEqual(once.trees);
    expect(again.site).toEqual(once.site);
    expect(again.distantHills).toEqual(once.distantHills);
  });

  it('is needed: another seed gives other heights', () => {
    const [a, b] = [terrain(1).field.heights, terrain(2).field.heights];
    let differing = 0;
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 0.5) differing++;
    expect(differing / a.length).toBeGreaterThan(0.8);
  });
});

describe.each(CASES)('%s, seed %i', (siteKind, seed) => {
  it('has only finite heights', () => {
    expect(terrain(seed, siteKind).field.heights.every(Number.isFinite)).toBe(true);
  });

  it('has lakes that are flat and full, and all but the sea inland', () => {
    const { field: ground, lakeOf, lakes } = terrain(seed, siteKind);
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
        if (heights[row * size + column] >= lakes[lake].level) throw new Error(`lake ${lake} has dry ground marked as water`);
        if (lakes[lake].isSea) continue;
        if (onEdge) throw new Error(`lake ${lake} touches the edge of the map`);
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
    expect(lowestShore).toEqual(lakes.map((lake) => (lake.isSea ? Infinity : lake.level)));
  });

  it('has rivers that all reach a lake or the sea; with no sea, they may run on over the edge of the map', () => {
    const { field: { size, heights }, lakeOf, lakes, riverDepth } = terrain(seed, siteKind);
    const seen = new Uint8Array(heights.length);
    const hasSea = lakes.some((lake) => lake.isSea);
    let [rivers, stranded] = [0, 0];
    for (let first = 0; first < heights.length; first++) {
      if (riverDepth[first] === 0 || seen[first]) continue;
      const river = [first];
      seen[first] = 1;
      let lowest = first;
      // It must run into water beside it, and at its lower end: no river is over 1.05 deep, and small hollows in its
      // bed are filled, so the bed there is at most that much above its lowest.
      const ends = (i: number) => {
        if (heights[i] > heights[lowest] + 1.05) return false;
        const [column, row] = [i % size, Math.floor(i / size)];
        // Beds are cut as far as the last point before the edge.
        if (!hasSea && Math.min(column, row, size - 1 - column, size - 1 - row) <= 1) return true;
        for (let r = Math.max(0, row - 1); r <= Math.min(size - 1, row + 1); r++) {
          for (let c = Math.max(0, column - 1); c <= Math.min(size - 1, column + 1); c++) if (lakeOf[r * size + c] >= 0) return true;
        }
        return false;
      };
      for (let k = 0; k < river.length; k++) {
        const [column, row] = [river[k] % size, Math.floor(river[k] / size)];
        if (heights[river[k]] < heights[lowest]) lowest = river[k];
        for (let r = Math.max(0, row - 1); r <= Math.min(size - 1, row + 1); r++) {
          for (let c = Math.max(0, column - 1); c <= Math.min(size - 1, column + 1); c++) {
            const next = r * size + c;
            if (riverDepth[next] === 0 || seen[next]) continue;
            seen[next] = 1;
            river.push(next);
          }
        }
      }
      rivers++;
      if (!river.some(ends)) stranded++;
    }
    expect(rivers).toBeGreaterThan(3);
    expect(stranded).toBe(0);
  });

  it('has distant hills that lie wholly beyond the map, and join its edge without a gap', () => {
    const { field: { size, spacing, heights }, distantHills: { points, triangles } } = terrain(seed, siteKind);
    // The map is 400 across.
    const beyond = (i: number) => Math.max(Math.abs(points[i * 3]), Math.abs(points[i * 3 + 1])) - 200;
    let [inside, onEdge, unlike] = [0, 0, 0];
    for (let i = 0; i < points.length / 3; i++) {
      if (beyond(i) < 0) inside++;
      if (beyond(i) !== 0) continue;
      onEdge++;
      const [column, row] = [points[i * 3] / spacing + 160, points[i * 3 + 1] / spacing + 160];
      if (points[i * 3 + 2] !== heights[row * size + column]) unlike++;
    }
    expect({ inside, onEdge, unlike }).toEqual({ inside: 0, onEdge: 1280, unlike: 0 });

    // Seen from above, the triangles all face up, and together they fill the square ring from 400 to 4000 across
    // exactly. So none lies over the map or over another, and there is no hole.
    let [area, turned] = [0, 0];
    for (let t = 0; t < triangles.length; t += 3) {
      const [a, b, c] = [triangles[t] * 3, triangles[t + 1] * 3, triangles[t + 2] * 3];
      const twice = (points[b] - points[a]) * (points[c + 1] - points[a + 1]) - (points[b + 1] - points[a + 1]) * (points[c] - points[a]);
      if (twice <= 0) turned++;
      area += twice / 2;
    }
    expect(turned).toBe(0);
    expect(Math.abs(area / (4000 * 4000 - 400 * 400) - 1)).toBeLessThan(1e-6);
    // Few enough for a phone: the map's own ground has 204,800.
    expect(triangles.length / 3).toBeLessThan(12_000);
  });

  it('has no hollow left without water', () => {
    const { field: ground, lakeOf } = terrain(seed, siteKind);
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
    const { field: ground, snow, snowLine } = terrain(seed, siteKind);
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
    const { field: ground, trees, lakeOf, riverDepth, snow, treeLine, snowLine, site } = terrain(seed, siteKind);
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
    const { field: ground, site, lakeOf, riverDepth } = terrain(seed, siteKind);
    const { size, spacing, heights } = ground;
    let [lowest, highest, wet] = [Infinity, -Infinity, 0];
    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        const x = (column - (size - 1) / 2) * spacing;
        const y = (row - (size - 1) / 2) * spacing;
        if (Math.hypot(x - site.x, y - site.y) > site.radius) continue;
        // What runs through the middle of a site is measured below.
        if (besideChannel(site, x, y) < 1.25) continue;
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
    expect(Math.max(Math.abs(site.x), Math.abs(site.y)) + site.radius).toBeLessThan(200);
  });

  it('has a first view of the site with no ground in the way', () => {
    const { field: ground, site } = terrain(seed, siteKind);
    const [distance, above] = { valley: [135, 44], crag: [150, 16], coast: [145, 36], river: [120, 44], gorge: [115, 48] }[siteKind];
    const from = chooseViewpoint(terrain(seed, siteKind), distance, above, { x: -1, y: 0 });
    expect(Math.hypot(from.x - site.x, from.y - site.y)).toBeCloseTo(distance, 6);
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

/** The height of the map's point nearest to a place. */
function heightNear({ field: { size, spacing, heights } }: Terrain, x: number, y: number): number {
  return heights[(Math.round(y / spacing) + 160) * size + Math.round(x / spacing) + 160];
}

/** The ways out from the castle site, 16 of them, as directions of length 1. */
const WAYS = Array.from({ length: 16 }, (_, k) => [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)]);

describe('a site in a valley', () => {
  it('is what a terrain has when no site kind is asked for', () => {
    expect(generateTerrain({ seed: 1 }).field.heights).toEqual(terrain(1, 'valley').field.heights);
  });

  it('is where it was before there were other kinds', () => {
    // Taken down from the terrain as it was in PR #11.
    const before = [[1, 0, 0, 23.2716], [2, 6, -6, 23.0792], [3, 54, 24, 24.5418], [77, 18, 12, 19.3996], [4242, 18, 0, 20.4151]];
    for (const [seed, x, y, height] of before) {
      const { site } = terrain(seed);
      expect([seed, site.x, site.y]).toEqual([seed, x, y]);
      expect(site.height).toBeCloseTo(height, 3);
    }
  });

  it('has no sea', () => {
    for (const seed of SEEDS) expect(terrain(seed).lakes.some((lake) => lake.isSea)).toBe(false);
  });
});

describe.each(SEEDS)('a site on a crag, seed %i', (seed) => {
  it('stands well above the land around it, with steep sides', () => {
    const land = terrain(seed, 'crag');
    const { site } = land;
    const around = WAYS.map(([ax, ay]) => heightNear(land, site.x + ax * 80, site.y + ay * 80));
    const lower = around.filter((height) => height < site.height - 12).length;
    // On a steep side, the ground falls by more than 10 within some 8 on the way out from the top.
    const steep = WAYS.filter(([ax, ay]) => {
      for (let t = site.radius; t < 70; t++) {
        const at = (d: number) => heightNear(land, site.x + ax * d, site.y + ay * d);
        if (at(t) - at(t + 8) > 10) return true;
      }
      return false;
    }).length;
    expect(lower).toBeGreaterThanOrEqual(10);
    expect(steep).toBeGreaterThanOrEqual(10);
  });

  it('has a way down: one can walk from the top out into the land, over no steep ground and no lake', () => {
    const { site, field: ground, lakeOf } = terrain(seed, 'crag');
    const { size, spacing } = ground;
    const start = (Math.round(site.y / spacing) + 160) * size + Math.round(site.x / spacing) + 160;
    const seen = new Uint8Array(size * size);
    const walked = [start];
    seen[start] = 1;
    let furthest = 0;
    for (let k = 0; k < walked.length; k++) {
      const [column, row] = [walked[k] % size, Math.floor(walked[k] / size)];
      furthest = Math.max(furthest, Math.hypot((column - 160) * spacing - site.x, (row - 160) * spacing - site.y));
      for (const [c, r] of [[column + 1, row], [column - 1, row], [column, row + 1], [column, row - 1]]) {
        if (c < 0 || r < 0 || c >= size || r >= size) continue;
        const next = r * size + c;
        // A slope of 1 is 45 degrees.
        if (seen[next] || lakeOf[next] >= 0 || slopeAt(ground, c, r) >= 1) continue;
        seen[next] = 1;
        walked.push(next);
      }
    }
    expect(furthest).toBeGreaterThan(120);
  });
});

describe.each(SEEDS)('a site on the coast, seed %i', (seed) => {
  it('has a sea at sea level over part of the map', () => {
    const { field: { size, seaLevel }, lakes, lakeOf } = terrain(seed, 'coast');
    expect(seaLevel).toBe(0);
    const seas = lakes.filter((lake) => lake.isSea);
    expect(seas.map((sea) => sea.level)).toEqual([0]);
    const share = seas[0].points / (size * size);
    expect(share).toBeGreaterThan(0.2);
    expect(share).toBeLessThan(0.6);
    // It reaches the edge, and goes on beyond it.
    const sea = lakes.indexOf(seas[0]);
    expect(Array.from({ length: size }, (_, k) => [k, (size - 1) * size + k, k * size, k * size + size - 1]).flat()
      .filter((i) => lakeOf[i] === sea).length).toBeGreaterThan(100);
    const { points } = terrain(seed, 'coast').distantHills;
    let [under, over] = [0, 0];
    for (let i = 2; i < points.length; i += 3) if (points[i] < 0) under++; else over++;
    expect(under / (under + over)).toBeGreaterThan(0.2);
    expect(over / (under + over)).toBeGreaterThan(0.2);
  });

  it('keeps lakes inland, above the sea', () => {
    const inland = terrain(seed, 'coast').lakes.filter((lake) => !lake.isSea);
    expect(inland.length).toBeGreaterThan(2);
    for (const lake of inland) expect(lake.level).toBeGreaterThan(0);
  });

  it('stands high above the sea, with the sea near on many sides', () => {
    const land = terrain(seed, 'coast');
    const { site, lakes, lakeOf, field: { size, spacing } } = land;
    expect(site.height).toBeGreaterThan(12);
    const isSea = (x: number, y: number) => {
      const lake = lakeOf[(Math.round(y / spacing) + 160) * size + Math.round(x / spacing) + 160];
      return lake >= 0 && lakes[lake].isSea === true;
    };
    const toSea = WAYS.map(([ax, ay]) => {
      for (let t = site.radius; t < 75; t++) if (isSea(site.x + ax * t, site.y + ay * t)) return t;
      return Infinity;
    });
    expect(Math.min(...toSea)).toBeLessThan(50);
    expect(toSea.filter((distance) => distance < 75).length).toBeGreaterThanOrEqual(7);
  });

  it('has both beaches and cliffs along its shore', () => {
    const { field: ground, lakes, lakeOf } = terrain(seed, 'coast');
    const sea = lakes.findIndex((lake) => lake.isSea);
    const { size } = ground;
    let [gentle, steep] = [0, 0];
    for (let row = 4; row < size - 4; row++) {
      for (let column = 4; column < size - 4; column++) {
        const i = row * size + column;
        if (lakeOf[i] >= 0 || ![i - 1, i + 1, i - size, i + size].some((j) => lakeOf[j] === sea)) continue;
        // The highest ground within 5 of the shore (4 points).
        let above = 0;
        for (let r = row - 4; r <= row + 4; r += 2) {
          for (let c = column - 4; c <= column + 4; c += 2) above = Math.max(above, ground.heights[r * size + c]);
        }
        if (above < 1.5) gentle++;
        if (above > 7) steep++;
      }
    }
    expect(gentle).toBeGreaterThan(20);
    expect(steep).toBeGreaterThan(20);
  });
});

describe.each((['river', 'gorge'] as const).flatMap((kind) => SEEDS.map((seed) => [kind, seed] as const)))('a site with a %s, seed %i', (siteKind, seed) => {
  const { field: ground, site, lakes, lakeOf, riverDepth } = terrain(seed, siteKind);
  const channel = site.channel!;
  const [ux, uy] = [Math.cos(channel.angle), Math.sin(channel.angle)];
  /** The point of the map nearest to a place so far down the river from the middle, and so far to its side. */
  const pointAt = (along: number, aside: number) =>
    (Math.round((site.y + along * uy + aside * ux) / 1.25) + 160) * 321 + Math.round((site.x + along * ux - aside * uy) / 1.25) + 160;
  const surfaceAt = (i: number) => (lakeOf[i] >= 0 ? lakes[lakeOf[i]].level : riverDepth[i] > 0 ? ground.heights[i] + riverDepth[i] : null);

  it('has water the whole way across the site, at the height it says, and level ground on both banks', () => {
    for (let along = -24; along <= 24; along++) {
      expect(Math.abs(surfaceAt(pointAt(along, 0))! - channel.water)).toBeLessThan(0.01);
      expect(ground.heights[pointAt(along, 0)]).toBeCloseTo(channel.bed, 2);
    }
    for (const side of [-1, 1]) {
      for (let aside = channel.halfWidth + 1.3; aside < 20; aside++) {
        expect(Math.abs(ground.heights[pointAt(0, side * aside)] - site.height)).toBeLessThan(0.6);
        expect(surfaceAt(pointAt(0, side * aside))).toBeNull();
      }
    }
  });

  it('is under 10 units across, and as deep as its kind', () => {
    expect(channel.halfWidth * 2).toBeGreaterThan(5);
    expect(channel.halfWidth * 2).toBeLessThan(10);
    const above = site.height - channel.water;
    if (siteKind === 'river') expect(above > 0.2 && above < 2).toBe(true);
    else expect(above > 7 && above < 9).toBe(true);
  });

  it('is part of a river that comes in from the land on one side and runs on out of the site on the other', () => {
    const wet = (i: number) => lakeOf[i] >= 0 || riverDepth[i] > 0;
    const seen = new Set([pointAt(0, 0)]);
    let [furthestUp, furthestDown] = [0, 0];
    for (const i of seen) {
      const [column, row] = [i % 321, Math.floor(i / 321)];
      const along = ((column - 160) * 1.25 - site.x) * ux + ((row - 160) * 1.25 - site.y) * uy;
      [furthestUp, furthestDown] = [Math.min(furthestUp, along), Math.max(furthestDown, along)];
      for (let r = Math.max(0, row - 1); r <= Math.min(320, row + 1); r++) {
        for (let c = Math.max(0, column - 1); c <= Math.min(320, column + 1); c++) if (wet(r * 321 + c)) seen.add(r * 321 + c);
      }
    }
    expect(furthestUp).toBeLessThan(-60);
    expect(furthestDown).toBeGreaterThan(60);
  });

  it('is seen along its length at first', () => {
    const from = chooseViewpoint(terrain(seed, siteKind), 120, 44, { x: -1, y: 0 });
    const cosine = Math.abs((from.x - site.x) * ux + (from.y - site.y) * uy) / 120;
    expect(cosine).toBeGreaterThan(0.7);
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

  it('make more or less lake inland of a sea, and leave the sea about as it is', () => {
    const count = (t: Terrain, sea: boolean) => t.lakes.reduce((sum, lake) => sum + (!!lake.isSea === sea ? lake.points : 0), 0);
    const [deep, usual] = [generateTerrain({ seed: 1, siteKind: 'coast', lakeDepth: 2 }), terrain(1, 'coast')];
    expect(count(deep, false)).toBeGreaterThan(count(usual, false));
    expect(Math.abs(count(deep, true) / count(usual, true) - 1)).toBeLessThan(0.05);
  });

  it('keep the castle’s site green on high land', () => {
    const [high, green] = [terrain(8020), generateTerrain({ seed: 8020, isSiteGreen: true })];
    const snowOnSite = ({ field: ground, site, snow }: Terrain) => snow.filter((amount, i) => amount > 0 && Math.hypot(positionOf(ground, i % ground.size) - site.x, positionOf(ground, Math.floor(i / ground.size)) - site.y) < site.radius).length;
    expect(snowOnSite(high)).toBeGreaterThan(100);
    expect(snowOnSite(green)).toBe(0);
    expect(green.treeLine).toBeGreaterThan(green.site.height);
    expect(green.field.heights).toEqual(high.field.heights);
  });

  it('change nothing where the castle’s site is green already', () => {
    expect(terrain(1).site.height).toBeLessThan(30);
    expect(generateTerrain({ seed: 1, isSiteGreen: true })).toEqual(terrain(1));
  });

  it('move the snow line', () => {
    const snowy = (t: Terrain) => t.snow.reduce((count, amount) => count + (amount > 0 ? 1 : 0), 0);
    expect(snowy(generateTerrain({ seed: 1, snowLine: 30 }))).toBeGreaterThan(snowy(terrain(1)));
  });
});

describe('time', () => {
  it.each(SITE_KINDS)('makes a full map in under 3 seconds: %s [timed]', (siteKind) => {
    generateTerrain({ seed: 5, siteKind });
    const start = performance.now();
    generateTerrain({ seed: 6, siteKind });
    const taken = performance.now() - start;
    console.log(`one full map: ${taken.toFixed(0)} ms`);
    expect(taken).toBeLessThan(3000);
  });
});
