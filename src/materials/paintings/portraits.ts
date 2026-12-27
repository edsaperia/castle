// A bust of someone, lit from one side: a face of its own, hair, headwear, costume and what is behind them.
import { createRng } from '../../rng';
import type { Arms } from '../flags';
import { clamp01, deriveSeed, smoothstep } from '../noise';
import { mix, pick, type Colour } from '../surface';
import type { Scene } from './oils';
import { sampler, shade } from './scenery';

const SKINS: readonly Colour[] = [[232, 192, 160], [214, 170, 132], [190, 140, 100], [150, 102, 70], [104, 70, 50]];
const HAIRS: readonly Colour[] = [[40, 28, 20], [86, 54, 30], [128, 82, 40], [176, 136, 80], [150, 140, 128], [120, 50, 24], [210, 204, 190]];
const CLOTHS: readonly Colour[] = [[112, 24, 28], [28, 44, 84], [36, 66, 48], [62, 32, 72], [40, 36, 36], [120, 84, 40], [20, 20, 24]];
const GOLD: Colour = [222, 170, 66];
const LINEN: Colour = [236, 230, 214];

const HAIR_STYLES = ['short', 'long', 'bald', 'bob', 'curls'] as const;
const HEADWEAR = ['none', 'none', 'crown', 'hood', 'cap', 'veil', 'feathered hat', 'circlet'] as const;
const COLLARS = ['plain', 'fur', 'ruff', 'chain', 'armour', 'lace'] as const;
const BACKGROUNDS = ['dark', 'curtain', 'window', 'wall'] as const;

export interface Sitter {
  skin: Colour; hair: Colour; eyes: Colour; robe: Colour; trim: Colour;
  hairStyle: (typeof HAIR_STYLES)[number]; headwear: (typeof HEADWEAR)[number]; collar: (typeof COLLARS)[number]; background: (typeof BACKGROUNDS)[number];
  hasBeard: boolean; age: number;
  /** Which way the face is turned, -1 to 1, and the light's side. */
  turn: number; side: 1 | -1;
  /** The face's breadth and length, and the jaw's narrowing. */
  broad: number; long: number; jaw: number;
}

/** Someone to paint, from a seed. A house's portrait wears its colours, and its arms hang behind. */
export function sitterOf(seed: number, house?: Arms): Sitter {
  const rng = createRng(deriveSeed(seed, 'sitter'));
  const hasBeard = rng() < 0.4;
  const headwear = pick(HEADWEAR, rng());
  const robe = house ? house.field : pick(CLOTHS, rng());
  return {
    skin: pick(SKINS, rng()), hair: pick(HAIRS, rng()), eyes: pick<Colour>([[60, 40, 26], [70, 90, 110], [80, 96, 60], [40, 30, 24]], rng()),
    robe, trim: house ? house.metal : pick<Colour>([GOLD, LINEN, [60, 40, 30], pick(CLOTHS, rng())], rng()),
    hairStyle: headwear === 'veil' ? 'long' : pick(HAIR_STYLES, rng()), headwear: hasBeard && headwear === 'veil' ? 'cap' : headwear,
    collar: pick(COLLARS, rng()), background: pick(BACKGROUNDS, rng()), hasBeard, age: rng(),
    turn: (rng() - 0.5) * 0.6, side: rng() < 0.5 ? -1 : 1,
    broad: 0.1 + rng() * 0.025, long: 0.135 + rng() * 0.025, jaw: 0.15 + rng() * 0.3,
  };
}

/** A small shield of a house's arms, `x` and `y` -1 to 1 across it: its colour, or nothing outside it. */
export function shieldOfArms(arms: Arms, x: number, y: number): Colour | undefined {
  const down = 0.2 - y;
  const inside = y < 1 && Math.abs(x) < 1 && (down < 0 || Math.hypot(Math.abs(x) + 0.95, down * 1.05) < 1.95);
  if (!inside) return undefined;
  if (Math.abs(x) > 0.9 || y > 0.9) return shade(arms.metal, 0.8);
  if (arms.figure(x / 0.55, (y - 0.05) / 0.55)) return arms.metal;
  const isSecond = { plain: false, halves: x > 0, stripe: Math.abs(x) < 0.3, sides: Math.abs(x) > 0.64 }[arms.division];
  return isSecond ? arms.second : arms.field;
}

export function portraitScene(seed: number, shape: number, house?: Arms): Scene {
  const s = sitterOf(seed, house);
  const folds = sampler(seed, 'folds', [7, 2], 3);
  const grain = sampler(seed, 'grain', [6, 6], 4);
  const strands = sampler(seed, 'strands', [40, 6], 2);
  const { side, turn, broad, long, jaw } = s;
  const [hx, hy] = [turn * 0.04, 0.64];
  // The light comes from above and to the side.
  const [lx, ly, lz] = [side * 0.62, 0.45, 0.64];
  const skin = s.age > 0.8 ? mix(s.skin, [200, 180, 170], 0.15) : s.skin;
  const hair = s.age > 0.85 ? mix(s.hair, [200, 196, 190], 0.6) : s.hair;
  const back = {
    dark: [64, 50, 36] as Colour, curtain: shade(pick(CLOTHS, grain(0.3, 0.7)), 0.9), window: [70, 60, 46] as Colour, wall: [118, 104, 82] as Colour,
  }[s.background];

  /** The face's half breadth at height `dy` from its middle. */
  const halfWidth = (dy: number) => broad * Math.sqrt(Math.max(0, 1 - (dy / long) ** 2)) * (dy < 0 ? 1 - jaw * (dy / long) ** 2 : 1);

  function face(x: number, y: number): Colour | undefined {
    const [dx, dy] = [x - hx, y - hy];
    const half = halfWidth(dy);
    if (Math.abs(dx) > half || Math.abs(dy) > long) return undefined;
    // A face is an egg: its slope gives the light.
    const nx = dx / (half + 1e-6) * 0.85;
    const ny = dy / long * 0.7;
    const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
    let light = 0.32 + 0.85 * Math.max(0, nx * lx + ny * ly + nz * lz);
    let colour = skin;
    // Features move with the turn of the head.
    const fx = dx - turn * broad * 0.45;
    const [eyeY, browY, noseY, mouthY] = [0.02, 0.045, -0.04, -0.075];
    // Cheeks.
    colour = mix(colour, [212, 104, 92], 0.2 * Math.exp(-(((Math.abs(fx) - 0.05) / 0.03) ** 2 + ((dy + 0.03) / 0.025) ** 2)));
    for (const eye of [-1, 1]) {
      const ex = fx - eye * 0.042;
      const socket = (ex / 0.032) ** 2 + ((dy - eyeY) / 0.02) ** 2;
      if (socket < 1) light *= 0.78 + 0.22 * socket;
      const white = (ex / 0.017) ** 2 + ((dy - eyeY) / 0.0075) ** 2;
      if (white < 1) {
        if (Math.hypot(ex - turn * 0.006, dy - eyeY) < 0.0068) return Math.hypot(ex - turn * 0.006, dy - eyeY) < 0.003 ? [24, 18, 16] : shade(s.eyes, light);
        colour = [226, 218, 204];
      }
      // The lid's line, and the brow above it.
      if (Math.abs(((dy - eyeY - 0.0075) - (-((ex / 0.017) ** 2)) * 0.004)) < 0.0022 && Math.abs(ex) < 0.019) return shade(mix(skin, [60, 36, 30], 0.6), light);
      const brow = dy - browY - 0.006 * (1 - (ex / 0.026) ** 2);
      if (Math.abs(brow) < 0.0045 && Math.abs(ex + eye * 0.004) < 0.026) return shade(mix(hair, skin, 0.25), light * 0.9);
    }
    // The nose: a ridge, lit on one side, its shadow on the other, and a dark nostril at its foot.
    if (dy < eyeY && dy > noseY - 0.006) {
      const width = 0.008 + 0.012 * clamp01((eyeY - dy) / (eyeY - noseY));
      if (Math.abs(fx) < width) light *= fx * side > 0 ? 1.12 : 0.8;
      if (dy < noseY + 0.004 && Math.abs(Math.abs(fx) - 0.009) < 0.004) return shade(skin, light * 0.45);
    }
    if (dy < noseY - 0.004 && dy > noseY - 0.012 && Math.abs(fx) < 0.014) light *= 0.85;
    // The mouth.
    const lip = (fx / 0.024) ** 2 + ((dy - mouthY) / 0.008) ** 2;
    if (lip < 1) {
      if (Math.abs(dy - mouthY - 0.002 * (1 - (fx / 0.024) ** 2)) < 0.0018) return shade([96, 40, 34], light);
      colour = mix(colour, [176, 82, 72], 0.55);
    }
    if (s.hasBeard && dy < mouthY + 0.018 && !(lip < 1.2)) {
      const fill = dy < mouthY - 0.006 || Math.abs(fx) > 0.03 || dy < mouthY + 0.014 && dy > mouthY + 0.005;
      if (fill) return shade(hair, (0.5 + 0.6 * light) * (0.75 + 0.5 * strands(x * 3, y)));
    }
    // The age of the face shows in a line or two.
    if (s.age > 0.6 && Math.abs(Math.abs(fx) - 0.03 - (noseY - dy) * 0.4) < 0.0018 && dy < noseY && dy > mouthY - 0.01) light *= 0.85;
    return shade(colour, light);
  }

  function hairAt(x: number, y: number, isFront: boolean): Colour | undefined {
    const [dx, dy] = [x - hx, y - hy];
    const lit = (0.45 + 0.7 * clamp01(dx * side / broad * 0.5 + 0.5)) * (0.75 + 0.5 * strands(x * 2, y * 0.5));
    if (s.hairStyle === 'bald') return isFront && dy > long * 0.55 && (dx / broad) ** 2 + ((dy - long * 0.1) / (long * 1.05)) ** 2 < 1 && Math.abs(dx) > broad * 0.7 ? shade(hair, lit) : undefined;
    const top = ((dx) / (broad * 1.12)) ** 2 + ((dy - long * 0.12) / (long * 1.02)) ** 2 < 1;
    if (isFront) {
      // A fringe or parting over the brow.
      if (!top) return undefined;
      const fringe = s.hairStyle === 'bob' ? long * 0.45 : s.hairStyle === 'curls' ? long * 0.55 : long * 0.62 + 0.02 * Math.abs(dx - turn * 0.02) / broad;
      return dy > fringe || Math.abs(dx) > halfWidth(dy) * 0.92 && dy > -long * 0.1 ? shade(hair, s.hairStyle === 'curls' ? lit * (0.8 + 0.4 * Math.sin(x * 260) * Math.sin(y * 260)) : lit) : undefined;
    }
    if (top) return shade(hair, lit * 0.85);
    // Behind the face: long hair to the shoulders, a bob to the jaw.
    const reach = { long: -long * 2.2, bob: -long * 0.9, curls: -long * 0.8, short: long * 0.1, bald: 1 }[s.hairStyle];
    if (dy > reach && dy < long * 0.3 && Math.abs(dx) < broad * (1.25 + (s.hairStyle === 'long' ? 0.3 * clamp01(-dy / long) : 0))) return shade(hair, lit * 0.8);
    return undefined;
  }

  function headwearAt(x: number, y: number): Colour | undefined {
    const [dx, dy] = [x - hx, y - hy];
    const lit = 0.5 + 0.8 * clamp01(dx * side / broad * 0.5 + 0.5);
    switch (s.headwear) {
      case 'crown': {
        const band = dy > long * 0.62 && dy < long * 0.82 + 0.035 * Math.max(0, Math.cos(dx * 70)) ** 3 && Math.abs(dx) < broad * 0.98;
        if (!band) return undefined;
        const jewel = Math.hypot(((dx + 0.5) % 0.045) - 0.0225, dy - long * 0.72) < 0.008;
        return jewel ? pick<Colour>([[160, 20, 30], [30, 60, 140]], Math.abs(Math.round(dx / 0.045)) % 2) : shade(GOLD, lit * (0.8 + 0.4 * Math.abs(Math.sin(dx * 90))));
      }
      case 'circlet': return dy > long * 0.55 && dy < long * 0.62 && Math.abs(dx) < halfWidth(dy) * 1.02 ? shade(GOLD, lit) : undefined;
      case 'cap': return (dx / (broad * 1.2)) ** 2 + ((dy - long * 0.78) / (long * 0.42)) ** 2 < 1 && dy > long * 0.55 ? shade(s.trim === GOLD ? s.robe : s.trim, lit) : undefined;
      case 'hood': {
        const outer = (dx / (broad * 1.55)) ** 2 + ((dy - long * 0.1) / (long * 1.4)) ** 2 < 1;
        const opening = (dx / (broad * 1.02)) ** 2 + ((dy + long * 0.05) / (long * 1.08)) ** 2 < 1;
        return outer && !opening ? shade(s.robe, lit * (0.75 + 0.4 * folds(x * 3, y))) : undefined;
      }
      case 'veil': {
        const outer = (dx / (broad * 1.5)) ** 2 + ((dy - long * 0.05) / (long * 1.3)) ** 2 < 1 || (dy < 0 && dy > -long * 2 && Math.abs(dx) < broad * 1.5);
        const opening = (dx / (broad * 0.98)) ** 2 + ((dy + long * 0.02) / (long * 1.02)) ** 2 < 1 && dy < long * 0.7;
        return outer && !opening ? shade(LINEN, lit * (0.7 + 0.35 * folds(x * 4, y))) : undefined;
      }
      case 'feathered hat': {
        const brim = Math.abs(dy - long * 0.75) < long * 0.09 && Math.abs(dx) < broad * 1.7;
        const crownOf = dy > long * 0.75 && dy < long * 1.35 && Math.abs(dx) < broad * (1.05 - (dy - long * 0.75) * 0.6);
        const plume = Math.hypot(dx + side * broad * 0.9 - Math.sin((dy - long) * 20) * 0.02, (dy - long * 1.2) * 0.6) < broad * 0.4 && dy > long * 0.8;
        if (plume) return shade(LINEN, lit * (0.8 + 0.3 * Math.sin(dx * 400 + dy * 200)));
        return brim || crownOf ? shade([30, 26, 26], lit) : undefined;
      }
      default: return undefined;
    }
  }

  function costume(x: number, y: number): Colour | undefined {
    const dx = x - hx * 0.5;
    const neck = Math.abs(x - hx * 0.8) < broad * 0.5 && y < hy - long * 0.6 && y > 0.36;
    const shoulders = 0.425 - 0.12 * smoothstep(0.05, 0.3, Math.abs(dx)) - 0.5 * Math.max(0, Math.abs(dx) - 0.3);
    const lit = clamp01(0.35 + 0.9 * dx * side + 0.7 * (folds(x, y) - 0.4));
    if (y < shoulders) {
      const open = Math.abs(dx) - 0.02 - (shoulders - y) * 0.35;
      switch (s.collar) {
        case 'fur': if (Math.abs(open) < 0.04) return shade([222, 208, 180], (0.6 + 0.6 * lit) * (0.7 + 0.5 * strands(x * 5, y * 2))); break;
        case 'ruff': if (y > shoulders - 0.06 && Math.abs(dx) < 0.14) return shade(LINEN, (0.55 + 0.6 * lit) * (0.8 + 0.2 * Math.sin(dx * 220))); break;
        case 'chain': if (Math.abs(Math.hypot(dx * 0.9, y - shoulders + 0.02) - 0.14) < 0.009) return shade(GOLD, 0.6 + 0.6 * Math.abs(Math.sin(dx * 120))); break;
        case 'lace': if (open < 0 && y > shoulders - 0.12) return shade(LINEN, 0.6 + 0.4 * lit); break;
        case 'armour': {
          // Plates over the shoulders and chest, each with a bright edge.
          const lame = ((shoulders - y) / 0.05 + (Math.abs(dx) > 0.17 ? 0.5 : 0)) % 1;
          return shade([150, 152, 160], (0.3 + 0.9 * Math.max(0, Math.sin(dx * 9 + 0.6) * side) ** 2 + 0.25 * lit) * (lame < 0.12 ? 1.35 : 0.85 + 0.2 * lame));
        }
        default: break;
      }
      if (house && Math.abs(dx) < 0.09 && y < shoulders - 0.08 && y > shoulders - 0.25) {
        const charge = house.figure((dx) / 0.07, (y - shoulders + 0.165) / 0.07);
        if (charge) return shade(house.metal, 0.6 + 0.5 * lit);
      }
      const trimmed = Math.abs(dx) < 0.008 && s.collar !== 'plain' || Math.abs(open) < 0.012 && s.collar === 'plain';
      return shade(trimmed ? s.trim : s.robe, 0.45 + 0.9 * lit);
    }
    if (neck) return shade(skin, 0.4 + 0.5 * clamp01(0.5 + (x - hx) * side / broad));
    return undefined;
  }

  function background(x: number, y: number): Colour {
    // Lighter behind the head on the side the light comes from.
    const behind = 0.55 + 0.75 * Math.exp(-(((x - 0.5) * shape - side * 0.12) ** 2 + (y - 0.62) ** 2) * 6);
    if (s.background === 'curtain') {
      const fold = Math.sin(x * 24 + folds(x, y * 0.2) * 4);
      if (y < 0.08 && x > 0.6 === (side > 0)) return shade(GOLD, 0.5 + 0.3 * fold);
      return shade(back, behind * (0.75 + 0.3 * fold));
    }
    if (s.background === 'window') {
      // A small view of the land in an arched opening on the far side.
      const [wx, wy] = [side > 0 ? 0.2 : 0.8, 0.62];
      const [ax, ay] = [Math.abs(x - wx) * shape, y - wy];
      if (ax < 0.08 && ay > -0.16 && (ay < 0.06 || Math.hypot(ax, ay - 0.06) < 0.08)) {
        if (ay < -0.07) return mix([70, 92, 54], [140, 150, 120], clamp01((ay + 0.16) / 0.09) * folds(x * 3, y));
        if (ay < -0.04) return mix([100, 120, 140], [150, 160, 160], grain(x * 4, y));
        return mix([200, 196, 170], [110, 140, 180], clamp01((ay + 0.04) / 0.14));
      }
      if (ax < 0.095 && ay > -0.175 && (ay < 0.06 || Math.hypot(ax, ay - 0.06) < 0.095)) return [150, 136, 110];
    }
    if (house && s.background !== 'window') {
      const [sx, sy] = [((x - (side > 0 ? 0.17 : 0.83)) * shape) / 0.07, (y - 0.86) / 0.08];
      const arms = shieldOfArms(house, sx, sy);
      if (arms) return shade(arms, 0.85);
    }
    return shade(back, behind * (0.8 + 0.35 * grain(x, y)));
  }

  return (px, py) => {
    const x = (px - 0.5) * shape;
    return headwearAt(x, py) ?? hairAt(x, py, true) ?? face(x, py) ?? costume(x, py) ?? hairAt(x, py, false) ?? background(px, py);
  };
}

/** A portrait in the sitter's colours: the light side is the face's side. */
export const portraitLook = (seed: number) => ({ age: 0.45 + 0.4 * smoothstep(0, 1, createRng(deriveSeed(seed, 'age of paint'))()) });
