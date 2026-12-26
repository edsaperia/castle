// Land and sea: hills and mountains in their seasons, a lake below, the castle far off, and ships under sail.
import { createRng, type Rng } from '../../rng';
import type { Arms } from '../flags';
import { clamp01, deriveSeed, smoothstep } from '../noise';
import { mix, pick, type Colour } from '../surface';
import type { Scene } from './oils';
import { distantCastle, first, peaksOf, ridge, sampler, SEASON_COLOURS, SEASONS, shade, SKIES, skyOf, treeAt, type Sampler, type Season } from './scenery';

const WHITE_STONE: Colour = [226, 220, 204];
const ROOFS: readonly Colour[] = [[70, 74, 88], [120, 64, 48], [86, 92, 100]];

interface LandOptions {
  season: Season;
  /** How large the castle is, as a share of the picture's height; 0 for none. */
  castle: number;
  hasMountains: boolean;
  hasLake: boolean;
  house?: Arms;
}

/** Ridges behind ridges, the farthest palest; mountains with snow behind them; water below; trees in front. */
function landScene(seed: number, shape: number, rng: Rng, { season, castle, hasMountains, hasLake, house }: LandOptions): Scene {
  const land = sampler(seed, 'land', [4, 16], 5);
  const cloud = sampler(seed, 'cloud', [3, 6], 5);
  const rag = sampler(seed, 'leaves', [8, 8], 3);
  const colours = SEASON_COLOURS[season];
  const sky = pick(SKIES, rng());
  const sun = { x: 0.15 + rng() * 0.7, y: 0.6 + rng() * 0.2 };
  const sunSide = Math.sign(sun.x - 0.5) || 1;
  const horizon = 0.4 + rng() * 0.08;
  const peaks = peaksOf(land, rng, horizon - 0.02, 0.22 + rng() * 0.14);
  const hills = [0.0, -0.08, -0.16].map((drop, k) => ridge(land, horizon + drop, 0.08 - k * 0.015, rng()));
  const water = hasLake ? horizon - 0.2 - rng() * 0.05 : -1;
  const castleX = 0.3 + rng() * 0.4;
  const castleRidge = hasLake ? 0 : 1;
  const castleAt = castle > 0 ? distantCastle(rng, castleX, hills[castleRidge](castleX) - 0.015, castle, WHITE_STONE, pick(ROOFS, rng()), house?.field ?? [150, 30, 34]) : undefined;
  const treeCount = season === 'winter' ? 4 : 7;
  const trees = Array.from({ length: treeCount }, () => {
    const x = rng() < 0.5 ? rng() * 0.3 : 0.7 + rng() * 0.3;
    return treeAt(x, 0.04 + rng() * 0.08, 0.2 + rng() * 0.28, (0.05 + rng() * 0.05) / shape, pick(colours.leaves, rng()), [52, 40, 30], rag, sunSide, season === 'winter');
  });
  const paint = skyOf(sky, sun, cloud, horizon);
  const snowy = (colour: Colour, y: number, top: number, x: number) => (colours.snow || y > top - 0.04 - 0.05 * land(x * 3, 0.7)) ? mix(colour, [232, 234, 240], 0.85) : colour;

  const far: Scene = (x, y) => {
    const castleColour = castleAt?.(x, y, sunSide);
    if (castleColour) return mix(castleColour, sky.low, 0.15);
    for (let k = 2; k >= 0; k--) {
      const top = hills[k](x);
      if (y >= top) continue;
      const haze = [0.6, 0.35, 0.12][k];
      const lit = 0.75 + 0.5 * land(y, x) + 0.3 * smoothstep(0.06, 0, top - y);
      const colour = mix(k === 0 ? colours.far : colours.grass, sky.low, haze);
      // Fields and hedges on the nearer hills.
      const hedge = k < 2 && Math.abs(((x * 9 + land(x, y) * 2) % 1) - 0.5) < 0.03 ? 0.75 : 1;
      return shade(colours.snow ? mix(colour, [226, 228, 236], 0.8) : colour, lit * hedge);
    }
    if (hasMountains) {
      const top = peaks(x);
      if (y < top) {
        // The side of each slope towards the sun is lit.
        const face = (peaks(x + 0.004) - peaks(x - 0.004)) * -sunSide > 0 ? 1.15 : 0.72;
        return mix(snowy(shade([110, 108, 120], face * (0.8 + 0.3 * land(x * 2, y * 2))), y, top, x), sky.low, 0.45);
      }
    }
    return paint(x, y);
  };

  return (x, y) => {
    const near = first(trees, x, y);
    if (near) return near;
    const ground = 0.06 + 0.08 * land(x, 0.93);
    if (y < ground) return shade(colours.snow ? [214, 214, 220] : mix(colours.grass, [60, 46, 26], 0.4), 0.7 + 0.5 * land(x * 2, y * 4));
    if (y < water) {
      // The far land and sky, mirrored and broken by ripples.
      const ripple = (land(x * 2, y * 9) - 0.5) * 0.04;
      const mirrored = far(clamp01(x + ripple), clamp01(water + (water - y) * 1.6 + 0.01));
      return mix(mirrored, [34, 44, 56], 0.3 + 0.25 * smoothstep(water, 0, y) + 0.15 * land(y * 5, x));
    }
    return far(x, y);
  };
}

export function landscapeScene(seed: number, shape: number): Scene {
  const rng = createRng(deriveSeed(seed, 'landscape'));
  const season = pick(SEASONS, rng());
  return landScene(seed, shape, rng, { season, castle: rng() < 0.5 ? 0.06 + rng() * 0.06 : 0, hasMountains: rng() < 0.6, hasLake: rng() < 0.6 });
}

/** The castle itself, larger, seen across its lake or from the hills, with its house's flag. */
export function castleViewScene(seed: number, shape: number, house?: Arms): Scene {
  const rng = createRng(deriveSeed(seed, 'castle view'));
  const season = pick(SEASONS, rng());
  return landScene(seed, shape, rng, { season, castle: 0.18 + rng() * 0.08, hasMountains: rng() < 0.7, hasLake: rng() < 0.7, house });
}

/** A ship under sail: hull, masts, sails lit on one side and a pennant, at `x0`, its waterline at `y0`. */
function ship(rng: Rng, x0: number, y0: number, size: number, shape: number, sunSide: number, flag: Colour) {
  const masts = 1 + Math.floor(rng() * 3);
  const flip = rng() < 0.5 ? -1 : 1;
  const hull: Colour = pick([[70, 46, 30], [52, 38, 30], [96, 60, 34]], rng());
  const sail: Colour = pick([[232, 222, 196], [214, 196, 160], [190, 120, 90]], rng());
  return (px: number, py: number): Colour | undefined => {
    const [x, y] = [((px - x0) * shape * flip) / size, (py - y0) / size];
    if (Math.abs(x) > 0.7 || y < -0.08 || y > 1.1) return undefined;
    // The hull, higher at the stern.
    const deck = 0.1 + 0.08 * smoothstep(0.1, 0.55, -x);
    if (y < deck && y > -0.05 && Math.abs(x) < 0.55 - (deck - y) * 1.4) {
      return Math.abs(y - deck + 0.03) < 0.008 ? [170, 130, 60] : shade(hull, 0.8 + 0.2 * y / deck);
    }
    for (let m = 0; m < masts; m++) {
      const mx = (m - (masts - 1) / 2) * 0.32;
      const height = 0.95 - Math.abs(m - (masts - 1) / 2) * 0.2;
      if (Math.abs(x - mx) < 0.012 && y < height && y > 0) return [50, 38, 30];
      // Square sails, bellied, each a little narrower than the one below.
      for (const [low, high, wide] of [[0.2, 0.5, 0.17], [0.53, 0.76, 0.13]] as const) {
        const belly = 0.03 * Math.sin(((y - low) / (high - low)) * Math.PI);
        if (y > low * height / 0.95 && y < high * height / 0.95 && Math.abs(x - mx - belly) < wide * (1 - 0.15 * (y - low))) {
          return shade(sail, 0.7 + 0.45 * clamp01(0.5 + (x - mx) * sunSide * flip * 3));
        }
      }
      if (m === 0 && y > height && y < height + 0.05 && x - mx > 0 && x - mx < 0.18 * (1 - (y - height) / 0.05 * 0.3)) return flag;
    }
    return undefined;
  };
}

export function seascapeScene(seed: number, shape: number, house?: Arms): Scene {
  const rng = createRng(deriveSeed(seed, 'seascape'));
  const cloud = sampler(seed, 'cloud', [3, 5], 5);
  const waves: Sampler = sampler(seed, 'waves', [3, 24], 4);
  const land = sampler(seed, 'shore', [4, 8], 4);
  const sky = pick(SKIES, rng());
  const sun = { x: 0.15 + rng() * 0.7, y: 0.62 + rng() * 0.2 };
  const sunSide = Math.sign(sun.x - 0.5) || 1;
  const horizon = 0.36 + rng() * 0.1;
  const isStorm = sky === SKIES[3];
  const sea: Colour = isStorm ? [52, 66, 70] : pick([[42, 70, 92], [56, 84, 96], [40, 60, 70]], rng());
  const ships = Array.from({ length: 1 + Math.floor(rng() * 3) }, (_, k) => {
    const far = k / 3;
    const y0 = horizon - 0.02 - (1 - far) * 0.18 * rng();
    return { y0, draw: ship(rng, 0.15 + rng() * 0.7, y0, 0.42 - far * 0.25, shape, sunSide, house?.field ?? [160, 30, 34]) };
  }).sort((a, b) => a.y0 - b.y0);
  const cliffSide = rng() < 0.5 ? -1 : 1;
  const hasTower = rng() < 0.6;
  const paint = skyOf(sky, sun, cloud, horizon);
  return (x, y) => {
    for (const { draw } of ships) {
      const colour = draw(x, y);
      if (colour) return colour;
    }
    // A headland on one side, with a tower on it.
    const fromSide = cliffSide > 0 ? 1 - x : x;
    const cliffTop = horizon + 0.12 - fromSide * 0.5 + 0.05 * land(x, 0.3);
    if (fromSide < 0.3 && y < cliffTop) {
      // Rock lit on its face to the sun, and grass along its top.
      const rock = mix([120, 108, 88], [70, 92, 50], smoothstep(cliffTop - 0.05, cliffTop - 0.01, y));
      const lit = 0.55 + 0.6 * land(x * 4, y * 4) * (cliffSide === sunSide ? 1 : 0.7) + 0.25 * smoothstep(0.3, 0.05, fromSide);
      return shade(rock, lit);
    }
    if (hasTower && fromSide < 0.12 && Math.abs(fromSide - 0.06) < 0.02 && y < cliffTop + 0.12 && y >= cliffTop - 0.01) return shade(WHITE_STONE, 0.8 + 0.3 * sunSide * Math.sign(fromSide - 0.06));
    if (y < horizon) {
      const depth = (horizon - y) / horizon;
      const swell = waves(x * (1 + depth * 2), y * (3 + depth * 6));
      const crest = smoothstep(isStorm ? 0.6 : 0.68, 0.78, swell) * (0.4 + depth);
      // Where the sun lies on the water.
      const glitter = Math.exp(-((x - sun.x) ** 2) * 30) * smoothstep(0.5, 0.7, swell) * (1 - depth);
      const base = mix(mix(sky.low, sea, 0.6 + 0.4 * depth), shade(sea, 0.7), smoothstep(0.4, 0.2, swell));
      return mix(mix(base, [236, 238, 232], crest), sky.sun, glitter * 0.7);
    }
    return paint(x, y);
  };
}
