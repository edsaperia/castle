// What the guards of each house sound like and nobody else does (docs/SOUNDS.md): how they snore, and what is heard of
// their habits. A snore is one breath, in and out, as long as the one that is drawn; `src/guards/sounds.ts` says when each is due.
import { bandPass, chain, highPass, lowPass, noise } from '../music/sound/filters';
import type { HouseName } from '../houses';
import type { Rng } from '../rng';
import { blank, burst, grains, grunts, MM, ring, sigh, whistle } from './shaping';

interface Sound { readonly house: HouseName; readonly versions: number; /** How loud it is close by, in decibels, at its highest. */ readonly level: number; /** Lower than most have, where nothing in it is high. */ readonly rate?: number }
const LOW = 12000;

const SOUNDS = {
  'crumb snores': { house: 'crumb', versions: 2, level: -21, rate: LOW },
  'biscuit crunches': { house: 'crumb', versions: 3, level: -17 },
  'dangle snores': { house: 'dangle', versions: 2, level: -23, rate: LOW },
  'claws on a bar': { house: 'dangle', versions: 2, level: -17 },
  'drool snores': { house: 'drool', versions: 2, level: -11, rate: LOW },
  'drool sniffs': { house: 'drool', versions: 3, level: -16, rate: LOW },
  'honk snores': { house: 'honk', versions: 2, level: -16, rate: LOW },
  'honk honks': { house: 'honk', versions: 3, level: -9, rate: LOW },
  'scratch snores': { house: 'scratch', versions: 2, level: -13, rate: LOW },
  'back rubs': { house: 'scratch', versions: 3, level: -20, rate: LOW },
  'scratch hums': { house: 'scratch', versions: 3, level: -17, rate: LOW },
  'hoot snores': { house: 'hoot', versions: 2, level: -19, rate: LOW },
  'neck clicks': { house: 'hoot', versions: 3, level: -20 },
  'swank snores': { house: 'swank', versions: 2, level: -22, rate: LOW },
  'swank hums': { house: 'swank', versions: 3, level: -19, rate: LOW },
} as const satisfies Readonly<Record<string, Sound>>;
export type HouseSound = keyof typeof SOUNDS;
export const HOUSE_SOUNDS: Readonly<Record<HouseSound, Sound>> = SOUNDS;
export const isHouseSound = (name: string): name is HouseSound => name in HOUSE_SOUNDS;

/** In for so long, a rest at the top, and out: the breath that they are all seen to take. */
const [IN, REST, OUT] = [1.25, 0.2, 1.35];
const BREATH = IN + REST + OUT + 0.15;

interface Rasp { readonly at: number; readonly seconds: number; /** Flaps a second, from and to. */ readonly flaps: readonly [number, number]; /** What it rings in, in Hz. */ readonly throat: readonly number[]; readonly size: number; /** How much of each flap is breath. */ readonly wet: number }
/** A snore: something loose that flaps in the breath, each time a little otherwise. */
function rasp(out: Float32Array, rate: number, rng: Rng, { at, seconds, flaps: [from, to], throat, size, wet }: Rasp): void {
  const rings = throat.map((hertz, n) => ({ through: bandPass(rate, hertz * (1 + 0.05 * noise(rng)), 3 + n), much: 0.7 ** n }));
  const hush = lowPass(rate, 3200);
  // A flap is short, and most of it is lost in the throat.
  const lost = 4;
  let [phase, knock] = [0, 1];
  for (let k = 0; k < seconds * rate && Math.round(at * rate) + k < out.length; k++) {
    const share = k / (seconds * rate);
    phase += ((from + (to - from) * share) * (1 + 0.1 * noise(rng))) / rate;
    if (phase >= 1) [phase, knock] = [phase - 1, 0.6 + 0.4 * rng()];
    const open = Math.exp(-6 * phase) * knock;
    const x = open * (1 - wet + 2 * wet * noise(rng));
    out[Math.round(at * rate) + k] += lost * size * hush(rings.reduce((sum, { through, much }) => sum + much * through(x), 0)) * Math.sin(Math.PI * share ** 0.8) ** 0.8;
  }
}

export function houseSound(name: HouseSound, rate: number, rng: Rng): Float32Array {
  const about = (value: number, by = 0.08) => value * (1 + by * noise(rng));
  const out = blank(BREATH, rate);
  const outAt = IN + REST;
  switch (name) {
    // A little buzz in, and out by a gap in his teeth.
    case 'crumb snores': {
      rasp(out, rate, rng, { at: 0.05, seconds: IN, flaps: [about(62), about(78)], throat: [820, 1900], size: 0.5, wet: 0.5 });
      const top = about(1650, 0.05);
      whistle(out, rate, outAt, [[0, top * 0.8, 0], [0.2, top, 0.16], [0.75, top * 1.12, 0.2], [1.25, top * 0.72, 0]], 0.18, rng);
      return out;
    }
    // Upside down, it is the way out that squeaks.
    case 'dangle snores': {
      sigh(out, rate, rng, 0.05, IN, [1100, 1700], 0.2);
      rasp(out, rate, rng, { at: 0.25, seconds: IN - 0.3, flaps: [44, 52], throat: [950, 2100], size: 0.5, wet: 0.6 });
      const top = about(3100, 0.06);
      whistle(out, rate, outAt + 0.05, [[0, top * 0.8, 0], [0.09, top, 0.22], [0.3, top * 1.12, 0.12], [0.42, top * 0.9, 0.2], [0.8, top * 0.6, 0]], 0.1, rng);
      return out;
    }
    // The whole of his face goes in it, and then his lips.
    case 'drool snores': {
      rasp(out, rate, rng, { at: 0.02, seconds: IN + 0.12, flaps: [about(23), about(33)], throat: [190, 480, 1100], size: 1, wet: 0.4 });
      rasp(out, rate, rng, { at: outAt, seconds: OUT, flaps: [about(15), about(9)], throat: [330, 760], size: 0.6, wet: 0.85 });
      sigh(out, rate, rng, outAt, OUT, [700, 420], 0.4);
      return out;
    }
    // Every breath ends in a small honk, which all but wakes him.
    case 'honk snores': {
      sigh(out, rate, rng, 0.05, IN, [800, 1200], 0.15);
      rasp(out, rate, rng, { at: 0.1, seconds: IN - 0.1, flaps: [36, 46], throat: [620, 1300], size: 0.7, wet: 0.45 });
      sigh(out, rate, rng, outAt, 0.8, [900, 700], 0.3);
      reed(out, rate, rng, outAt + 0.72, about(0.24), [about(300), 255], 1.3);
      return out;
    }
    // Ga-HONK, down two passages and a stair.
    case 'honk honks': {
      const own = blank(0.75, rate);
      const pitch = about(290, 0.05);
      reed(own, rate, rng, 0.01, 0.11, [pitch * 0.72, pitch * 0.9], 0.55);
      reed(own, rate, rng, 0.15, about(0.4), [pitch * 1.22, pitch * 0.94], 1);
      return own;
    }
    // As from the back of a cave, and slower going out: he means to be here until spring.
    case 'scratch snores': {
      rasp(out, rate, rng, { at: 0.02, seconds: IN, flaps: [about(17), about(26)], throat: [130, 340, 780], size: 1, wet: 0.3 });
      sigh(out, rate, rng, outAt, OUT, [520, 260], 0.7);
      rasp(out, rate, rng, { at: outAt + 0.1, seconds: 0.9, flaps: [about(12), about(8)], throat: [160, 420], size: 0.35, wet: 0.7 });
      return out;
    }
    // A broad back and good stone, with a coat between: down, and the quicker way up.
    case 'back rubs': {
      const own = blank(1, rate);
      sigh(own, rate, rng, 0.01, about(0.5), [about(620), 380], 1);
      sigh(own, rate, rng, 0.56, about(0.36), [420, about(760)], 0.7);
      grains(own, rate, rng, { count: 60, seconds: 0.9, low: 500, high: 2400, dies: 0.004, size: 0.3 });
      return own;
    }
    // Three low notes with his mouth shut, the last of them going down with him.
    case 'scratch hums': {
      const tune = [[0, 2, -3], [4, 2, 0], [0, 5, 4]][Math.floor(rng() * 3)];
      return grunts(rate, rng, 82, tune.map((step, n) => { const at = 2 ** (step / 12); return [n === 2 ? 1.1 : 0.42, at * 0.97, n === 2 ? at * 0.9 : at, MM, n === 2 ? 1 : 0.8, 0.07] as const; }), 0.05);
    }
    // An owl, even so.
    case 'hoot snores': {
      sigh(out, rate, rng, 0.05, IN, [600, 950], 0.15);
      rasp(out, rate, rng, { at: 0.2, seconds: IN - 0.25, flaps: [27, 32], throat: [420, 900], size: 0.6, wet: 0.5 });
      const pitch = about(345, 0.05);
      whistle(out, rate, outAt, [[0, pitch * 0.92, 0], [0.06, pitch, 0.22], [0.2, pitch * 0.96, 0]], 0.05, rng);
      whistle(out, rate, outAt + 0.3, [[0, pitch * 0.94, 0], [0.12, pitch, 0.32], [0.6, pitch * 0.97, 0.26], [0.95, pitch * 0.84, 0]], 0.05, rng);
      return out;
    }
    // One tooth of whatever it is that his head goes round on.
    case 'neck clicks': {
      const own = blank(0.09, rate);
      burst(own, rate, rng, { at: 0.002, size: 0.5, dies: 0.0016, filter: bandPass(rate, about(3300), 1.5) });
      ring(own, rate, 0.002, [[about(1150), 130, 0.4], [about(2480), 210, 0.25]]);
      burst(own, rate, rng, { at: 0.018, size: 0.22, dies: 0.0014, filter: bandPass(rate, 4600, 2) });
      return own;
    }
    // Through the nose, in tune, and with a small whistle to finish.
    case 'swank snores': {
      rasp(out, rate, rng, { at: 0.05, seconds: IN, flaps: [72, 72], throat: [310, 980], size: 0.45, wet: 0.2 });
      sigh(out, rate, rng, outAt, 0.5, [1100, 1500], 0.25);
      const top = about(1180, 0.02);
      whistle(out, rate, outAt + 0.3, [[0, top, 0], [0.08, top, 0.12], [0.36, top, 0.12], [0.44, top * 0.75, 0.13], [0.9, top * 0.75, 0]], 0.08, rng);
      return out;
    }
    // A few notes of something about himself.
    case 'swank hums': {
      const tune = [[0, 4, 7], [7, 5, 4], [4, 7, 12]][Math.floor(rng() * 3)];
      return grunts(rate, rng, 148, tune.map((step, n) => { const at = 2 ** (step / 12); return [n === 2 ? 0.62 : 0.26, at * 0.985, at, MM, n === 2 ? 1 : 0.8, 0.05] as const; }), 0.03);
    }
    // Five bites, and the crumbs.
    case 'biscuit crunches': {
      const own = blank(1.05, rate);
      for (let n = 0; n < 5; n++) {
        const [at, size] = [0.03 + n * 0.2, (n === 0 ? 1 : 0.6) * (0.7 + 0.3 * rng())];
        for (let bits = 5 + Math.floor(rng() * 5); bits > 0; bits--) burst(own, rate, rng, { at: at + 0.055 * rng(), size: size * (0.3 + 0.7 * rng()), dies: 0.004 + 0.006 * rng(), filter: bandPass(rate, 1500 + 3800 * rng(), 1.6) });
      }
      const crumbs = blank(1.05, rate);
      grains(crumbs, rate, rng, { count: 26, seconds: 1, low: 2600, high: 6500, dies: 0.0025, size: 0.16 });
      return own.map((x, k) => x + crumbs[k]);
    }
    // One foot, and the other.
    case 'claws on a bar': {
      const own = blank(0.5, rate);
      for (const at of [0.005, about(0.12, 0.15)]) for (let claw = 0; claw < 3; claw++) {
        const on = at + 0.013 * claw * (0.6 + 0.8 * rng());
        burst(own, rate, rng, { at: on, size: 0.5, dies: 0.0018, filter: highPass(rate, 2600) });
        ring(own, rate, on, [[about(1430), 38, 0.18], [about(2670), 60, 0.14], [about(4100), 90, 0.08]]);
      }
      return own;
    }
    // Four, quick, as his head goes; and now and then one that goes on, over something good.
    case 'drool sniffs': {
      const own = blank(1.75, rate);
      const isGood = rng() < 0.4;
      const nose = chain(highPass(rate, 500), lowPass(rate, 4200));
      for (let n = 0; n < (isGood ? 3 : 4); n++) {
        const isLong = isGood && n === 2;
        sigh(own, rate, rng, 0.03 + n * 0.428, isLong ? 0.75 : about(0.17), [about(1100), about(isLong ? 2700 : 2100)], isLong ? 1 : 0.8);
      }
      return own.map(nose);
    }
  }
}

/** A goose's voice: a hard reed in a long neck, bent as it goes. */
function reed(out: Float32Array, rate: number, rng: Rng, at: number, seconds: number, [from, to]: readonly [number, number], size: number): void {
  const neck = [bandPass(rate, 760, 4), bandPass(rate, 1480, 5), bandPass(rate, 2500, 6)];
  const [start, count] = [Math.round(at * rate), Math.round(seconds * rate)];
  const soft = lowPass(rate, 3800);
  let phase = 0;
  for (let k = 0; k < count && start + k < out.length; k++) {
    const share = k / count;
    phase += ((from + (to - from) * share) * (1 + 0.02 * noise(rng))) / rate;
    // Every other beat of it is a little weaker, which is what makes it a honk and no trumpet.
    const beat = 0.75 + 0.25 * Math.cos(Math.PI * Math.floor(phase));
    const x = beat * (Math.exp(20 * (Math.cos(2 * Math.PI * phase) - 1)) - 0.08) + 0.05 * noise(rng);
    out[start + k] += size * soft(neck[0](x) + 0.9 * neck[1](x) + 0.45 * neck[2](x)) * Math.min(1, share * 14) * Math.min(1, (1 - share) * 5);
  }
}
