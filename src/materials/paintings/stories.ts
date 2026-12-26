// Pictures with people doing something: a hunt, a battle under banners, and a quiet scene of devotion on a gold ground.
// None is taken from any real work: each is put together from figures and land by its seed.
import { createRng } from '../../rng';
import type { Arms } from '../flags';
import { hare, hound, rider, stag } from '../figures';
import { clamp01, deriveSeed, smoothstep } from '../noise';
import { mix, pick, type Colour } from '../surface';
import type { Scene } from './oils';
import { figure, first, ridge, sampler, SEASON_COLOURS, shade, SKIES, skyOf, treeAt } from './scenery';

const COATS: readonly Colour[] = [[222, 208, 176], [150, 96, 56], [96, 66, 48], [60, 44, 36], [176, 140, 96]];
const CLOTHES: readonly Colour[] = [[150, 34, 36], [40, 60, 110], [50, 90, 56], [170, 130, 50], [90, 50, 100]];
const FLESH: Colour = [222, 178, 142];
const DARK: Colour = [36, 28, 24];
const GOLD: Colour = [214, 168, 70];

/** Riders, hounds and a stag running through a wood's edge. */
export function huntScene(seed: number, shape: number): Scene {
  const rng = createRng(deriveSeed(seed, 'hunt'));
  const land = sampler(seed, 'land', [4, 12], 4);
  const cloud = sampler(seed, 'cloud', [3, 6], 5);
  const rag = sampler(seed, 'leaves', [8, 8], 3);
  const season = pick(['summer', 'autumn', 'autumn', 'spring'] as const, rng());
  const colours = SEASON_COLOURS[season];
  const sky = pick(SKIES.slice(0, 3), rng());
  const sun = { x: 0.2 + rng() * 0.6, y: 0.7 };
  const sunSide = Math.sign(sun.x - 0.5) || 1;
  const horizon = 0.5 + rng() * 0.06;
  const hill = ridge(land, horizon, 0.05, rng());
  const flip = rng() < 0.5;
  const ahead = (x: number) => (flip ? 1 - x : x);
  const quarry = rng() < 0.7 ? stag([158, 104, 62], [222, 208, 176]) : hare([176, 140, 96], [230, 220, 200]);
  const isStag = quarry.length > 2;
  const figures = [
    figure(quarry, [ahead(0.78), isStag ? 0.3 : 0.2], isStag ? 0.3 : 0.12, shape, DARK, flip),
    ...Array.from({ length: 3 + Math.floor(rng() * 3) }, (_, k) => figure(hound(pick(COATS, rng()), pick(CLOTHES, rng())), [ahead(0.5 + k * 0.07 + rng() * 0.05), 0.12 + rng() * 0.1], 0.13, shape, DARK, flip)),
    ...Array.from({ length: 1 + Math.floor(rng() * 2) }, (_, k) => figure(rider(pick(COATS, rng()), pick(CLOTHES, rng()), pick(CLOTHES, rng()), FLESH, k === 0 ? 'spear' : pick(['spear', 'bird'] as const, rng()), GOLD), [ahead(0.26 + k * 0.16), 0.3 - k * 0.04], 0.34, shape, DARK, flip)),
  ];
  const wood = Array.from({ length: 9 }, () => treeAt(rng(), horizon - 0.06 + rng() * 0.08, 0.25 + rng() * 0.25, (0.04 + rng() * 0.04) / shape, pick(colours.leaves, rng()), [52, 40, 30], rag, sunSide));
  const paint = skyOf(sky, sun, cloud, horizon);
  return (x, y) => {
    const front = first(figures, x, y);
    if (front) return front;
    if (y < hill(x) - 0.04) return shade(colours.grass, 0.65 + 0.45 * land(x * 2, y * 3) + 0.2 * smoothstep(0.1, 0.4, y));
    const tree = first(wood, x, y);
    if (tree) return mix(tree, sky.low, 0.15);
    if (y < hill(x)) return mix(colours.far, sky.low, 0.3);
    return paint(x, y);
  };
}

/** Ranks under the banners of two houses on a smoky field, a castle beyond. */
export function battleScene(seed: number, shape: number, houses: readonly Arms[] = []): Scene {
  const rng = createRng(deriveSeed(seed, 'battle'));
  const land = sampler(seed, 'land', [4, 12], 4);
  const smoke = sampler(seed, 'smoke', [4, 4], 5);
  const cloud = sampler(seed, 'cloud', [3, 6], 5);
  const sky = pick([SKIES[2], SKIES[3], SKIES[0]], rng());
  const sun = { x: 0.2 + rng() * 0.6, y: 0.75 };
  const horizon = 0.5 + rng() * 0.05;
  const hill = ridge(land, horizon, 0.04, rng());
  const sides = [0, 1].map((k) => {
    const arms = houses[k];
    return { field: arms?.field ?? pick(CLOTHES, rng()), metal: arms?.metal ?? GOLD };
  });
  const riders = Array.from({ length: 6 + Math.floor(rng() * 4) }, (_, k) => {
    const isLeft = k % 2 === 0;
    const { field, metal } = sides[isLeft ? 0 : 1];
    const x = isLeft ? 0.1 + rng() * 0.36 : 0.54 + rng() * 0.36;
    const y = 0.12 + rng() * 0.22;
    return { y, draw: figure(rider(pick(COATS, rng()), field, [150, 152, 160], [170, 170, 176], rng() < 0.4 ? 'banner' : 'spear', metal), [x, y], 0.26 - y * 0.25, shape, DARK, !isLeft) };
  }).sort((a, b) => a.y - b.y);
  // Foot soldiers far off: rows of small dark figures with upright spears.
  const ranks = [0, 1].map((k) => ({ from: k === 0 ? 0.05 : 0.55, to: k === 0 ? 0.45 : 0.95, y: horizon - 0.08 - rng() * 0.04, colour: sides[k].field }));
  const banners = Array.from({ length: 4 }, (_, k) => ({ x: k < 2 ? 0.12 + k * 0.18 + rng() * 0.05 : 0.6 + (k - 2) * 0.18 + rng() * 0.05, side: k < 2 ? 0 : 1 }));
  const paint = skyOf(sky, sun, cloud, horizon);
  return (x, y) => {
    for (const { draw } of riders) {
      const colour = draw(x, y);
      if (colour) return colour;
    }
    for (const { from, to, y: base, colour } of ranks) {
      if (x < from || x > to || y < base - 0.03 || y > base + 0.12) continue;
      const u = ((x - from) * shape) / 0.012;
      const inRank = y < base + 0.02 && Math.abs((u % 1) - 0.5) < 0.32;
      const spear = Math.abs((u % 1) - 0.5) < 0.08 && y < base + 0.08 && Math.floor(u) % 2 === 0;
      if (inRank) return shade(colour, 0.5 + 0.3 * smoothstep(base - 0.03, base + 0.02, y));
      if (spear) return [80, 70, 60];
    }
    for (const { x: bx, side } of banners) {
      const pole = Math.abs((x - bx) * shape) < 0.003 && y < horizon + 0.12 && y > horizon - 0.1;
      if (pole) return [60, 48, 36];
      const [u, v] = [((x - bx) * shape) / 0.06, (y - horizon - 0.07) / 0.05];
      if (u > 0 && u < 1 && v > -1 && v < 1 - 0.15 * Math.sin(u * 6)) return shade(Math.abs(v) < 0.3 ? sides[side].metal : sides[side].field, 0.8 + 0.25 * Math.sin(u * 8 + v));
    }
    // Smoke drifts over the field.
    const haze = smoothstep(0.5, 0.75, smoke(x, y * 1.5)) * (0.5 + 0.5 * smoothstep(0.1, horizon, y)) * 0.75;
    let colour: Colour;
    if (y < hill(x)) colour = shade(mix([96, 96, 50], [130, 116, 70], land(x * 3, y * 3)), 0.65 + 0.4 * smoothstep(0, horizon, y));
    else colour = paint(x, y);
    return mix(colour, [176, 164, 150], haze);
  };
}

/** A robed figure: a halo, a head, a mantle falling wide to the ground, and hands together or one raised. */
function robedFigure(cx: number, headY: number, size: number, mantle: Colour, under: Colour, pose: 'praying' | 'blessing' | 'seated', tooling: (x: number, y: number) => number) {
  const foot = 0.11;
  return (x: number, y: number): Colour | undefined => {
    const [dx, dy] = [(x - cx) / size, (y - headY) / size];
    if (Math.abs(dx) > 5 || dy > 1.4 || y < foot) return undefined;
    const halo = Math.hypot(dx, dy);
    if (halo < 1.3 && halo > 1.15) return shade(GOLD, 0.7);
    if ((dx / 0.7) ** 2 + (dy / 0.92) ** 2 < 1) {
      const eyes = Math.abs(dy - 0.1) < 0.07 && Math.abs(Math.abs(dx) - 0.27) < 0.11;
      if (eyes) return [80, 50, 40];
      if (Math.abs(dy + 0.45) < 0.05 && Math.abs(dx) < 0.18) return [150, 80, 70];
      return shade(FLESH, 0.65 + 0.5 * clamp01(0.5 + dx * 0.5));
    }
    if ((dx / 1.1) ** 2 + ((dy - 0.1) / 1.3) ** 2 < 1) return shade(mantle, 0.8);
    if (halo < 1.6) return shade(GOLD, 0.95 + 0.25 * tooling(x * 3, y * 3));
    const down = -dy - 1;
    // Seated, the mantle spreads over the knees two thirds of the way down.
    const spread = pose === 'seated' ? 0.22 + 0.2 * smoothstep(5, 7, down) : 0.22;
    const half = 1 + down * spread;
    if (down > 0 && Math.abs(dx) < half) {
      const fold = Math.sin((dx / half) * 6 + down * 0.4);
      if (pose === 'praying' && Math.hypot(dx, down - 2.2) < 0.45) return shade(FLESH, 0.8);
      if (pose !== 'praying' && Math.hypot(dx - 0.5, down - 3) < 0.4) return shade(FLESH, 0.8);
      return shade(Math.abs(dx) < half * 0.28 ? under : mantle, 0.55 + 0.25 * fold + 0.2 * clamp01(0.5 + dx * 0.3));
    }
    // A hand raised in blessing, beside the shoulder.
    if (pose === 'blessing' && Math.hypot(dx + 1.5, down - 0.6) < 0.3) return shade(FLESH, 0.85);
    if (pose === 'blessing' && Math.abs(dx + 1.2 - (down - 0.6) * -0.5) < 0.3 && down > 0.6 && down < 1.6) return shade(mantle, 0.7);
    return undefined;
  };
}

/**
 * A quiet scene of devotion on a gold ground: under an arch, one robed figure with a halo, standing or seated, perhaps
 * with two smaller figures beside it or two kneeling before it, lilies, and stars, gold or a far land behind.
 */
export interface DevotionalParts {
  company: 'alone' | 'three' | 'kneeling';
  pose: 'praying' | 'blessing' | 'seated';
  arch: 'pointed' | 'round';
  /** The mantle's colour, for panels that should match. */
  mantle: Colour;
}

export function devotionalScene(seed: number, shape: number, asked: Partial<DevotionalParts> = {}): Scene {
  const rng = createRng(deriveSeed(seed, 'devotion'));
  const tooling = sampler(seed, 'tooling', [24, 24], 2);
  const land = sampler(seed, 'land', [4, 8], 4);
  // Everything is rolled whether it is asked for or not, so that asking for one part leaves the rest as they were.
  const rolled = {
    mantle: pick<Colour>([[34, 56, 120], [40, 70, 130], [120, 30, 34], [40, 90, 70]], rng()),
    arch: pick(['pointed', 'round'] as const, rng()),
    behind: pick(['stars', 'gold', 'land'] as const, rng()),
    company: pick(['alone', 'three', 'kneeling', 'kneeling'] as const, rng()),
    pose: pick(['praying', 'blessing', 'seated'] as const, rng()),
  };
  const { mantle, arch, behind, company, pose } = { ...rolled, ...asked };
  const under: Colour = mantle[2] > 100 ? [150, 36, 40] : [40, 60, 120];
  const hasLilies = rng() < 0.6;
  const figures = [robedFigure(0, pose === 'seated' ? 0.62 : 0.7, company === 'three' ? 0.04 : 0.05, mantle, under, pose, tooling)];
  if (company === 'three') for (const k of [-1, 1]) figures.push(robedFigure(k * 0.25 * shape, 0.56, 0.034, pick(CLOTHES, rng()), pick(CLOTHES, rng()), 'praying', tooling));
  const kneelers = company === 'kneeling' ? [-1, 1].map((k) => ({ x: k * 0.28 * shape, robe: pick(CLOTHES, rng()), facing: -k })) : [];
  const meadow: Colour = [64, 86, 50];
  const archHalf = 0.42 * shape;
  const spring = arch === 'pointed' ? 0.7 : 1 - archHalf - 0.04;
  const archOf = (ax: number, y: number, inset: number) => y < spring || (arch === 'pointed' ? Math.hypot(ax + archHalf * 0.6, y - spring) < archHalf * 1.6 - inset : Math.hypot(ax, y - spring) < archHalf - inset);
  return (px, py) => {
    const x = (px - 0.5) * shape;
    const ax = Math.abs(x);
    if (ax > archHalf || !archOf(ax, py, 0)) return shade(GOLD, 0.8 + 0.3 * tooling(px * 2, py * 2));
    if (ax > archHalf - 0.02 || !archOf(ax, py, 0.02)) return [120, 40, 34];
    for (const one of figures) {
      const colour = one(x, py);
      if (colour) return colour;
    }
    if (pose === 'seated' && ax < 0.13 && py > 0.12 && py < 0.8) return shade(py > 0.76 ? GOLD : [130, 40, 40], 0.7 + 0.2 * Math.sin(py * 120) * Math.sin(x * 120));
    for (const { x: kx, robe, facing } of kneelers) {
      const dx = (x - kx) * facing;
      if (Math.hypot(dx - 0.015, py - 0.33) < 0.024) return shade(FLESH, 0.75);
      if ((dx / 0.05) ** 2 + ((py - 0.2) / 0.1) ** 2 < 1 && py > 0.1) return shade(robe, 0.55 + 0.3 * Math.sin(dx * 60));
    }
    if (hasLilies) {
      const lx = ax - archHalf * 0.78;
      if (Math.abs(lx) < 0.003 && py < 0.4 && py > 0.1) return [60, 90, 40];
      for (const ly of [0.3, 0.36, 0.41]) if (Math.hypot(lx - (ly - 0.3) * 0.2, py - ly) < 0.016) return [238, 234, 220];
    }
    if (py < 0.12) return shade(meadow, 0.7 + 0.5 * tooling(px, py * 3));
    if (behind === 'gold') return shade(GOLD, 0.85 + 0.3 * tooling(px * 4, py * 4));
    if (behind === 'land') {
      const hills = 0.3 + 0.08 * land(px, 0.5);
      if (py < hills) return shade(mix([70, 96, 60], [140, 150, 120], (py - 0.12) / 0.3), 0.8 + 0.3 * land(px * 3, py * 3));
      return mix([220, 214, 190], [70, 100, 150], smoothstep(hills, 0.9, py));
    }
    // A night-blue ground behind, sewn with small gold stars.
    const [sx, sy] = [(x * 30 + 30) % 1, (py * 30) % 1];
    if (Math.floor(x * 30 + 30) % 2 === Math.floor(py * 30) % 2 && Math.hypot(sx - 0.5, sy - 0.5) < 0.12) return shade(GOLD, 0.8);
    return mix([30, 40, 80], [50, 40, 60], py);
  };
}
