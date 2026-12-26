// What several subjects share: noise to look up, skies, hills, water, trees, a castle far off and figures put in place.
import type { Rng } from '../../rng';
import { figureAt, type Part } from '../figures';
import { clamp01, deriveSeed, noiseField, smoothstep } from '../noise';
import { mix, pick, type Colour } from '../surface';

export type Sampler = (x: number, y: number) => number;

/** Smooth noise from 0 to 1 that can be looked up anywhere: it repeats every 1 across and up. */
export function sampler(seed: number, label: string, cells: readonly [number, number], octaves = 4, size = 128): Sampler {
  const field = noiseField(size, size, deriveSeed(seed, label), { cells, octaves });
  return (x, y) => {
    const [u, v] = [(x - Math.floor(x)) * size, (y - Math.floor(y)) * size];
    return field[Math.min(Math.floor(v), size - 1) * size + Math.min(Math.floor(u), size - 1)];
  };
}

export const shade = (colour: Colour, light: number): Colour => [colour[0] * light, colour[1] * light, colour[2] * light];

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

/** The colours of the land in each season: near grass, far fields, leaves, and the light on them. */
export const SEASON_COLOURS: Record<Season, { grass: Colour; far: Colour; leaves: readonly Colour[]; snow: number }> = {
  spring: { grass: [92, 118, 52], far: [130, 146, 96], leaves: [[96, 132, 58], [150, 160, 84], [214, 184, 186]], snow: 0 },
  summer: { grass: [72, 90, 38], far: [128, 128, 72], leaves: [[48, 70, 34], [70, 92, 42], [92, 100, 46]], snow: 0 },
  autumn: { grass: [104, 96, 46], far: [150, 120, 70], leaves: [[176, 96, 34], [196, 142, 52], [124, 60, 30], [92, 84, 40]], snow: 0 },
  winter: { grass: [206, 208, 212], far: [180, 184, 194], leaves: [[60, 52, 46], [74, 66, 58]], snow: 1 },
};

export interface SkyColours { high: Colour; low: Colour; clouds: Colour; sun: Colour }
/** Morning, noon, evening and a storm. */
export const SKIES: readonly SkyColours[] = [
  { high: [70, 84, 124], low: [246, 196, 122], clouds: [206, 142, 120], sun: [255, 236, 186] },
  { high: [92, 132, 170], low: [222, 222, 196], clouds: [240, 234, 218], sun: [255, 250, 230] },
  { high: [52, 56, 80], low: [196, 150, 120], clouds: [120, 98, 104], sun: [250, 210, 150] },
  { high: [66, 70, 90], low: [176, 170, 168], clouds: [112, 106, 122], sun: [230, 226, 214] },
];

/** A sky with a glow round the sun and clouds that thin towards the horizon. */
export function skyOf(colours: SkyColours, sun: { x: number; y: number }, cloud: Sampler, horizon: number) {
  return (x: number, y: number): Colour => {
    const up = clamp01((y - horizon) / (1 - horizon));
    const glow = Math.exp(-((x - sun.x) ** 2 * 7 + (y - sun.y) ** 2 * 22));
    const puff = smoothstep(0.46, 0.68, cloud(x * 0.9, y * 1.6));
    // Clouds are lit on the side towards the sun.
    const lit = 0.85 + 0.3 * clamp01(cloud(x * 0.9 + 0.02 * Math.sign(sun.x - x), y * 1.6 + 0.02) - cloud(x * 0.9, y * 1.6) + 0.5);
    const base = mix(mix(colours.low, colours.high, smoothstep(0, 1, up)), shade(colours.clouds, lit), puff * (0.4 + 0.5 * up));
    return mix(base, colours.sun, glow * 0.7);
  };
}

/** A ridge line from 0 to 1 across: where the land's top is at `x`. */
export function ridge(noise: Sampler, base: number, swing: number, row: number): (x: number) => number {
  return (x) => base + (noise(x, row) - 0.5) * swing * 2;
}

/** Mountains: a few peaks of their own heights and widths, with rough slopes between, from 0 to 1 across. */
export function peaksOf(noise: Sampler, rng: Rng, base: number, height: number): (x: number) => number {
  const peaks = Array.from({ length: 3 + Math.floor(rng() * 4) }, () => ({ at: rng() * 1.2 - 0.1, high: height * (0.4 + rng() * 0.6), wide: 0.08 + rng() * 0.18 }));
  return (x) => {
    let top = 0;
    for (const { at, high, wide } of peaks) top = Math.max(top, high * Math.max(0, 1 - Math.abs(x - at) / wide) ** 1.3);
    return base + top + (noise(x * 2, 0.37) - 0.5) * height * 0.35 + (noise(x * 9, 0.61) - 0.5) * height * 0.12;
  };
}

/** A tree of the season: a trunk and a ragged crown, its foot at `x`, `foot`. Returns nothing beside it. */
export function treeAt(x0: number, foot: number, tall: number, wide: number, leaves: Colour, trunk: Colour, rag: Sampler, sunSide: number, isBare = false) {
  return (x: number, y: number): Colour | undefined => {
    const up = (y - foot) / tall;
    if (up < 0 || up > 1.05 || Math.abs(x - x0) > wide * 1.6) return undefined;
    const dx = (x - x0) / wide;
    if (up < 0.45 && Math.abs(dx) < 0.12 * (1 - up)) return shade(trunk, 0.8 + 0.3 * Math.sign(dx) * sunSide);
    if (isBare) {
      // Branches against the sky.
      const branch = Math.abs(dx - Math.sin(up * 9 + x0 * 30) * 0.5 * up) < 0.05 && up < 0.95;
      return branch || (Math.abs(dx) < 0.06 && up < 0.9) ? trunk : undefined;
    }
    const ragged = 0.75 + 0.6 * rag(x * 5, y * 5);
    const crown = dx ** 2 + ((up - 0.62) / 0.42) ** 2;
    if (crown > ragged) return undefined;
    return shade(leaves, 0.65 + 0.55 * clamp01(dx * sunSide * 0.5 + 0.4 + (rag(x * 11, y * 11) - 0.5)));
  };
}

/** A castle of white stone far off, its foot at `x0`, `foot` and `size` high at most: walls, towers, roofs and a flag. */
export function distantCastle(rng: Rng, x0: number, foot: number, size: number, stone: Colour, roof: Colour, flag: Colour) {
  const count = 3 + Math.floor(rng() * 4);
  const towers = Array.from({ length: count }, (_, k) => ({
    x: x0 + (k / (count - 1) - 0.5) * size * (0.9 + rng() * 0.3),
    half: size * (0.05 + rng() * 0.04),
    top: foot + size * (0.45 + rng() * 0.45),
    roof: pick(['cone', 'flat', 'spire'] as const, rng()),
  }));
  const keep = towers[Math.floor(count / 2)];
  keep.top = foot + size;
  keep.half *= 1.4;
  return (x: number, y: number, sunSide: number): Colour | undefined => {
    if (y < foot - 0.01 || Math.abs(x - x0) > size) return undefined;
    for (const { x: tx, half, top, roof: kind } of towers) {
      const ax = Math.abs(x - tx);
      const lit = 0.7 + 0.45 * smoothstep(-half, half, (x - tx) * sunSide);
      if (y >= top) {
        const rise = y - top;
        if (kind === 'cone' && ax < (half * 1.15) * (1 - rise / (half * 2.6))) return shade(roof, lit);
        if (kind === 'spire' && ax < (half * 0.9) * (1 - rise / (half * 4.5))) return shade(roof, lit);
        if (kind === 'flat' && rise < half * 0.25 && ax < half && Math.floor((x - tx) / (half * 0.4) + 10) % 2 === 0) return shade(stone, lit);
        if (tx === keep.x && Math.abs(x - tx) < size * 0.004 && rise < size * 0.45) return [60, 50, 40];
        if (tx === keep.x && rise > size * 0.3 && rise < size * 0.42 && x > tx && x < tx + size * 0.12) return shade(flag, 0.8 + 0.2 * Math.sin(x * 400));
        continue;
      }
      if (ax < half) {
        // A window or two, dark.
        const isWindow = ax < half * 0.25 && Math.abs(((y - foot) / (size * 0.18)) % 1 - 0.5) < 0.18 && y > foot + size * 0.15;
        return isWindow ? [54, 48, 50] : shade(stone, lit);
      }
    }
    // The curtain wall between the end towers.
    const [first, last] = [towers[0].x, towers[count - 1].x];
    const wallTop = foot + size * 0.32 + (Math.floor(x / (size * 0.03)) % 2 === 0 ? size * 0.03 : 0);
    if (x > first && x < last && y < wallTop) return shade(stone, 0.85 + 0.1 * Math.sin(x * 50));
    return undefined;
  };
}

/** Figures from `figures.ts` put at a place in a picture, at a size, facing right or left, with a soft dark edge. */
export function figure(parts: readonly Part[], at: readonly [number, number], size: number, shape: number, dark: Colour, flip = false) {
  const limbs = parts.flatMap((part) => part.limbs);
  const line = 0.006 / size;
  const reach = (k: 0 | 1) => limbs.flatMap((limb) => [limb[k] - limb[4], limb[k] + limb[4], limb[k + 2] - limb[5], limb[k + 2] + limb[5]]);
  const [left, right, low, high] = [Math.min(...reach(0)) - line, Math.max(...reach(0)) + line, Math.min(...reach(1)) - line, Math.max(...reach(1)) + line];
  return (px: number, py: number): Colour | undefined => {
    const [x, y] = [(((px - at[0]) * shape) / size) * (flip ? -1 : 1), (py - at[1]) / size];
    if (x < left || x > right || y < low || y > high) return undefined;
    const colour = figureAt(parts, x, y, line, dark);
    // Painted figures are modelled: lighter at the top.
    return colour && shade(colour, 0.8 + 0.35 * clamp01((y - low) / (high - low)));
  };
}

/** The first of several layers that has something at a point. */
export function first(layers: readonly ((x: number, y: number) => Colour | undefined)[], x: number, y: number): Colour | undefined {
  for (const layer of layers) {
    const colour = layer(x, y);
    if (colour) return colour;
  }
  return undefined;
}
