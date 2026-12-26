import * as THREE from 'three';
import { blur } from '../terrain/cover';
import { smoothstep } from '../terrain/noise';
import type { Terrain } from '../terrain/terrain';

const colour = (hex: number) => new THREE.Color(hex);
const DRY_GRASS = colour(0x9c9a5a);
const GRASS = colour(0x6f8a45);
const LUSH_GRASS = colour(0x4d7038);
const SCRUB = colour(0x8b8258);
const ROCK = colour(0x8d877e);
const DARK_ROCK = colour(0x6f6a64);
const SAND = colour(0xc9b98c);
const LAKE_BED = colour(0x4b5a4a);
const RIVER_BED = colour(0x6f6a55);
const SNOW = colour(0xf4f7fb);
/** Woods seen from far off, where no single tree is drawn. */
const WOODS = colour(0x3d5a31);
const SHALLOW_WATER = colour(0x7fa9a0);
const DEEP_WATER = colour(0x2c5668);

/** The ground's colour at every point, from its height, slope and moisture, as red, green and blue in turn. */
export function groundColours(terrain: Terrain): Float32Array {
  const { field: { size, heights }, slope, moisture, snow, lakes, lakeOf, riverDepth, treeLine, snowLine } = terrain;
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
  const mix = new THREE.Color();
  for (let i = 0; i < heights.length; i++) {
    const height = heights[i];
    mix.copy(DRY_GRASS)
      .lerp(GRASS, smoothstep(0.35, 0.58, moisture[i]))
      .lerp(LUSH_GRASS, smoothstep(0.58, 0.9, moisture[i]))
      .lerp(SCRUB, smoothstep(treeLine * 0.6, treeLine, height) * 0.8)
      .lerp(ROCK, Math.max(smoothstep(0.75, 1.15, slope[i]), smoothstep(treeLine * 0.95, snowLine * 1.1, height) * 0.8))
      .lerp(DARK_ROCK, smoothstep(1.2, 1.8, slope[i]));
    if (lakeOf[i] >= 0) mix.lerp(LAKE_BED, smoothstep(0.3, 2.5, lakes[lakeOf[i]].level - height)).lerp(SAND, 0.35);
    else if (riverDepth[i] > 0) mix.lerp(RIVER_BED, 0.8);
    else mix.lerp(SAND, (1 - smoothstep(0.3, 1.1, height - lakeBeside[i])) * (1 - smoothstep(0.5, 0.8, slope[i])));
    mix.lerp(SNOW, snow[i]);
    const open = 1 + Math.min(0.16, Math.max(-0.3, (height - around[i]) * 0.11));
    result[i * 3] = mix.r * open;
    result[i * 3 + 1] = mix.g * open;
    result[i * 3 + 2] = mix.b * open;
  }
  return result;
}

/** Writes water's colour and how solid it looks as the `at`th of `colours`: the deeper, the less clear. */
export function waterColour(depth: number, colours: Float32Array, at: number): void {
  const murk = 1 - Math.exp(-depth * 0.45);
  for (const [k, channel] of (['r', 'g', 'b'] as const).entries()) {
    colours[at * 4 + k] = SHALLOW_WATER[channel] + (DEEP_WATER[channel] - SHALLOW_WATER[channel]) * murk;
  }
  colours[at * 4 + 3] = 0.55 + 0.4 * murk;
}

/** The colours of the hills beyond the map, from their heights and slopes: grass and woods, then rock, then snow. */
export function distantColours({ distantHills: { points }, treeLine, snowLine }: Terrain, normals: ArrayLike<number>): Float32Array {
  const result = new Float32Array(points.length);
  const mix = new THREE.Color();
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, height] = [points[i], points[i + 1], points[i + 2]];
    const slope = Math.hypot(normals[i], normals[i + 2]) / normals[i + 1];
    // Any slow wave does for where the woods are: nobody goes there.
    const wooded = smoothstep(-0.5, 0.7, Math.sin(x * 0.021 + 1.3 * Math.sin(y * 0.017)) + Math.sin(y * 0.026));
    mix.copy(GRASS).lerp(DRY_GRASS, 0.4)
      .lerp(WOODS, wooded * (1 - smoothstep(treeLine * 0.7, treeLine, height)))
      .lerp(SCRUB, smoothstep(treeLine * 0.6, treeLine, height) * 0.8)
      .lerp(ROCK, Math.max(smoothstep(0.6, 1, slope), smoothstep(treeLine * 0.95, snowLine * 1.1, height) * 0.8))
      .lerp(SNOW, smoothstep(8, 30, height - snowLine - 25 * slope));
    result.set([mix.r, mix.g, mix.b], i);
  }
  return result;
}
