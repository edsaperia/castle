// Things on a table against the dark: fruit, flowers in a jug, a goblet, game and bread, lit from one side.
import { createRng } from '../../rng';
import { clamp01, deriveSeed, smoothstep } from '../noise';
import { mix, pick, type Colour } from '../surface';
import type { Scene } from './oils';
import { sampler, shade } from './scenery';

type Thing = (x: number, y: number) => Colour | undefined;

const FRUITS: readonly Colour[] = [[176, 40, 30], [196, 160, 52], [120, 150, 50], [210, 120, 40], [80, 30, 60]];
const BLOOMS: readonly Colour[] = [[220, 210, 196], [196, 40, 52], [230, 180, 60], [150, 80, 150], [236, 150, 160]];

export function stillLifeScene(seed: number, shape: number): Scene {
  const rng = createRng(deriveSeed(seed, 'still life'));
  const grain = sampler(seed, 'grain', [5, 5], 4);
  const folds = sampler(seed, 'cloth', [10, 2], 3);
  const side = rng() < 0.5 ? -1 : 1;
  const table = 0.26 + rng() * 0.1;
  const cloth: Colour = pick([[226, 220, 204], [120, 28, 34], [36, 56, 86], [60, 80, 50]], rng());
  const clothEnd = side > 0 ? 0.25 + rng() * 0.25 : 0.5 + rng() * 0.25;
  /** A ball lit from the light's side, with a bright spot and a shadow on the table under it. */
  const sphere = (cx: number, cy: number, r: number, colour: Colour, shine = 0.6): Thing => (x, y) => {
    const [dx, dy] = [((x - cx) * shape) / r, (y - cy) / r];
    const d = dx * dx + dy * dy;
    if (d > 1) return undefined;
    const nz = Math.sqrt(1 - d);
    const light = Math.max(0, dx * side * 0.6 + dy * 0.5 + nz * 0.62);
    const spot = Math.max(0, (dx * side * 0.5 + dy * 0.45 + nz * 0.75)) ** 30 * shine;
    return mix(shade(colour, 0.22 + 0.95 * light), [255, 246, 226], spot);
  };
  const things: Thing[] = [];
  const shadows: { x: number; r: number }[] = [];
  // A goblet or a jug at the back, a bunch of flowers in it, perhaps.
  const vesselX = 0.5 + (rng() - 0.5) * 0.3;
  const isGoblet = rng() < 0.5;
  const metal: Colour = pick([[214, 170, 74], [200, 200, 206], [150, 100, 60]], rng());
  const hasFlowers = !isGoblet && rng() < 0.75;
  if (hasFlowers) {
    const blooms = Array.from({ length: 9 + Math.floor(rng() * 8) }, () => ({ x: vesselX + (rng() - 0.5) * 0.36 / shape, y: table + 0.42 + rng() * 0.3, r: 0.03 + rng() * 0.03, colour: pick(BLOOMS, rng()), turn: rng() * 6 }));
    things.push((x, y) => {
      for (const { x: bx, y: by, r, colour, turn } of blooms) {
        const [dx, dy] = [((x - bx) * shape) / r, (y - by) / r];
        const d = Math.hypot(dx, dy);
        if (d > 1.1) continue;
        const petals = 0.75 + 0.25 * Math.cos(Math.atan2(dy, dx) * 6 + turn);
        if (d < petals) return d < 0.25 ? [120, 90, 30] : shade(colour, 0.5 + 0.6 * clamp01(0.5 + dx * side * 0.4 + dy * 0.3) * (0.8 + 0.2 * petals));
      }
      return undefined;
    });
    // Stems and leaves.
    things.push((x, y) => {
      if (y < table + 0.3 || y > table + 0.7) return undefined;
      for (const { x: bx, y: by } of blooms) {
        if (y > by) continue;
        const t = (y - table - 0.3) / (by - table - 0.3);
        const sx = vesselX + (bx - vesselX) * t;
        if (Math.abs(x - sx) * shape < 0.004) return [60, 84, 40];
        if (Math.abs((x - sx) * shape - 0.02 * Math.sin(t * 9)) < 0.012 * Math.sin(t * Math.PI) && Math.abs(t - 0.5) < 0.2) return [70, 100, 44];
      }
      return undefined;
    });
  }
  // The vessel.
  things.push((x, y) => {
    const ax = Math.abs(x - vesselX) * shape;
    const up = y - table;
    let half: number;
    if (isGoblet) half = up < 0.012 ? 0.06 : up < 0.14 ? 0.012 + 0.03 * smoothstep(0.1, 0.14, up) : up < 0.26 ? 0.06 + 0.02 * Math.sin(((up - 0.14) / 0.12) * Math.PI * 0.5) : 0;
    else half = up < 0.32 ? 0.07 + 0.04 * Math.sin((up / 0.32) * Math.PI) - 0.03 * smoothstep(0.22, 0.32, up) : 0;
    if (up < 0 || ax > half) return undefined;
    const nx = (x - vesselX) * shape / half;
    const light = 0.25 + 0.9 * Math.max(0, nx * side * 0.7 + 0.5);
    const stripe = Math.abs(nx * side - 0.5) < 0.12 ? 1.6 : 1;
    return shade(isGoblet ? metal : pick<Colour>([[150, 110, 70], [70, 90, 110], [200, 194, 180]], grain(0.1, 0.1)), light * stripe);
  });
  // Fruit in front, a few touching.
  const count = 3 + Math.floor(rng() * 5);
  for (let k = 0; k < count; k++) {
    const r = 0.04 + rng() * 0.035;
    const x = 0.2 + rng() * 0.6;
    const isGrapes = rng() < 0.2;
    const colour = pick(FRUITS, rng());
    shadows.push({ x, r });
    if (isGrapes) {
      for (let g = 0; g < 9; g++) things.unshift(sphere(x + ((g % 3) - 1) * r * 0.55 / shape, table + r * 0.3 + Math.floor(g / 3) * r * 0.45, r * 0.32, [70, 40, 80], 0.9));
    } else {
      things.unshift(sphere(x, table + r * 0.85, r, colour));
    }
  }
  // Game hanging from a nail, or a loaf, now and then.
  const extra = pick(['bird', 'loaf', 'none'] as const, rng());
  const extraX = vesselX + (vesselX > 0.5 ? -0.28 : 0.28);
  if (extra === 'loaf') things.unshift(sphere(extraX, table + 0.03, 0.07, [180, 130, 70], 0.1));
  if (extra === 'bird') {
    // A bird hung by its feet from a nail: its body, then its neck and head hanging down.
    const top = Math.min(0.95, table + 0.62);
    things.push((x, y) => {
      const [dx, dy] = [(x - extraX) * shape, y - top];
      if (Math.abs(dx) < 0.003 && dy < 0 && dy > -0.06) return [70, 56, 40];
      const body = (dx / 0.055) ** 2 + ((dy + 0.13) / 0.075) ** 2 < 1;
      const neck = Math.abs(dx - 0.01) < 0.012 && dy < -0.19 && dy > -0.27;
      const head = Math.hypot(dx - 0.012, dy + 0.29) < 0.022;
      const wing = ((dx + 0.04) / 0.03) ** 2 + ((dy + 0.12) / 0.09) ** 2 < 1;
      if (!(body || neck || head || wing)) return undefined;
      const colour: Colour = head || neck ? [40, 84, 62] : wing ? [96, 80, 66] : [130, 102, 76];
      return shade(colour, 0.5 + 0.6 * clamp01(0.5 + dx * side * 8));
    });
  }
  const back: Colour = pick([[40, 34, 28], [30, 32, 30], [56, 44, 32]], rng());
  return (x, y) => {
    for (const thing of things) {
      const colour = thing(x, y);
      if (colour) return colour;
    }
    if (y < table) {
      const shadow = shadows.reduce((most, { x: sx, r }) => Math.max(most, Math.exp(-((((x - sx - side * -0.03) * shape) / (r * 1.6)) ** 2) - ((table - y) / 0.04) ** 2)), 0);
      const isCloth = side > 0 ? x < clothEnd : x > clothEnd;
      const front = table - y < 0.02 ? 1.15 : 0.85;
      const surface = isCloth ? shade(cloth, 0.6 + 0.5 * folds(x, y)) : shade([96, 62, 36], 0.7 + 0.4 * grain(x * 6, y));
      return shade(surface, front * (1 - 0.55 * shadow) * (0.7 + 0.4 * clamp01(0.5 + (x - 0.5) * side)));
    }
    // Dark behind, lighter where the light falls.
    return shade(back, 0.7 + 0.9 * Math.exp(-(((x - 0.5 - side * 0.2) * shape) ** 2 + (y - 0.6) ** 2) * 4) + 0.15 * grain(x, y));
  };
}
