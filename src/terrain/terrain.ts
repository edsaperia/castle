import type { SiteKind } from '../recipe/recipe';
import { createRng } from '../rng';
import { makeChannelSite } from './channel';
import { basinRoom, edgeRise, layBeaches, layOutCoast, SEA_LEVEL, type Coast } from './coast';
import { findMoisture, layOutSnow } from './cover';
import { layOutDistantHills, type DistantHills } from './distantHills';
import { crumble, erodeByWater, trimEdges } from './erosion';
import { positionOf, slopes, type Heightfield } from './heightfield';
import { findLakes, type Lake } from './lakes';
import { createNoise, layered, ridged, smoothstep } from './noise';
import { cutRivers } from './rivers';
import { makeCoastSite, makeCragSite, makeValleySite, measureSite, ROCK_REACH, type CastleSite } from './site';
import { plantTrees, type Tree } from './trees';

export interface TerrainOptions {
  /** A whole number: the same options always give the same terrain. */
  seed: number;
  /** Where the castle stands, as in the castle recipe. A sea comes only with `coast`. */
  siteKind?: SiteKind;
  /** How high the mountains are, times the usual. */
  mountainHeight?: number;
  /** How deep the lake basins are dug, times the usual. At 0, only the land's own hollows hold water. */
  lakeDepth?: number;
  /** The height above which gentle slopes keep snow. */
  snowLine?: number;
  /** Whether the castle's own site is never under snow or above the trees: on high land the snow line is then higher up. */
  isSiteGreen?: boolean;
}

/** The whole terrain as plain data. Every array has one value for each point of the heightfield. */
export interface Terrain {
  field: Heightfield;
  siteKind: SiteKind;
  slope: Float32Array;
  /** The sea is among them, where there is one. */
  lakes: Lake[];
  lakeOf: Int32Array;
  /** How deep the river is over each point of its bed; 0 where there is no river, and under lakes and the sea. */
  riverDepth: Float32Array;
  /** 0 (dry) to 1. */
  moisture: Float32Array;
  /** 0 (none) to 1. */
  snow: Float32Array;
  snowLine: number;
  treeLine: number;
  trees: Tree[];
  site: CastleSite;
  /** The hills beyond the map. */
  distantHills: DistantHills;
  /** How much of the ground's cover is worn away to bare earth at each point, from 0 to 1, as beside a road. */
  bare?: Float32Array;
  /** How much deeper the water over each point looks than it is, where it is still and full of weed. */
  murk?: Float32Array;
}

export const MAP_POINTS = 321;
export const MAP_SPACING = 1.25;
/** A hollow under this many points is filled with soil, not water. */
const SMALLEST_LAKE = 40;

/**
 * Hills everywhere, and ridged mountains towards the edges, so that the castle's middle lies among them. Towards a
 * coast, the mountains sink into the hills and the hills into the sea.
 */
function shapeLand(field: Heightfield, seed: number, mountainHeight: number, coast?: Coast): void {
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
      const height = hill + mountain * mountainous * mountainHeight * (coast ? smoothstep(15, 130, -coast.offshore(x, y)) : 1);
      heights[row * size + column] = coast ? coast.letSeaIn(height, x, y) : height;
    }
  }
}

/**
 * Digs smooth basins into the low land, for lakes to lie in, and gives the flat valley floors a gentle roll. A site by
 * a river has none near the middle, where the river would be lost in a lake.
 */
function digBasins(field: Heightfield, seed: number, lakeDepth: number, coast?: Coast, isByRiver = false): void {
  const rng = createRng(seed);
  const [noise, ripples] = [createNoise(rng), createNoise(rng)];
  const { size, heights } = field;
  for (let row = 0; row < size; row++) {
    const y = positionOf(field, row);
    for (let column = 0; column < size; column++) {
      const x = positionOf(field, column);
      const i = row * size + column;
      const room = coast ? basinRoom(field, coast, x, y) : isByRiver ? smoothstep(80, 130, Math.hypot(x, y)) : 1;
      const basin = Math.max(0, layered(noise, x / 58, y / 58, 3) - 0.08) * room;
      const low = 1 - smoothstep(18, 50, heights[i]);
      heights[i] += layered(ripples, x / 24, y / 24, 3) * 2.2 - basin * 34 * low * lakeDepth;
      if (coast) heights[i] += edgeRise(field, coast, x, y);
    }
  }
}

/** Where trees end, as a share of the snow line; and how far above a green site they do. */
const [TREE_SHARE, GREEN_ABOVE] = [0.85, 8];

export function generateTerrain({ seed, siteKind = 'valley', mountainHeight = 1, lakeDepth = 1, snowLine: usualSnowLine = 45, isSiteGreen = false }: TerrainOptions): Terrain {
  // Each stage has its own random numbers, so a change to one leaves the others' alone.
  const seedFor = createRng(seed);
  const [landSeed, waterSeed, basinSeed, snowSeed, treeSeed, coastSeed, rockSeed, distantSeed] =
    Array.from({ length: 8 }, () => Math.floor(seedFor() * 2 ** 32));

  const field: Heightfield = {
    size: MAP_POINTS, spacing: MAP_SPACING, heights: new Float32Array(MAP_POINTS * MAP_POINTS),
  };
  const coast = siteKind === 'coast' ? layOutCoast(createRng(coastSeed)) : undefined;
  if (coast) field.seaLevel = SEA_LEVEL;
  shapeLand(field, landSeed, mountainHeight, coast);
  erodeByWater(field, 8, 0.075, createRng(waterSeed));
  crumble(field, 5, 1.1);
  trimEdges(field);
  const channelKind = siteKind === 'river' || siteKind === 'gorge' ? siteKind : undefined;
  digBasins(field, basinSeed, lakeDepth, coast, channelKind !== undefined);
  if (coast) layBeaches(field);
  const channelled = channelKind && makeChannelSite(field, channelKind);
  const site = channelled ? channelled.site : coast ? makeCoastSite(field, coast, createNoise(createRng(rockSeed)))
    : siteKind === 'crag' ? makeCragSite(field, createNoise(createRng(rockSeed)))
    : makeValleySite(field);
  const rivers = cutRivers(field, site, siteKind === 'crag' || siteKind === 'coast' ? ROCK_REACH : 0, channelled?.cut);
  const { lakes, lakeOf } = findLakes(field, { smallest: SMALLEST_LAKE });
  Object.assign(site, measureSite(field, site.x, site.y, site.channel));

  if (site.channel) {
    // Where the river has no fall it stands as a long lake, a little higher or lower than it would run.
    const row = Math.round(site.y / field.spacing + (field.size - 1) / 2);
    const lake = lakeOf[row * field.size + Math.round(site.x / field.spacing + (field.size - 1) / 2)];
    if (lake >= 0) site.channel.water = lakes[lake].level;
  }

  const riverDepth = rivers.depth.map((depth, i) => (lakeOf[i] >= 0 ? 0 : depth));
  const isWater = (i: number) => lakeOf[i] >= 0 || riverDepth[i] > 0;
  const slope = slopes(field);
  const snowLine = isSiteGreen ? Math.max(usualSnowLine, (site.height + GREEN_ABOVE) / TREE_SHARE) : usualSnowLine;
  const snowRng = createRng(snowSeed);
  const snow = layOutSnow(field, slope, snowLine, createNoise(snowRng));
  const moisture = findMoisture(field, isWater);
  const treeLine = snowLine * TREE_SHARE;
  const treeRng = createRng(treeSeed);
  const trees = plantTrees({ field, slope, moisture, snow, isWater, treeLine, site }, createNoise(treeRng), treeRng);
  const distantHills = layOutDistantHills(field, createRng(distantSeed), mountainHeight, coast);
  return { field, siteKind, slope, lakes, lakeOf, riverDepth, moisture, snow, snowLine, treeLine, trees, site, distantHills };
}
