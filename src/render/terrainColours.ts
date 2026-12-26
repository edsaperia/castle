import * as THREE from 'three';
import { GRASSES } from './grassColours';
import { blur } from '../terrain/cover';
import { smoothstep } from '../terrain/noise';
import type { Terrain } from '../terrain/terrain';

const colour = (hex: number) => new THREE.Color(hex);
const [DRY_GRASS, GRASS, LUSH_GRASS] = GRASSES.summer.map(colour);
const SCRUB = colour(0x8b8258);
const ROCK = colour(0x8d877e);
const DARK_ROCK = colour(0x6f6a64);
const SAND = colour(0xc9b98c);
/** Earth that feet and wheels have worn bare. */
const EARTH = colour(0x8d7c5e);
const LAKE_BED = colour(0x4b5a4a);
const RIVER_BED = colour(0x6f6a55);
const SNOW = colour(0xf4f7fb);
/** Woods seen from far off, where no single tree is drawn. */
const WOODS = colour(0x3d5a31);
const SHALLOW_WATER = colour(0x7fa9a0);
const DEEP_WATER = colour(0x2c5668);

/** What the ground is covered with, at every point. */
export interface Cover {
  /** Its colour in summer, as red, green and blue in turn. */
  colours: Float32Array;
  /** How much of that is dry, plain and lush grass, in turn, out of 255. The rest is rock, sand, scrub or snow. None under water. */
  grasses: Uint8Array;
}

/** The ground's cover, from its height, slope and moisture. */
export function groundCover(terrain: Terrain): Cover {
  const { field: { size, heights }, slope, moisture, snow, lakes, lakeOf, riverDepth, treeLine, snowLine, bare } = terrain;
  // Hollows are a little darker and crests a little lighter, as if less of the sky reached them.
  const around = blur(heights, size, 3);
  // The level of a lake within two points of each point, for its beach.
  const lakeBeside = new Float32Array(heights.length).fill(-Infinity);
  for (let row = 2; row < size - 2; row++) {
    for (let column = 2; column < size - 2; column++) {
      const lake = lakeOf[row * size + column];
      if (lake < 0) continue;
      for (let r = row - 2; r <= row + 2; r++) {
        for (let c = column - 2; c <= column + 2; c++) lakeBeside[r * size + c] = lakes[lake].level;
      }
    }
  }
  const result = new Float32Array(heights.length * 3);
  const grasses = new Uint8Array(heights.length * 3);
  const mix = new THREE.Color();
  for (let i = 0; i < heights.length; i++) {
    const height = heights[i];
    const [damp, lush] = [smoothstep(0.35, 0.58, moisture[i]), smoothstep(0.58, 0.9, moisture[i])];
    const scrub = smoothstep(treeLine * 0.6, treeLine, height) * 0.8;
    const rock = Math.max(smoothstep(0.75, 1.15, slope[i]), smoothstep(treeLine * 0.95, snowLine * 1.1, height) * 0.8);
    const darkRock = smoothstep(1.2, 1.8, slope[i]);
    const sand = (1 - smoothstep(0.3, 1.1, height - lakeBeside[i])) * (1 - smoothstep(0.5, 0.8, slope[i]));
    if (lakeOf[i] < 0 && riverDepth[i] === 0) {
      const grass = 255 * (1 - (bare?.[i] ?? 0)) * (1 - scrub) * (1 - rock) * (1 - darkRock) * (1 - sand) * (1 - snow[i]);
      grasses.set([grass * (1 - damp) * (1 - lush), grass * damp * (1 - lush), grass * lush], i * 3);
    }
    mix.copy(DRY_GRASS).lerp(GRASS, damp).lerp(LUSH_GRASS, lush).lerp(SCRUB, scrub).lerp(ROCK, rock).lerp(DARK_ROCK, darkRock);
    if (lakeOf[i] >= 0) mix.lerp(LAKE_BED, smoothstep(0.3, 2.5, lakes[lakeOf[i]].level - height)).lerp(SAND, 0.35);
    else if (riverDepth[i] > 0) mix.lerp(RIVER_BED, 0.8);
    else mix.lerp(SAND, sand);
    if (bare) mix.lerp(EARTH, bare[i] * 0.8);
    mix.lerp(SNOW, snow[i]);
    const open = 1 + Math.min(0.16, Math.max(-0.3, (height - around[i]) * 0.11));
    result[i * 3] = mix.r * open;
    result[i * 3 + 1] = mix.g * open;
    result[i * 3 + 2] = mix.b * open;
  }
  return { colours: result, grasses };
}

/** Writes water's colour and how solid it looks as the `at`th of `colours`: the deeper, the less clear. */
export function waterColour(depth: number, colours: Float32Array, at: number): void {
  const murk = 1 - Math.exp(-depth * 0.45);
  for (const [k, channel] of (['r', 'g', 'b'] as const).entries()) {
    colours[at * 4 + k] = SHALLOW_WATER[channel] + (DEEP_WATER[channel] - SHALLOW_WATER[channel]) * murk;
  }
  colours[at * 4 + 3] = 0.55 + 0.4 * murk;
}

/** The cover of the hills beyond the map, from their heights and slopes: grass and woods, then rock, then snow. */
export function distantCover({ distantHills: { points }, treeLine, snowLine }: Terrain, normals: ArrayLike<number>): Cover {
  const [result, grasses] = [new Float32Array(points.length), new Uint8Array(points.length)];
  const mix = new THREE.Color();
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, height] = [points[i], points[i + 1], points[i + 2]];
    const slope = Math.hypot(normals[i], normals[i + 2]) / normals[i + 1];
    // Any slow wave does for where the woods are: nobody goes there.
    const wooded = smoothstep(-0.5, 0.7, Math.sin(x * 0.021 + 1.3 * Math.sin(y * 0.017)) + Math.sin(y * 0.026));
    const covers: [THREE.Color, number][] = [
      [WOODS, wooded * (1 - smoothstep(treeLine * 0.7, treeLine, height))],
      [SCRUB, smoothstep(treeLine * 0.6, treeLine, height) * 0.8],
      [ROCK, Math.max(smoothstep(0.6, 1, slope), smoothstep(treeLine * 0.95, snowLine * 1.1, height) * 0.8)],
      [SNOW, smoothstep(8, 30, height - snowLine - 25 * slope)],
    ];
    mix.copy(GRASS).lerp(DRY_GRASS, 0.4);
    let grass = 255;
    for (const [over, share] of covers) {
      mix.lerp(over, share);
      grass *= 1 - share;
    }
    result.set([mix.r, mix.g, mix.b], i);
    grasses.set([grass * 0.4, grass * 0.6, 0], i);
  }
  return { colours: result, grasses };
}
