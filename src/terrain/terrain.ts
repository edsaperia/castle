import { createRng } from '../rng';
import { findMoisture, layOutSnow } from './cover';
import { crumble, erodeByWater, trimEdges } from './erosion';
import { positionOf, slopes, type Heightfield } from './heightfield';
import { findLakes, type Lake } from './lakes';
import { createNoise, layered, ridged, smoothstep } from './noise';
import { cutRivers } from './rivers';
import { makeCastleSite, measureSite, type CastleSite } from './site';
import { plantTrees, type Tree } from './trees';

export interface TerrainOptions {
  /** A whole number: the same options always give the same terrain. */
  seed: number;
  /** How high the mountains are, times the usual. */
  mountainHeight?: number;
  /** How deep the lake basins are dug, times the usual. At 0, only the land's own hollows hold water. */
  lakeDepth?: number;
  /** The height above which gentle slopes keep snow. */
  snowLine?: number;
}

/** The whole terrain as plain data. Every array has one value for each point of the heightfield. */
export interface Terrain {
  field: Heightfield;
  slope: Float32Array;
  lakes: Lake[];
  lakeOf: Int32Array;
  /** How deep the river is over each point of its bed; 0 where there is no river, and under lakes. */
  riverDepth: Float32Array;
  /** 0 (dry) to 1. */
  moisture: Float32Array;
  /** 0 (none) to 1. */
  snow: Float32Array;
  snowLine: number;
  treeLine: number;
  trees: Tree[];
  site: CastleSite;
}

export const MAP_POINTS = 321;
export const MAP_SPACING = 1.25;
/** A hollow under this many points is filled with soil, not water. */
const SMALLEST_LAKE = 40;

/** Hills everywhere, and ridged mountains towards the edges, so that the castle's middle lies among them. */
function shapeLand(field: Heightfield, seed: number, mountainHeight: number): void {
  const rng = createRng(seed);
  const [bendX, bendY, hills, ridges, region] = Array.from({ length: 5 }, () => createNoise(rng));
  const { size, heights } = field;
  const half = positionOf(field, size - 1);
  for (let row = 0; row < size; row++) {
    const y = positionOf(field, row);
    for (let column = 0; column < size; column++) {
      const x = positionOf(field, column);
      // Domain warping: the noise is read from a place pushed about by other noise, so ridges and valleys meander.
      const wx = x + 26 * layered(bendX, x / 95, y / 95, 3);
      const wy = y + 26 * layered(bendY, x / 95, y / 95, 3);
      const outward = Math.hypot(x, y) / half;
      const mountainous = smoothstep(0.12, 0.95, outward * 0.75 + region(wx / 170, wy / 170) * 0.75);
      const hill = 15 + 26 * layered(hills, wx / 105, wy / 105, 6);
      const mountain = 88 * ridged(ridges, wx / 105, wy / 105, 6);
      heights[row * size + column] = hill + mountain * mountainous * mountainHeight;
    }
  }
}

/** Digs smooth basins into the low land, for lakes to lie in, and gives the flat valley floors a gentle roll. */
function digBasins(field: Heightfield, seed: number, lakeDepth: number): void {
  const rng = createRng(seed);
  const [noise, ripples] = [createNoise(rng), createNoise(rng)];
  const { size, heights } = field;
  for (let row = 0; row < size; row++) {
    const y = positionOf(field, row);
    for (let column = 0; column < size; column++) {
      const x = positionOf(field, column);
      const i = row * size + column;
      const basin = Math.max(0, layered(noise, x / 58, y / 58, 3) - 0.08);
      const low = 1 - smoothstep(18, 50, heights[i]);
      heights[i] += layered(ripples, x / 24, y / 24, 3) * 2.2 - basin * 34 * low * lakeDepth;
    }
  }
}

export function generateTerrain({ seed, mountainHeight = 1, lakeDepth = 1, snowLine = 45 }: TerrainOptions): Terrain {
  // Each stage has its own random numbers, so a change to one leaves the others' alone.
  const seedFor = createRng(seed);
  const [landSeed, waterSeed, basinSeed, snowSeed, treeSeed] =
    Array.from({ length: 5 }, () => Math.floor(seedFor() * 2 ** 32));

  const field: Heightfield = {
    size: MAP_POINTS, spacing: MAP_SPACING, heights: new Float32Array(MAP_POINTS * MAP_POINTS),
  };
  shapeLand(field, landSeed, mountainHeight);
  erodeByWater(field, 8, 0.075, createRng(waterSeed));
  crumble(field, 5, 1.1);
  trimEdges(field);
  digBasins(field, basinSeed, lakeDepth);
  const site = makeCastleSite(field);
  const rivers = cutRivers(field, site);
  const { lakes, lakeOf } = findLakes(field, { smallest: SMALLEST_LAKE });
  Object.assign(site, measureSite(field, site.x, site.y));

  const riverDepth = rivers.depth.map((depth, i) => (lakeOf[i] >= 0 ? 0 : depth));
  const isWater = (i: number) => lakeOf[i] >= 0 || riverDepth[i] > 0;
  const slope = slopes(field);
  const snowRng = createRng(snowSeed);
  const snow = layOutSnow(field, slope, snowLine, createNoise(snowRng));
  const moisture = findMoisture(field, isWater);
  const treeLine = snowLine * 0.85;
  const treeRng = createRng(treeSeed);
  const trees = plantTrees({ field, slope, moisture, snow, isWater, treeLine, site }, createNoise(treeRng), treeRng);
  return { field, slope, lakes, lakeOf, riverDepth, moisture, snow, snowLine, treeLine, trees, site };
}
