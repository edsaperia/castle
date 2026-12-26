import { createRng } from '../rng';
import { metres } from '../scale';
import { clamp01, deriveSeed, hash01, lerp, noiseField, smoothstep } from './noise';
import { createSurface, mix, pick, setPixel, type Colour, type Surface } from './surface';

/** The colour of the picture at a point: x from 0 (left) to 1, y from 0 (bottom) to 1. */
type Scene = (x: number, y: number) => Colour;

const LONG_SIDE = 320;

/** Paints a scene in dabs of a brush, then ages it: varnish, fine cracks and darker corners. */
function paintInOils(seed: number, width: number, height: number, scene: Scene): Surface {
  const surface = createSurface(width, height, metres(1), { tiles: false, roughness: 0.55 });
  const dab = 4;
  const [across, up] = [Math.ceil(width / dab) + 2, Math.ceil(height / dab) + 2];
  const dabs = Array.from({ length: across * up }, (_, k) => {
    const x = ((k % across) - 0.5 + hash01(k, seed)) * dab;
    const y = (Math.floor(k / across) - 0.5 + hash01(k, seed + 1)) * dab;
    const light = 0.92 + 0.16 * hash01(k, seed + 2);
    const [r, g, b] = scene(clamp01(x / width), clamp01(y / height));
    return { x, y, colour: [r * light, g * light, b * light] as Colour };
  });
  const flow = noiseField(width, height, deriveSeed(seed, 'flow'), { cells: [5, 5], octaves: 2 });
  const bristles = noiseField(width, height, deriveSeed(seed, 'bristles'), { cells: [90, 90], octaves: 1 });
  const cracks = noiseField(width, height, deriveSeed(seed, 'cracks'), { cells: [14, 14], octaves: 3 });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const [c, r] = [Math.floor(x / dab) + 1, Math.floor(y / dab) + 1];
      // Dabs are longer than they are wide, and lie along the flow of the brush.
      const turn = flow[i] * Math.PI * 2;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      let nearest = dabs[0];
      let best = Infinity;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const other = dabs[Math.min(Math.max(r + dr, 0), up - 1) * across + Math.min(Math.max(c + dc, 0), across - 1)];
          const [dx, dy] = [x - other.x, y - other.y];
          const distance = ((dx * cos + dy * sin) / 1.7) ** 2 + (dy * cos - dx * sin) ** 2;
          if (distance < best) [best, nearest] = [distance, other];
        }
      }
      const exact = scene((x + 0.5) / width, (y + 0.5) / height);
      const crack = 1 - smoothstep(0, 0.012, Math.abs(cracks[i] - 0.5));
      const corner = 1 - 0.5 * smoothstep(0.42, 0.75, Math.hypot(x / width - 0.5, y / height - 0.5));
      const [red, green, blue] = mix(nearest.colour, exact, 0.35);
      surface.relief[i] = (bristles[i] - 0.5) * 0.7 + Math.min(best, 9) * 0.03 - crack * 0.5;
      setPixel(surface.colour, i, [red * 1.02, green * 0.97, blue * 0.86], corner * (0.92 + 0.16 * bristles[i]) * (1 - 0.18 * crack));
    }
  }
  return surface;
}

/** The size in pixels of a picture `shape` times as wide as it is tall. */
const pixelsFor = (shape: number): [number, number] =>
  shape >= 1 ? [LONG_SIDE, Math.round(LONG_SIDE / shape)] : [Math.round(LONG_SIDE * shape), LONG_SIDE];

/** Hills behind hills, a castle on one of them, water below and trees in front. `shape` is its width over its height. */
export function landscapePicture(seed: number, shape = 1.4): Surface {
  const rng = createRng(deriveSeed(seed, 'design'));
  const size = 256;
  const noise = noiseField(size, size, deriveSeed(seed, 'land'), { cells: [4, 16], octaves: 5 });
  const cloud = noiseField(size, size, deriveSeed(seed, 'cloud'), { cells: [3, 6], octaves: 5 });
  const at = (field: Float32Array, x: number, y: number) =>
    field[Math.min(Math.floor(clamp01(y) * size), size - 1) * size + Math.min(Math.floor(clamp01(x) * size), size - 1)];
  const { high, low, clouds, land } = pick([
    { high: [70, 84, 124], low: [246, 196, 122], clouds: [206, 142, 120], land: [52, 46, 34] },
    { high: [92, 132, 170], low: [222, 222, 196], clouds: [240, 234, 218], land: [50, 60, 32] },
    { high: [66, 70, 90], low: [176, 170, 168], clouds: [112, 106, 122], land: [40, 42, 38] },
  ] as { high: Colour; low: Colour; clouds: Colour; land: Colour }[], rng());
  const sun = { x: 0.15 + rng() * 0.7, y: 0.55 + rng() * 0.15 };
  const ridges = [0.52, 0.42, 0.32].map((base, k) => ({ base, swing: 0.2 - k * 0.03, row: rng() }));
  const ridgeAt = (k: number, x: number) => ridges[k].base + (at(noise, x, ridges[k].row) - 0.5) * ridges[k].swing * 2;
  const castleX = 0.25 + rng() * 0.5;
  const castleFoot = ridgeAt(1, castleX) - 0.02;
  const towers = Array.from({ length: 5 }, (_, k) => ({
    x: castleX + (k - 2) * 0.045 + (rng() - 0.5) * 0.015, half: 0.011 + rng() * 0.01, top: castleFoot + 0.07 + rng() * 0.1, spire: rng() < 0.6,
  }));
  const water = 0.2 + rng() * 0.05;
  const trees = Array.from({ length: 7 }, () => {
    const x = rng() < 0.5 ? rng() * 0.32 : 0.68 + rng() * 0.32;
    return { x, foot: 0.04 + rng() * 0.06, tall: 0.16 + rng() * 0.26, wide: 0.03 + rng() * 0.035 };
  });
  const sky: Scene = (x, y) => {
    const glow = Math.exp(-((x - sun.x) ** 2 * 7 + (y - sun.y) ** 2 * 22));
    const base = mix(mix(low, high, smoothstep(0.4, 1, y)), clouds, smoothstep(0.48, 0.7, at(cloud, x, y)) * 0.85);
    return mix(base, [255, 236, 186], glow * 0.75);
  };
  const isCastle = (x: number, y: number) => {
    if (y < castleFoot - 0.03) return false;
    if (Math.abs(x - castleX) < 0.1 && y < castleFoot + 0.055 + (Math.floor(x * 160) % 2) * 0.01) return true;
    return towers.some(({ x: tx, half, top, spire }) => {
      const ax = Math.abs(x - tx);
      return y < top ? ax < half : spire && ax < (half + 0.005) * (1 - (y - top) / 0.075);
    });
  };
  const land3: Scene = (x, y) => {
    for (let k = 2; k >= 0; k--) {
      const ridge = ridgeAt(k, x);
      if (k === 1 && y >= ridge && isCastle(x, y)) return mix([84, 76, 88], low, 0.12 + 0.3 * smoothstep(-0.1, 0.1, (x - castleX) * Math.sign(sun.x - castleX)));
      if (y >= ridge) continue;
      // Far hills are paler, and each is lighter near its top where the sun reaches.
      const haze = [0.68, 0.4, 0.14][k];
      const lit = 0.8 + 0.5 * at(noise, y, x) + 0.35 * smoothstep(0.08, 0, ridge - y);
      const colour = mix(land, low, haze);
      return [colour[0] * lit, colour[1] * lit, colour[2] * lit];
    }
    return sky(x, y);
  };
  const scene: Scene = (x, y) => {
    for (const { x: tx, foot, tall, wide } of trees) {
      const up = (y - foot) / tall;
      const ragged = 0.7 + 0.7 * at(noise, x * 4 % 1, y * 4 % 1);
      if (up > 0 && up < 0.35 && Math.abs(x - tx) < 0.005) return [34, 26, 18];
      const crown = ((x - tx) / wide) ** 2 + ((up - 0.62) / 0.4) ** 2;
      if (crown < ragged) return mix([26, 32, 18], [92, 88, 42], clamp01((x - tx) / wide * Math.sign(sun.x - tx) * 0.5 + 0.3) * ragged * 0.8);
    }
    if (y < 0.07 + 0.09 * at(noise, x, 0.93)) return mix([30, 26, 16], [96, 82, 44], at(noise, x, y * 3));
    if (y < water) {
      const mirrored = sky(clamp01(x + (at(noise, x, y) - 0.5) * 0.04), clamp01(water + (water - y) * 2.4 + 0.2));
      return mix(mirrored, [30, 40, 52], 0.32 + 0.3 * at(noise, y * 5 % 1, x));
    }
    return land3(x, y);
  };
  const [width, height] = pixelsFor(shape);
  return paintInOils(seed, width, height, scene);
}

/** A robed figure against the dark, lit from one side, its face only suggested. `shape` is its width over its height. */
export function portraitPicture(seed: number, shape = 0.78): Surface {
  const rng = createRng(deriveSeed(seed, 'design'));
  const robe = pick<Colour>([[112, 24, 28], [28, 44, 84], [36, 66, 48], [62, 32, 72], [44, 38, 36]], rng());
  const skin = pick<Colour>([[226, 184, 148], [196, 144, 104], [140, 94, 64], [98, 64, 46]], rng());
  const hair = pick<Colour>([[44, 30, 22], [104, 66, 34], [150, 140, 128], [128, 54, 26]], rng());
  const headwear = pick(['crown', 'hood', 'cap', 'none'] as const, rng());
  const collar = pick(['fur', 'ruff', 'chain'] as const, rng());
  const gold: Colour = [222, 170, 66];
  const side = rng() < 0.5 ? -1 : 1;
  const size = 128;
  const folds = noiseField(size, size, deriveSeed(seed, 'folds'), { cells: [9, 2], octaves: 3 });
  const fold = (x: number, y: number) => folds[Math.min(Math.floor(y * size), size - 1) * size + Math.min(Math.floor(x * size), size - 1)];
  const lit = (colour: Colour, light: number): Colour => [colour[0] * light, colour[1] * light, colour[2] * light];
  const scene: Scene = (px, py) => {
    // Mirrored so that the light always comes from `side`, and measured in heights from the middle of the face.
    const x = (px - 0.5) * shape * side;
    const y = py - 0.63;
    const face = (x / 0.115) ** 2 + (y / 0.155) ** 2;
    const crownBand = headwear === 'crown' && y > 0.09 && y < 0.15 + 0.045 * Math.abs(Math.sin(x * 48)) && Math.abs(x) < 0.125;
    if (crownBand) return lit(gold, 0.55 + 2.6 * Math.max(0, x + 0.1));
    if (headwear === 'cap' && (x / 0.15) ** 2 + ((y - 0.13) / 0.065) ** 2 < 1) return lit(robe, 0.6 + 2.5 * Math.max(0, x + 0.1));
    if (face < 1) {
      const round = Math.sqrt(1 - face);
      let light = clamp01(0.18 + 0.72 * (x / 0.115) * 0.75 + 0.5 * round + 0.12 * (y / 0.155));
      // Eyes in shade, the side of the nose, the mouth and the beard line.
      const eye = Math.exp(-(((Math.abs(x - 0.008) - 0.042) / 0.021) ** 2 + ((y - 0.022) / 0.011) ** 2));
      const brow = Math.exp(-(((Math.abs(x - 0.008) - 0.042) / 0.028) ** 2 + ((y - 0.046) / 0.007) ** 2));
      const nose = Math.exp(-(((x + 0.006) / 0.01) ** 2 + ((y + 0.02) / 0.036) ** 2));
      const mouth = Math.exp(-(((x - 0.006) / 0.03) ** 2 + ((y + 0.078) / 0.007) ** 2));
      light *= 1 - 0.7 * eye - 0.4 * brow - 0.3 * nose - 0.45 * mouth;
      return mix(lit(skin, light), [120, 34, 28], mouth * 0.35);
    }
    const headCover = (x / 0.155) ** 2 + ((y - 0.01) / 0.2) ** 2;
    const shoulders = -0.19 - 1.5 * Math.max(0, Math.abs(x) - 0.07) ** 1.5;
    if (y < shoulders) {
      const light = clamp01(0.3 + 1.1 * x + 0.9 * (fold(px, py) - 0.35));
      const opening = Math.abs(x) - 0.03 - (-0.19 - y) * 0.42;
      if (collar === 'fur' && Math.abs(opening) < 0.035) return lit([222, 208, 180], light * 1.25 * (fold(py, px) > 0.62 ? 0.35 : 1));
      if (collar === 'ruff' && y > -0.255) return lit([238, 232, 214], (0.45 + 1.6 * Math.max(0, x + 0.1)) * (0.78 + 0.22 * Math.sin(x * 170)));
      if (collar === 'chain' && Math.abs(Math.hypot(x, (y + 0.19) * 0.8) - 0.15) < 0.011) return lit(gold, 0.6 + 0.7 * Math.abs(Math.sin(x * 90)));
      return lit(robe, light * 1.5);
    }
    if (headwear === 'hood' && headCover < 1.25) return lit(robe, 0.45 + 2 * Math.max(0, x + 0.06));
    if (headCover < 0.86 && (y > -0.1 || headwear !== 'cap')) return lit(hair, 0.4 + 2 * Math.max(0, x + 0.08));
    if (Math.abs(x) < 0.062 && y < 0) return lit(skin, clamp01(0.3 + 3.4 * x));
    const behind = lerp(0.35, 1.25, Math.exp(-((x + 0.22) ** 2 + (y + 0.05) ** 2) * 9));
    return lit([78, 60, 40], behind * (0.8 + 0.4 * fold(py, px)));
  };
  const [width, height] = pixelsFor(shape);
  return paintInOils(seed, width, height, scene);
}
