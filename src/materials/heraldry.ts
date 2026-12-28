import type { Arms } from './flags';
import { deeper } from './livery';
import { createRng } from '../rng';
import { metres } from '../scale';
import { brushwork } from './brushwork';
import { deriveSeed, noiseField } from './noise';
import { createSurface, mix, pick, setPixel, type Colour, type Surface } from './surface';

/** Whether a point is on a shape. The shape is centred on 0, 0 and reaches about 1 up and down. */
export type Figure = (x: number, y: number) => boolean;

export const fleurDeLis: Figure = (x, y) => {
  const ax = Math.abs(x);
  // The band, the tall middle petal and its tail, and a curling petal and foot on each side.
  if (Math.abs(y + 0.25) < 0.08) return ax < 0.42;
  if (y > -0.25) {
    if (ax < 0.26 * Math.max(0, 1 - ((y - 0.38) / 0.62) ** 2) + (y < 0.1 ? 0.08 : 0)) return true;
    const outer = Math.hypot(ax - 0.48, y - 0.14) < 0.42;
    const inner = Math.hypot(ax - 0.62, y - 0.02) < 0.3;
    return outer && !inner && ax > 0.2;
  }
  if (ax < 0.15 * (1 - ((y + 0.45) / 0.52) ** 2)) return true;
  return Math.hypot(ax - 0.36, y + 0.36) < 0.24 && Math.hypot(ax - 0.44, y + 0.48) > 0.2 && ax > 0.12;
};

export const quatrefoil: Figure = (x, y) => {
  const [ax, ay] = [Math.abs(x), Math.abs(y)];
  const petals = Math.min(Math.hypot(ax - 0.5, ay), Math.hypot(ax, ay - 0.5)) < 0.44;
  const eye = Math.hypot(x, y);
  return petals && (eye < 0.16 || eye > 0.26);
};

export const cross: Figure = (x, y) => {
  const [ax, ay] = [Math.abs(x), Math.abs(y)];
  // Arms that widen towards their ends.
  return (ax < 0.9 && ay < 0.1 + 0.26 * ax * ax) || (ay < 0.9 && ax < 0.1 + 0.26 * ay * ay);
};

export const tower: Figure = (x, y) => {
  const ax = Math.abs(x);
  const wall = y > -0.85 && y < 0.3 && ax < 0.5;
  const top = y >= 0.3 && y < 0.55 && ax < 0.64;
  const battlements = y >= 0.55 && y < 0.82 && ax < 0.64 && (ax < 0.15 || ax > 0.4);
  const door = ax < 0.17 && y < -0.35 && (y < -0.5 || Math.hypot(ax, y + 0.5) < 0.17);
  const slit = ax < 0.06 && y > -0.1 && y < 0.18;
  return (wall || top || battlements) && !door && !slit;
};

export const star: Figure = (x, y) => {
  const turn = Math.PI / 4;
  const angle = Math.abs((((Math.atan2(y, x) % turn) + turn) % turn) - turn / 2) / (turn / 2);
  return Math.hypot(x, y) < 0.4 + 0.5 * angle ** 1.5;
};

/** What heraldic cloth is dyed and painted with: a field in one or two colours, and its figures in a metal. */
export const HERALDIC_COLOURS: readonly Colour[] = [[138, 28, 34], [30, 52, 108], [30, 84, 56], [40, 36, 40], [92, 36, 88]];
export const HERALDIC_METALS: readonly Colour[] = [[214, 170, 74], [222, 212, 188]];
export const FIGURES: readonly Figure[] = [fleurDeLis, cross, tower, star, quatrefoil];

/**
 * Painted cloth, twice as tall as it is wide: a divided field with one figure on it. It does not repeat. Given a house's
 * arms, it carries those, deeper as cloth indoors is (#213); otherwise its own, rolled from the seed.
 */
export function bannerCloth(seed: number, arms?: Arms): Surface {
  // A house's banners are painted for each castle of theirs, so at half the pixels; a seed's own once for every castle.
  const [width, height] = arms ? [128, 256] : [256, 512];
  const surface = createSurface(width, height, metres(1), { tiles: false, roughness: 1 });
  const rng = createRng(deriveSeed(seed, 'design'));
  const rolledField = pick(HERALDIC_COLOURS, rng());
  const rolled = {
    field: rolledField,
    second: pick(HERALDIC_COLOURS.filter((colour) => colour !== rolledField), rng()),
    metal: pick(HERALDIC_METALS, rng()),
    division: pick(['plain', 'halves', 'quarters', 'chevron', 'slope'] as const, rng()),
    figure: pick(FIGURES, rng()),
  };
  // A house's banner: its field and second deeper, its metal, and its beast, the field divided by a chevron of the second.
  const { field, second, metal, division, figure } = arms
    ? { field: deeper(arms.field, 0.82), second: deeper(arms.second, 0.82), metal: arms.metal, division: 'chevron' as const, figure: arms.figure }
    : rolled;
  const threads = noiseField(width, height, deriveSeed(seed, 'threads'), { cells: [100, 200], octaves: 1 });
  const fade = noiseField(width, height, deriveSeed(seed, 'fade'), { cells: [2, 4], octaves: 5 });
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const i = row * width + column;
      const x = ((column + 0.5) / width) * 2 - 1;
      const y = ((row + 0.5) / height) * 4 - 2;
      const isSecond = {
        plain: false,
        halves: x > 0,
        quarters: x > 0 !== y > 0.2,
        chevron: y < -0.55 - Math.abs(x) * 0.8,
        slope: y < x * 1.4 - 0.3,
      }[division];
      let colour = isSecond ? second : field;
      const edge = Math.abs(x);
      if (edge > 0.94 || (edge > 0.84 && edge < 0.88)) colour = metal;
      if (figure(x / 0.66, (y - 0.35) / 0.66)) colour = metal;
      const weave = (column + row) % 2 ? 0.5 : -0.5;
      surface.relief[i] = weave + threads[i];
      setPixel(surface.colour, i, mix(colour, [150, 130, 104], fade[i] * 0.28), 0.76 + 0.36 * threads[i]);
    }
  }
  return brushwork(surface, deriveSeed(seed, 'brushwork'), { stroke: 8, strength: 0.5, broken: 0.6 });
}
