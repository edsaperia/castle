// The sounds of the world, made by code: paws on each kind of floor, landings, the hook and its rope, the crossbow, things
// picked up and put down, birds and the owl, and the loops of a torch and the wind. Plain samples: `world.ts` puts them in
// their places. Each has a few versions, so that no two steps are quite the same.
import { createRng, type Rng } from '../rng';
import type { HouseName } from '../houses';
import { bandPass, chain, endSoftly, highPass, lowPass, noise, wander } from '../music/sound/filters';
import { fire, goesRound } from './air';
import { HOUSE_SOUNDS, houseSound, isHouseSound, type HouseSound } from './houseSounds';
import { AH, blank, burst, creak, EH, grains, grunts, MM, OH, OO, ring, sigh, whistle, type Syllable } from './shaping';

/** What a paw comes down on. */
export type Surface = 'stone' | 'tile' | 'wood' | 'rug' | 'grass' | 'gravel';
export const SURFACES: readonly Surface[] = ['stone', 'tile', 'wood', 'rug', 'grass', 'gravel'];

export type EffectName =
  | `step on ${Surface}` | 'claws' | 'board creaks' | 'landing' | 'jump'
  | 'climbing' | 'hook thrown' | 'hook bites' | 'rope creaks'
  | 'bow looses' | 'bow winds' | 'bolt on stone' | 'bolt in a target'
  | 'taken' | 'put down' | 'strains' | 'catches a breath'
  | 'paws catch' | 'clean spring' | 'leap' | 'paws scrabble' | 'leaves' | 'ivy tears' | 'stone breaks' | 'stone lands' | 'rope falls' | 'who is there'
  | 'breath in' | 'breath out' | 'gasps' | 'heart beats' | 'bow is ready' | 'glass breaks' | 'flame goes out' | 'rope is cut' | 'sack lands' | 'bell rings'
  | 'armour clinks' | 'armour lands' | 'vase chinks' | 'vase breaks' | 'lid rings' | 'churn lands' | 'pail lands'
  | 'guard mutters' | 'guard shouts' | 'guard grumbles' | 'guard groans' | 'bonk' | 'guard snores' | 'thunder'
  | HouseSound
  | 'horn calls'
  | 'blackbird' | 'sparrows' | 'rook' | 'owl' | 'owl calls';
export type LoopName = 'fire' | 'torch' | 'wind' | 'rain' | 'river' | 'lapping' | 'sea' | 'fountain' | 'millstones';

/** Something of every sound of the houses' own. */
export const mapped = <T>(of: (own: (typeof HOUSE_SOUNDS)[HouseSound]) => T): Record<HouseSound, T> => Object.fromEntries(Object.entries(HOUSE_SOUNDS).map(([name, own]) => [name, of(own)])) as Record<HouseSound, T>;

/** How many versions of each there are. */
export const VERSIONS: Readonly<Record<EffectName, number>> = {
  'step on stone': 5, 'step on tile': 5, 'step on wood': 5, 'step on rug': 4, 'step on grass': 5, 'step on gravel': 5, claws: 4, 'board creaks': 3, landing: 2, jump: 2,
  climbing: 4, 'hook thrown': 1, 'hook bites': 2, 'rope creaks': 3, 'bow looses': 2, 'bow winds': 1, 'bolt on stone': 3, 'bolt in a target': 1,
  taken: 2, 'put down': 2, strains: 3, 'catches a breath': 3,
  'paws catch': 5, 'clean spring': 3, leap: 3, 'paws scrabble': 3, leaves: 3, 'ivy tears': 2, 'stone breaks': 3, 'stone lands': 3, 'rope falls': 1, 'who is there': 4,
  'breath in': 2, 'breath out': 2, gasps: 2, 'heart beats': 2, 'bow is ready': 2, 'glass breaks': 3, 'flame goes out': 2, 'rope is cut': 2, 'sack lands': 2, 'bell rings': 2,
  'armour clinks': 3, 'armour lands': 4, 'vase chinks': 2, 'vase breaks': 2, 'lid rings': 2, 'churn lands': 2, 'pail lands': 3,
  'guard mutters': 4, 'guard shouts': 3, 'guard grumbles': 3, 'guard groans': 2, bonk: 2, 'guard snores': 3, thunder: 2,
  ...mapped(({ versions }) => versions),
  'horn calls': 2,
  blackbird: 4, sparrows: 3, rook: 2, owl: 2, 'owl calls': 1,
};
/** The sampling rate they are made at: enough for all they have. */
export const EFFECT_RATE = 24000;
export const LOOPS: Readonly<Record<LoopName, { readonly seconds: number; readonly rate: number }>> = {
  fire: { seconds: 17, rate: 24000 }, torch: { seconds: 7, rate: 12000 }, wind: { seconds: 21, rate: 8000 },
  rain: { seconds: 9, rate: 24000 }, river: { seconds: 13, rate: 16000 }, lapping: { seconds: 19, rate: 8000 }, sea: { seconds: 34, rate: 12000 }, fountain: { seconds: 8, rate: 24000 },
  // Four turns of the stones, about as fast as the river turns them.
  millstones: { seconds: 14, rate: 8000 },
};
/** Those with nothing high in them are made at a lower rate, for a phone's memory. */
const LOWER: Readonly<Partial<Record<EffectName, number>>> = { 'who is there': 12000, 'guard mutters': 12000, 'guard shouts': 12000, 'guard grumbles': 12000, 'guard groans': 12000, 'guard snores': 12000, thunder: 8000, 'heart beats': 8000, 'bell rings': 12000, 'horn calls': 12000, owl: 12000 };
export const rateOf = (name: EffectName): number => (isHouseSound(name) ? HOUSE_SOUNDS[name].rate : LOWER[name]) ?? EFFECT_RATE;

/** Which are made only when there is something to make them: most players never have a guard or a minigame near. */
export type EffectGroup = 'always' | 'minigames' | 'guards' | `guards of ${HouseName}` | 'storm' | 'clatter' | 'machines' | 'hunt';
const GROUPED: Readonly<Record<'minigames' | 'guards' | 'storm' | 'clatter' | 'machines' | 'hunt', readonly EffectName[]>> = {
  minigames: ['paws catch', 'clean spring', 'leap', 'paws scrabble', 'leaves', 'ivy tears', 'stone breaks', 'stone lands', 'rope falls', 'breath in', 'breath out', 'gasps', 'heart beats', 'glass breaks', 'flame goes out', 'rope is cut', 'sack lands'],
  // A clock's tick is a catch that falls to, as a crossbow's is; a chain is armour, and a bridge a sack and a stone, played low. Minigames have them too.
  machines: ['bow is ready', 'bell rings', 'armour clinks', 'armour lands', 'lid rings', 'sack lands', 'stone lands'],
  guards: ['who is there', 'guard mutters', 'guard shouts', 'guard grumbles', 'guard groans', 'bonk', 'guard snores'],
  storm: ['thunder'],
  hunt: ['horn calls'],
  clatter: ['armour clinks', 'armour lands', 'vase chinks', 'vase breaks', 'lid rings', 'churn lands', 'pail lands'],
};
export const effectsIn = (group: EffectGroup): readonly EffectName[] => {
  // A house's own are made only where its guards are.
  if (group.startsWith('guards of ')) return (Object.keys(HOUSE_SOUNDS) as HouseSound[]).filter((name) => group === `guards of ${HOUSE_SOUNDS[name].house}`);
  if (group !== 'always') return GROUPED[group as keyof typeof GROUPED];
  const others = new Set<EffectName>([...Object.values(GROUPED).flat(), ...(Object.keys(HOUSE_SOUNDS) as HouseSound[])]);
  return (Object.keys(VERSIONS) as EffectName[]).filter((name) => !others.has(name));
};

/** The group that has a sound, for a castle that is sure to need it. */
export const groupWith = (name: EffectName): EffectGroup => (isHouseSound(name) ? `guards of ${HOUSE_SOUNDS[name].house}` : (Object.keys(GROUPED) as (keyof typeof GROUPED)[]).find((group) => GROUPED[group].includes(name)) ?? 'always');

/** Makes one version of a sound. */
export function effect(name: EffectName, version: number, rate = rateOf(name)): Float32Array {
  const rng = createRng(name.length * 7919 + name.charCodeAt(name.length - 1) * 101 + name.charCodeAt(0) * 13 + version * 977 + 1);
  return endSoftly(raw(name, rate, rng), rate);
}

function raw(name: EffectName, rate: number, rng: Rng): Float32Array {
  if (isHouseSound(name)) return houseSound(name, rate, rng);
  const about = (value: number, by = 0.12) => value * (1 + by * noise(rng));
  switch (name) {
    // A soft pad: a dull tap, and the leather or fur that brushes after it.
    case 'step on stone': case 'step on tile': {
      const out = blank(0.16, rate);
      const isTile = name === 'step on tile';
      burst(out, rate, rng, { size: 1.6, dies: about(0.011), rises: 0.002, filter: chain(lowPass(rate, about(isTile ? 720 : 520)), highPass(rate, 90)) });
      burst(out, rate, rng, { at: 0.012, size: isTile ? 0.3 : 0.2, dies: about(0.02), rises: 0.008, filter: bandPass(rate, about(isTile ? 2900 : 2100), 0.9) });
      if (isTile) ring(out, rate, 0.001, [[about(1180), 130, 0.05]]);
      return out;
    }
    case 'step on wood': {
      const out = blank(0.24, rate);
      burst(out, rate, rng, { size: 1.1, dies: about(0.012), rises: 0.002, filter: lowPass(rate, 600) });
      ring(out, rate, 0.001, [[about(118), 24, 0.42], [about(205), 32, 0.3], [about(338), 45, 0.18], [about(560), 70, 0.07]]);
      burst(out, rate, rng, { at: 0.012, size: 0.13, dies: 0.018, rises: 0.006, filter: bandPass(rate, 1700, 1) });
      return out;
    }
    case 'step on rug': {
      const out = blank(0.16, rate);
      burst(out, rate, rng, { size: 1.3, dies: about(0.018), rises: 0.005, filter: chain(lowPass(rate, 260), highPass(rate, 60)) });
      burst(out, rate, rng, { at: 0.01, size: 0.05, dies: 0.03, rises: 0.012, filter: bandPass(rate, 1400, 0.8) });
      return out;
    }
    case 'step on grass': {
      const out = blank(0.24, rate);
      burst(out, rate, rng, { size: 0.5, dies: 0.014, rises: 0.004, filter: lowPass(rate, 300) });
      grains(out, rate, rng, { count: 16, seconds: about(0.15), low: 2200, high: 6500, dies: 0.008, size: 0.3 });
      return out;
    }
    case 'step on gravel': {
      const out = blank(0.24, rate);
      burst(out, rate, rng, { size: 0.6, dies: 0.012, rises: 0.003, filter: lowPass(rate, 420) });
      grains(out, rate, rng, { count: 26, seconds: about(0.13), low: 1300, high: 5200, dies: 0.0028, size: 0.9 });
      return out;
    }
    case 'claws': {
      const out = blank(0.08, rate);
      for (let n = 0; n < 3; n++) ring(out, rate, 0.002 + n * about(0.007, 0.4), [[about(3300, 0.2), 420, 0.35], [about(5200, 0.15), 600, 0.18]]);
      return out;
    }
    case 'board creaks': return creak(rate, rng, about(0.3, 0.3), [about(46), about(88)], [410, 760, 1240]);
    case 'landing': {
      const out = blank(0.35, rate);
      burst(out, rate, rng, { size: 2.6, dies: 0.03, rises: 0.002, filter: chain(lowPass(rate, 330), highPass(rate, 50)) });
      burst(out, rate, rng, { at: 0.015, size: 0.4, dies: 0.06, rises: 0.01, filter: bandPass(rate, 1500, 0.7) });
      return out;
    }
    case 'jump': {
      const out = blank(0.25, rate);
      burst(out, rate, rng, { size: 0.3, dies: 0.05, rises: 0.05, filter: bandPass(rate, 900, 0.8) });
      burst(out, rate, rng, { size: 0.7, dies: 0.012, filter: lowPass(rate, 420) });
      return out;
    }
    case 'climbing': {
      const out = blank(0.3, rate);
      grains(out, rate, rng, { count: 22, seconds: 0.2, low: 1500, high: 4800, dies: 0.003, size: 0.35 });
      burst(out, rate, rng, { at: 0.02, size: 0.7, dies: 0.02, rises: 0.01, filter: lowPass(rate, 420) });
      return out;
    }
    case 'hook thrown': {
      // Round goes the hook, twice, and off, with the rope running after it.
      const out = blank(0.6, rate);
      const air = bandPass(rate, 700, 1.1);
      for (let k = 0; k < out.length; k++) {
        const t = k / rate;
        out[k] = air(noise(rng)) * 1.1 * (t < 0.24 ? Math.sin((Math.PI * t) / 0.12) ** 2 * 0.7 : Math.exp(-(t - 0.24) / 0.11));
      }
      burst(out, rate, rng, { at: 0.24, size: 0.16, dies: 0.12, rises: 0.02, filter: highPass(rate, 2600) });
      return out;
    }
    case 'hook bites': {
      const out = blank(0.7, rate);
      ring(out, rate, 0, [[about(830), 14, 0.35], [about(1390), 18, 0.3], [about(2270), 24, 0.25], [about(3480), 34, 0.16], [about(5100), 50, 0.1]]);
      burst(out, rate, rng, { size: 1, dies: 0.006, filter: bandPass(rate, 2400, 0.7) });
      grains(out, rate, rng, { count: 10, seconds: 0.25, low: 1400, high: 4200, dies: 0.003, size: 0.3 });
      return out;
    }
    case 'rope creaks': return creak(rate, rng, about(0.55, 0.3), [about(34), about(21)], [300, 520, 980]);
    case 'bow looses': {
      const out = blank(0.45, rate);
      ring(out, rate, 0, [[about(74), 15, 0.7], [about(148), 20, 0.5], [about(226), 28, 0.3], [about(410), 40, 0.2]]);
      burst(out, rate, rng, { size: 1.7, dies: 0.007, filter: bandPass(rate, 1500, 0.7) });
      burst(out, rate, rng, { at: 0.006, size: 0.35, dies: 0.07, rises: 0.012, filter: bandPass(rate, 3000, 0.8) });
      return out;
    }
    case 'bow winds': {
      const out = blank(1.1, rate);
      for (let n = 0; n < 8; n++) {
        const at = 0.04 + n * 0.122 * (1 + 0.05 * noise(rng));
        ring(out, rate, at, [[about(1650), 160, 0.28], [about(2700), 240, 0.2], [about(520), 90, 0.2]]);
        burst(out, rate, rng, { at, size: 0.4, dies: 0.003, filter: bandPass(rate, 3000, 0.9) });
      }
      return out;
    }
    case 'bolt on stone': {
      const out = blank(0.4, rate);
      burst(out, rate, rng, { size: 2.4, dies: 0.005, filter: bandPass(rate, 2300, 0.6) });
      ring(out, rate, 0, [[about(2900), 45, 0.4], [about(4300), 60, 0.25], [about(330), 60, 0.4]]);
      grains(out, rate, rng, { count: 12, seconds: 0.3, low: 1800, high: 5200, dies: 0.0025, size: 0.35 });
      return out;
    }
    case 'bolt in a target': {
      const out = blank(0.35, rate);
      burst(out, rate, rng, { size: 2.2, dies: 0.014, filter: chain(lowPass(rate, 700), highPass(rate, 70)) });
      ring(out, rate, 0.004, [[about(62), 11, 0.35], [about(124), 14, 0.2]]);
      return out;
    }
    case 'taken': {
      const out = blank(0.5, rate);
      burst(out, rate, rng, { size: 0.35, dies: 0.05, rises: 0.04, filter: bandPass(rate, 2300, 0.7) });
      ring(out, rate, 0.07, [[about(2080), 12, 0.2], [about(3320), 16, 0.14], [about(5030), 22, 0.08]]);
      return out;
    }
    case 'put down': {
      const out = blank(0.25, rate);
      burst(out, rate, rng, { size: 1.2, dies: 0.007, filter: bandPass(rate, 800, 0.7) });
      ring(out, rate, 0, [[about(420), 50, 0.3], [about(1700), 40, 0.1]]);
      return out;
    }
    // In the minigames. Two paws slap on to stone, one just after the other.
    case 'paws catch': {
      const out = blank(0.2, rate);
      for (const at of [0, about(0.028, 0.3)]) {
        burst(out, rate, rng, { at, size: 1.5, dies: 0.009, rises: 0.001, filter: chain(lowPass(rate, about(900)), highPass(rate, 120)) });
        burst(out, rate, rng, { at: at + 0.004, size: 0.35, dies: 0.022, rises: 0.004, filter: bandPass(rate, about(2600), 0.8) });
      }
      return out;
    }
    // Off with a snap, and a quick breath of air that goes up: it is meant to please.
    case 'clean spring': {
      const out = blank(0.4, rate);
      burst(out, rate, rng, { size: 0.9, dies: 0.006, filter: bandPass(rate, 1700, 0.8) });
      const parts = [700, 1100, 1700].map((hertz) => bandPass(rate, hertz, 2.2));
      for (let k = 0; k < 0.26 * rate; k++) {
        const share = k / (0.26 * rate);
        const x = noise(rng);
        // From the low band to the high one as it goes.
        parts.forEach((part, i) => { out[k] += part(x) * 0.9 * Math.exp(-(((share - 0.2 - 0.25 * i) / 0.2) ** 2)); });
      }
      ring(out, rate, 0.012, [[about(1320, 0.02), 17, 0.13], [about(1980, 0.02), 22, 0.08]]);
      return out;
    }
    case 'leap': {
      const out = blank(0.35, rate);
      burst(out, rate, rng, { size: 0.8, dies: 0.012, filter: lowPass(rate, 500) });
      burst(out, rate, rng, { at: 0.02, size: 0.55, dies: 0.06, rises: 0.07, filter: bandPass(rate, about(780), 0.9) });
      return out;
    }
    case 'paws scrabble': {
      const out = blank(0.5, rate);
      for (let n = 0, at = 0.005; n < 7; n++, at += about(0.052, 0.35)) {
        burst(out, rate, rng, { at, size: 0.7, dies: 0.012, rises: 0.004, filter: bandPass(rate, about(1500, 0.3), 0.8) });
        ring(out, rate, at, [[about(3100, 0.25), 380, 0.18]]);
      }
      return out;
    }
    case 'leaves': {
      const out = blank(0.45, rate);
      grains(out, rate, rng, { count: 60, seconds: 0.36, low: 2400, high: 7500, dies: 0.007, size: 0.3 });
      return out;
    }
    // The little roots go one after another, faster and faster, and then the whole of it.
    case 'ivy tears': {
      const out = blank(0.9, rate);
      for (let at = 0.01, gap = 0.09; at < 0.42; at += gap * (0.6 + 0.8 * rng()), gap *= 0.86) burst(out, rate, rng, { at, size: 0.7 + 0.6 * rng(), dies: 0.004, filter: bandPass(rate, 1100 + 2300 * rng(), 0.9) });
      burst(out, rate, rng, { at: 0.42, size: 0.9, dies: 0.09, rises: 0.03, filter: bandPass(rate, 1900, 0.5) });
      grains(out, rate, rng, { count: 80, seconds: 0.8, low: 2200, high: 7000, dies: 0.007, size: 0.3 });
      return out;
    }
    case 'stone breaks': {
      const out = blank(0.6, rate);
      burst(out, rate, rng, { size: 2, dies: 0.008, filter: bandPass(rate, about(1150), 0.6) });
      ring(out, rate, 0, [[about(240), 40, 0.5], [about(610), 60, 0.3]]);
      grains(out, rate, rng, { count: 45, seconds: 0.5, low: 700, high: 4200, dies: 0.004, size: 0.6 });
      return out;
    }
    // It lands, bounces twice and lies.
    case 'stone lands': {
      const out = blank(0.9, rate);
      for (const [at, size] of [[0, 1], [about(0.21), 0.4], [about(0.33), 0.18]]) {
        burst(out, rate, rng, { at, size: 2.2 * size, dies: 0.014, filter: chain(lowPass(rate, 800), highPass(rate, 60)) });
        ring(out, rate, at, [[about(165), 34, 0.6 * size], [about(730), 70, 0.25 * size]]);
      }
      grains(out, rate, rng, { count: 25, seconds: 0.6, low: 1200, high: 4500, dies: 0.003, size: 0.35 });
      return out;
    }
    case 'rope falls': {
      const out = blank(0.9, rate);
      burst(out, rate, rng, { size: 0.5, dies: 0.16, rises: 0.25, filter: bandPass(rate, 1500, 0.8) });
      for (const at of [0.5, 0.6, 0.72]) burst(out, rate, rng, { at, size: 1.1, dies: 0.02, filter: chain(lowPass(rate, 700), highPass(rate, 80)) });
      return out;
    }
    // Two or three grunts that go up at the end: a question, and no word.
    case 'who is there': {
      const out = blank(1.1, rate);
      const pitch = about(108, 0.1);
      let [at, phase] = [0.03, 0];
      const count = 2 + Math.floor(rng() * 2);
      for (let n = 0; n < count; n++) {
        const isLast = n === count - 1;
        const long = isLast ? 0.34 : 0.15;
        const [first, second] = [[340, 800], [560, 1050], [480, 1650]][Math.floor(rng() * 3)];
        const mouth = [bandPass(rate, first, 4), bandPass(rate, second, 6)];
        for (let k = 0; k < long * rate; k++) {
          const share = k / (long * rate);
          phase += (pitch * (isLast ? 1 + 0.65 * share ** 1.5 : 1.08 - 0.1 * share)) / rate;
          const x = Math.exp(14 * (Math.cos(2 * Math.PI * phase) - 1)) - 0.1 + 0.05 * noise(rng);
          out[Math.round(at * rate) + k] += Math.sin(Math.PI * share) ** 0.6 * (isLast ? 1 : 0.75) * (mouth[0](x) + 0.5 * mouth[1](x));
        }
        at += long + about(0.07, 0.3);
      }
      return out.map(lowPass(rate, 2200));
    }
    // The shot's: the breath, and the heart under it.
    case 'breath in': {
      const out = blank(0.45, rate);
      sigh(out, rate, rng, 0.01, about(0.38), [1100, 2100], 1);
      return out;
    }
    case 'breath out': {
      const out = blank(0.6, rate);
      sigh(out, rate, rng, 0.01, about(0.5), [1500, 800], 1);
      return out;
    }
    // Shut-mouthed, and let go: whoever it is, by the pitch it is played at.
    case 'strains': {
      const out = grunts(rate, rng, about(128, 0.05), [[about(0.16), 0.95, 1.12, MM, 0.8, 0.01], [about(0.1), 1.1, 0.8, EH, 0.6, 0.12]], 0.14);
      sigh(out, rate, rng, 0.24, 0.13, [900, 600], 0.5);
      return out;
    }
    // In, quick and small, and held.
    case 'catches a breath': {
      const out = blank(0.34, rate);
      sigh(out, rate, rng, 0.01, about(0.17), [about(900), about(2100)], 1);
      return out;
    }
    case 'gasps': {
      const out = blank(1.3, rate);
      sigh(out, rate, rng, 0.01, 0.28, [1700, 850], 1.1);
      sigh(out, rate, rng, 0.38, 0.24, [1100, 2300], 0.9);
      sigh(out, rate, rng, 0.72, 0.42, [1500, 750], 0.8);
      return out;
    }
    // Two soft thumps. Their overtones are what a phone gives of them.
    case 'heart beats': {
      const out = blank(0.4, rate);
      for (const [at, size] of [[0.005, 1], [about(0.17, 0.05), 0.65]]) {
        ring(out, rate, at, [[about(58, 0.05), 22, size], [about(116, 0.05), 28, 0.6 * size], [about(210, 0.05), 40, 0.3 * size]]);
        burst(out, rate, rng, { at, size: 0.35 * size, dies: 0.02, rises: 0.006, filter: lowPass(rate, 320) });
      }
      return out;
    }
    // The string drops into its catch.
    case 'bow is ready': {
      const out = blank(0.2, rate);
      burst(out, rate, rng, { size: 1.4, dies: 0.004, filter: bandPass(rate, 1900, 0.8) });
      ring(out, rate, 0.001, [[about(430), 60, 0.5], [about(1250), 90, 0.35], [about(2450), 130, 0.2]]);
      return out;
    }
    // A pane goes, and its pieces fall ringing.
    case 'glass breaks': {
      const out = blank(1.1, rate);
      burst(out, rate, rng, { size: 1.7, dies: 0.009, filter: highPass(rate, 2200) });
      for (let n = 0; n < 26; n++) {
        const [at, hertz] = [0.004 + 0.75 * rng() ** 2.2, 2300 + 5200 * rng()];
        ring(out, rate, at, [[hertz, 38 + 60 * rng(), 0.3 * (1 - at) * (0.3 + 0.7 * rng())], [hertz * 1.47, 90, 0.08]]);
      }
      return out;
    }
    case 'flame goes out': {
      const out = blank(0.5, rate);
      burst(out, rate, rng, { size: 0.9, dies: 0.1, rises: 0.03, filter: bandPass(rate, 620, 0.7) });
      burst(out, rate, rng, { at: 0.05, size: 0.25, dies: 0.12, rises: 0.03, filter: highPass(rate, 3500) });
      return out;
    }
    case 'rope is cut': {
      const out = blank(0.4, rate);
      burst(out, rate, rng, { size: 2, dies: 0.006, filter: bandPass(rate, 1500, 0.6) });
      ring(out, rate, 0, [[about(190), 26, 0.5], [about(395), 36, 0.25]]);
      grains(out, rate, rng, { count: 14, seconds: 0.2, low: 1400, high: 4600, dies: 0.003, size: 0.4 });
      return out;
    }
    // Heavy and soft, and what is in it slides on a moment more.
    case 'sack lands': {
      const out = blank(0.8, rate);
      burst(out, rate, rng, { size: 3, dies: 0.05, rises: 0.003, filter: chain(lowPass(rate, 380), highPass(rate, 45)) });
      ring(out, rate, 0.002, [[about(88), 20, 0.5], [about(176), 28, 0.3]]);
      grains(out, rate, rng, { count: 120, seconds: 0.5, low: 1300, high: 4800, dies: 0.003, size: 0.25 });
      return out;
    }
    // A bell the size of a bucket. A bell's tones are its own: an octave under the note, a minor third over it, and the
    // rest out of tune with any string. Each is really two, not quite alike, so that it throbs as it dies away.
    case 'bell rings': {
      const seconds = 5;
      const out = blank(seconds, rate);
      const note = 587 * (1 + 0.004 * noise(rng));
      for (const [ratio, dies, size] of [[0.5, 0.75, 0.3], [1, 1.1, 0.42], [1.19, 1.3, 0.34], [1.5, 2, 0.14], [2, 1.7, 0.42], [2.52, 3, 0.16], [3.01, 3.4, 0.2], [4.1, 5, 0.13], [5.43, 8, 0.09]]) {
        for (const side of [-1, 1]) ring(out, rate, 0, [[note * ratio + side * (0.35 + 0.5 * ratio * rng()), dies, size * (0.5 + 0.2 * side)]]);
      }
      burst(out, rate, rng, { size: 0.5, dies: 0.006, filter: bandPass(rate, 3200, 0.7) });
      const fades = 1.2 * rate;
      return out.map((x, k) => x * Math.min(1, (out.length - k) / fades));
    }
    // A hunting horn, over the moor and coming home: three short notes and a long one a fourth up, each with a push at its
    // start; a round tone, with the brass in it only while it is blown hard.
    case 'horn calls': {
      const out = blank(2.9, rate);
      const note = about(233, 0.01);
      for (const [at, seconds, step, size] of [[0.02, 0.2, 0, 0.8], [0.3, 0.2, 0, 0.8], [0.58, 0.2, 0, 0.85], [0.86, 1.7, 5, 1]]) {
        const hertz = note * 2 ** (step / 12);
        [1, 0.62, 0.42, 0.24, 0.13, 0.06].forEach((loud, n) => {
          const own = hertz * (n + 1);
          const soft = n === 0 ? 0.75 : 0.45;
          whistle(out, rate, at, [[0, own * 0.965, 0], [0.05, own, loud * size], [seconds * 0.45, own, loud * size * soft], [seconds * 0.85, own, loud * size * soft * 0.8], [seconds, own * 0.985, 0]]);
        });
        sigh(out, rate, rng, at, 0.09, [about(700), 1400], 0.25 * size);
      }
      return out;
    }
    // Plates of steel that only touch: a small dry tick or three, of a thin sheet that is held.
    case 'armour clinks': {
      const out = blank(0.4, rate);
      for (let n = 0; n < 3; n++) {
        const at = n * 0.07 * (1 + 0.4 * noise(rng));
        ring(out, rate, at, [[about(1240), 34, 0.3 / (n + 1)], [about(2130), 44, 0.24 / (n + 1)], [about(3370), 60, 0.14 / (n + 1)]]);
        burst(out, rate, rng, { at, size: 0.5 / (n + 1), dies: 0.003, filter: bandPass(rate, 3400, 0.8) });
      }
      return out;
    }
    // A hollow piece of it on stone: the clang of a pan with a dent in it, and then a rattle.
    case 'armour lands': {
      const out = blank(1, rate);
      for (const [at, size] of [[0, 1], [about(0.13, 0.3), 0.5], [about(0.22, 0.3), 0.28], [about(0.29, 0.3), 0.16]]) {
        ring(out, rate, at, [[about(410), 13, 0.42 * size], [about(673), 15, 0.36 * size], [about(1090), 19, 0.3 * size], [about(1710), 25, 0.2 * size], [about(2890), 36, 0.12 * size]]);
        burst(out, rate, rng, { at, size: 1.3 * size, dies: 0.008, filter: bandPass(rate, 1700, 0.6) });
      }
      return out;
    }
    // Its foot on the pedestal, as it makes up its mind.
    case 'vase chinks': {
      const out = blank(0.45, rate);
      for (const [at, size] of [[0, 1], [0.09, 0.7], [0.16, 0.5], [0.21, 0.34], [0.25, 0.2]]) {
        ring(out, rate, at * about(1, 0.06), [[about(1980), 42, 0.32 * size], [about(4650), 66, 0.16 * size]]);
        burst(out, rate, rng, { at, size: 0.35 * size, dies: 0.003, filter: bandPass(rate, 2600, 0.8) });
      }
      return out;
    }
    // Thick crockery, and not a lantern's glass: a deep pop, big pieces, and then the small ones.
    case 'vase breaks': {
      const out = blank(1.2, rate);
      burst(out, rate, rng, { size: 2.6, dies: 0.022, filter: bandPass(rate, 720, 0.5) });
      burst(out, rate, rng, { size: 1.2, dies: 0.012, filter: highPass(rate, 2000) });
      for (let n = 0; n < 22; n++) {
        const [at, hertz] = [0.004 + 0.8 * rng() ** 2, 900 + 2900 * rng()];
        ring(out, rate, at, [[hertz, 40 + 50 * rng(), 0.34 * (1 - at) * (0.3 + 0.7 * rng())], [hertz * 2.3, 90, 0.08 * (1 - at)]]);
      }
      return out;
    }
    // One touch of a lid that goes round on its rim: the falls ask for these quicker and quicker.
    case 'lid rings': {
      const out = blank(0.5, rate);
      ring(out, rate, 0, [[about(920), 9, 0.3], [about(1510), 12, 0.26], [about(2460), 16, 0.16]]);
      burst(out, rate, rng, { size: 0.5, dies: 0.004, filter: bandPass(rate, 2400, 0.8) });
      return out;
    }
    // A churn full of milk on stone: a barrel's deep knock, its hoops, and what is in it going to one side and back.
    case 'churn lands': {
      const out = blank(1.1, rate);
      for (const [at, size] of [[0, 1], [about(0.17, 0.2), 0.45], [about(0.3, 0.2), 0.2]]) {
        burst(out, rate, rng, { at, size: 1.9 * size, dies: 0.02, filter: lowPass(rate, 420) });
        ring(out, rate, at, [[about(92), 13, 0.5 * size], [about(171), 17, 0.4 * size], [about(294), 24, 0.24 * size], [about(1450), 50, 0.05 * size]]);
      }
      for (const [at, size] of [[0.12, 0.5], [0.46, 0.32], [0.76, 0.16]]) burst(out, rate, rng, { at, size, dies: 0.09, rises: 0.06, filter: bandPass(rate, about(780), 0.7) });
      return out;
    }
    // An empty pail: hollow staves that bounce twice, and its handle, which falls to a moment later.
    case 'pail lands': {
      const out = blank(0.7, rate);
      for (const [at, size] of [[0, 1], [about(0.11, 0.25), 0.55], [about(0.19, 0.25), 0.3]]) {
        burst(out, rate, rng, { at, size: 1.2 * size, dies: 0.007, filter: bandPass(rate, 900, 0.7) });
        ring(out, rate, at, [[about(236), 26, 0.42 * size], [about(412), 32, 0.36 * size], [about(705), 44, 0.2 * size]]);
      }
      ring(out, rate, about(0.26, 0.2), [[about(2050), 30, 0.16], [about(3180), 44, 0.1]]);
      return out;
    }
    // A guard, to himself: a few low syllables that fall, as of somebody whose feet hurt.
    case 'guard mutters': {
      const count = 4 + Math.floor(rng() * 5);
      return grunts(rate, rng, about(98, 0.06), Array.from({ length: count }, (_, n): Syllable => {
        const from = 1.12 - (0.25 * n) / count + 0.08 * noise(rng);
        return [0.09 + 0.13 * rng(), from, from - 0.06, [OO, OH, AH, EH, MM][Math.floor(rng() * 5)], 0.6 + 0.4 * rng(), rng() < 0.2 ? 0.22 : 0.025];
      }));
    }
    // One great syllable, or two, that carry down a passage.
    case 'guard shouts': return grunts(rate, rng, about(168, 0.06), [...(rng() < 0.6 ? [[0.12, 0.85, 1.05, OH, 0.75, 0.03] as Syllable] : []), [about(0.42), 1.25, 0.95, rng() < 0.5 ? EH : AH, 1, 0]], 0.2);
    // Disgusted: a growl that falls, and a breath through the nose.
    case 'guard grumbles': {
      const own = grunts(rate, rng, about(94, 0.05), [[about(0.2), 1.05, 0.98, MM, 0.8, 0.05], [about(0.5), 1.1, 0.72, rng() < 0.5 ? OH : AH, 1, 0.45]], 0.12);
      sigh(own, rate, rng, 0.85, 0.35, [900, 600], 0.25);
      return own;
    }
    case 'guard groans': return grunts(rate, rng, about(120, 0.05), [[0.08, 1.5, 1.3, AH, 1, 0.03], [about(0.7), 1.1, 0.62, OH, 0.7, 0]], 0.16);
    // By hand, and as in a cartoon: something hollow, whose note drops as it lands, on a tin hat that rings after it.
    case 'bonk': {
      const out = blank(0.7, rate);
      const note = about(560, 0.04);
      whistle(out, rate, 0, [[0, note, 1], [0.045, note * 0.74, 0.8], [0.3, note * 0.7, 0]]);
      ring(out, rate, 0, [[note * 0.5, 24, 0.5], [note * 2.3, 40, 0.25]]);
      ring(out, rate, 0.012, [[about(1870), 9, 0.12], [about(2930), 13, 0.07]]);
      burst(out, rate, rng, { size: 1, dies: 0.008, filter: lowPass(rate, 1400) });
      return out;
    }
    // In, rattling, and out again with a small whistle.
    case 'guard snores': {
      const out = blank(2.6, rate);
      out.set(grunts(rate, rng, about(62, 0.06), [[about(0.95), 0.85, 1.15, EH, 1, 0]], 0.5));
      sigh(out, rate, rng, 1.2, 1.1, [900, 520], 0.3);
      whistle(out, rate, 1.4, [[0, about(1150), 0], [0.3, about(1050), 0.05], [0.75, about(820), 0]]);
      return out;
    }
    // It cracks, if it is near, and rolls on round the hills.
    case 'thunder': {
      const seconds = 6.5;
      const out = blank(seconds, rate);
      const [low, deep] = [lowPass(rate, 210), chain(lowPass(rate, 90), highPass(rate, 28))];
      const rolls = Array.from({ length: 7 }, (_, n) => ({ at: 0.05 + n * (0.45 + 0.35 * rng()), size: (0.5 + 0.5 * rng()) * 0.82 ** n, dies: 0.45 + 0.5 * rng() }));
      for (let k = 0; k < out.length; k++) {
        const t = k / rate;
        const x = noise(rng);
        const roll = rolls.reduce((sum, { at, size, dies }) => sum + (t < at ? 0 : size * Math.min(1, (t - at) / 0.06) * Math.exp(-(t - at) / dies)), 0);
        out[k] = (low(x) + 2.2 * deep(x)) * roll * Math.min(1, (seconds - t) / 1.5);
      }
      burst(out, rate, rng, { at: 0.05, size: 0.7, dies: 0.05, filter: lowPass(rate, 1400) });
      return out;
    }
    // A short fluted phrase, lazy and never twice the same, that ends in a scratch.
    case 'blackbird': {
      const out = blank(2.6, rate);
      let at = 0.02;
      for (let n = 3 + Math.floor(rng() * 3); n > 0; n--) {
        const [from, to, long] = [1700 + 1100 * rng(), 1600 + 1300 * rng(), 0.1 + 0.17 * rng()];
        at = whistle(out, rate, at, [[0, from, 0], [0.025, from * 1.03, 0.5], [long * 0.6, to, 0.5], [long, to * (0.95 + 0.1 * rng()), 0]]) + 0.03 + 0.06 * rng();
      }
      for (let n = 0; n < 5; n++) at = whistle(out, rate, at, [[0, 4200 + 1500 * rng(), 0], [0.012, 5600, 0.12], [0.03, 3900, 0]]) + 0.012;
      return out;
    }
    case 'sparrows': {
      const out = blank(1.8, rate);
      for (let at = 0.02; at < 1.6; at += 0.13 + 0.24 * rng()) {
        const top = 4300 + 1300 * rng();
        whistle(out, rate, at, [[0, top * 0.75, 0], [0.018, top, 0.35], [0.05, top * 0.72, 0.3], [0.07, top * 0.8, 0]]);
      }
      return out;
    }
    case 'rook': {
      const out = blank(1.5, rate);
      const throat = [bandPass(rate, 1050, 3), bandPass(rate, 1900, 4)];
      for (let n = 0; n < 2; n++) {
        const [start, pitch, long] = [0.02 + n * about(0.62), about(270), about(0.34)];
        for (let k = 0; k < long * rate; k++) {
          const t = k / rate;
          const x = Math.exp(12 * (Math.cos(2 * Math.PI * pitch * (1 - 0.12 * (t / long)) * t) - 1)) - 0.11 + 0.4 * noise(rng);
          out[Math.round(start * rate) + k] += 0.9 * Math.sin((Math.PI * t) / long) ** 0.6 * (throat[0](x) + throat[1](x));
        }
      }
      return out;
    }
    // A tawny owl: one long note, a pause, and then the wavering one.
    case 'owl': {
      const out = blank(3.6, rate);
      const pitch = about(790, 0.05);
      whistle(out, rate, 0.02, [[0, pitch * 0.94, 0], [0.12, pitch, 0.5], [0.55, pitch * 0.97, 0.45], [0.75, pitch * 0.9, 0]], 0.03, rng);
      whistle(out, rate, 1.75, [[0, pitch * 0.95, 0], [0.05, pitch * 0.97, 0.2], [0.12, pitch * 0.95, 0]]);
      const waver = Array.from({ length: 21 }, (_, n) => [n * 0.065, pitch * (0.99 + (n % 2 ? 0.02 : -0.015) - 0.003 * n), n === 0 || n === 20 ? 0 : (0.25 + 0.25 * Math.sin((Math.PI * n) / 20)) * (n % 2 ? 1 : 0.55)] as const);
      whistle(out, rate, 2.05, waver, 0.03, rng);
      return out;
    }
    case 'owl calls': {
      const out = blank(0.6, rate);
      whistle(out, rate, 0.02, [[0, 1100, 0], [0.05, 1500, 0.2], [0.16, 1750, 0.35], [0.24, 2250, 0.4], [0.32, 1500, 0]], 0.12, rng);
      return out;
    }
    default: {
      const missing: never = name;
      throw new Error(`No sound for ${String(missing)}`);
    }
  }
}

/** One bubble closing: it rings, and its note goes up as it does. */
function bubble(out: Float32Array, rate: number, at: number, hertz: number, size: number): void {
  const [start, dies] = [Math.round(at * rate), 0.004 + 9 / hertz];
  let phase = 0;
  for (let k = 0; k < dies * 6 * rate && start + k < out.length; k++) {
    const t = k / rate;
    phase += (hertz * (1 + (0.12 * t) / dies)) / rate;
    out[start + k] += size * Math.min(1, t / 0.001) * Math.exp(-t / dies) * Math.sin(2 * Math.PI * phase);
  }
}
/** Bubbles all through, the small ones more often than the large. */
function bubbles(out: Float32Array, rate: number, rng: Rng, { perSecond, low, high, size }: { perSecond: number; low: number; high: number; size: number }): void {
  const count = Math.round((perSecond * out.length) / rate);
  for (let n = 0; n < count; n++) bubble(out, rate, (rng() * out.length) / rate, low * (high / low) ** rng() ** 0.8, size * rng() ** 2);
}
/** Drops all through, each a click. */
function drops(out: Float32Array, rate: number, rng: Rng, { perSecond, low, high, dies, size }: { perSecond: number; low: number; high: number; dies: number; size: number }): void {
  const count = Math.round((perSecond * out.length) / rate);
  for (let n = 0; n < count; n++) burst(out, rate, rng, { at: (rng() * out.length) / rate, size: size * rng() ** 3, dies, filter: bandPass(rate, low * (high / low) ** rng(), 1) });
}

export function loop(name: LoopName): Float32Array {
  const { seconds, rate } = LOOPS[name];
  if (name === 'fire') return fire(seconds, rate, 11);
  const rng = createRng(name.length * 53);
  if (name === 'torch') {
    // A small flame, that flutters.
    return goesRound(seconds, rate, (length) => {
      const [flame, flap, gust] = [bandPass(rate, 480, 0.6), wander(rate, 11, rng), wander(rate, 1.7, rng)];
      return Float32Array.from({ length }, () => flame(noise(rng)) * 0.5 * (0.55 + 0.45 * flap()) * (0.8 + 0.2 * gust()));
    });
  }
  if (name === 'rain') {
    // A hiss of drops too many to tell apart, and over it those that fall near.
    return goesRound(seconds, rate, (length) => {
      const [hiss, patter, gust] = [bandPass(rate, 5200, 0.5), bandPass(rate, 1500, 0.6), wander(rate, 0.5, rng)];
      const out = Float32Array.from({ length }, () => { const x = noise(rng); return (hiss(x) * 0.5 + patter(x) * 0.22) * (0.88 + 0.12 * gust()); });
      drops(out, rate, rng, { perSecond: 90, low: 1400, high: 6500, dies: 0.0022, size: 0.7 });
      return out;
    });
  }
  if (name === 'river') {
    // The rush of it, that never rests, and under it the bubbles that ring as they close.
    return goesRound(seconds, rate, (length) => {
      const [rush, deep, swell, eddy] = [bandPass(rate, 900, 0.45), lowPass(rate, 260), wander(rate, 0.6, rng), wander(rate, 2.3, rng)];
      const out = Float32Array.from({ length }, () => { const x = noise(rng); return (rush(x) * 0.6 + deep(x) * 0.5) * (0.8 + 0.12 * swell() + 0.08 * eddy()); });
      bubbles(out, rate, rng, { perSecond: 34, low: 330, high: 1300, size: 0.16 });
      return out;
    });
  }
  if (name === 'fountain') {
    // Thin streams into a basin: a bright splash, and quick small bubbles.
    return goesRound(seconds, rate, (length) => {
      const [splash, spray, waver] = [bandPass(rate, 2600, 0.6), bandPass(rate, 6000, 0.7), wander(rate, 3, rng)];
      const out = Float32Array.from({ length }, () => { const x = noise(rng); return (splash(x) * 0.4 + spray(x) * 0.16) * (0.85 + 0.15 * waver()); });
      bubbles(out, rate, rng, { perSecond: 75, low: 700, high: 2800, size: 0.2 });
      return out;
    });
  }
  if (name === 'lapping') {
    // Still water against a bank: now and then a small wave, and nothing between.
    return goesRound(seconds, rate, (length) => {
      const out = new Float32Array(length);
      for (let at = 0.3; at < length / rate - 0.8; at += 0.7 + 1.5 * rng()) {
        burst(out, rate, rng, { at, size: 0.4 + 0.5 * rng(), dies: 0.16 + 0.12 * rng(), rises: 0.14, filter: bandPass(rate, 420 + 350 * rng(), 0.8) });
        for (let n = 0; n < 3; n++) bubble(out, rate, at + 0.1 + 0.35 * rng(), 380 + 500 * rng(), 0.14 * rng());
      }
      return out;
    });
  }
  if (name === 'sea') {
    // Waves that gather, break and draw back over the stones, each about eight seconds after the last.
    return goesRound(seconds, rate, (length) => {
      const waves: { at: number; size: number }[] = [];
      for (let at = -3; at < length / rate; at += 6.5 + 3.5 * rng()) waves.push({ at, size: 0.6 + 0.4 * rng() });
      const [low, high, far] = [lowPass(rate, 420), bandPass(rate, 2300, 0.4), lowPass(rate, 180)];
      return Float32Array.from({ length }, (_, k) => {
        const t = k / rate;
        const x = noise(rng);
        let [body, foam] = [0, 0];
        for (const { at, size } of waves) {
          const since = t - at;
          if (since < 0 || since > 12) continue;
          body += size * (since < 2.6 ? (since / 2.6) ** 2 : Math.exp(-(since - 2.6) / 1.1));
          foam += size * (since < 2.5 ? 0 : Math.min(1, (since - 2.5) / 0.5) * Math.exp(-(since - 2.5) / 2.2));
        }
        return low(x) * body + high(x) * 0.5 * foam + far(x) * 0.35;
      });
    });
  }
  if (name === 'millstones') {
    // Stone on stone: a deep grumble that comes and goes once a turn, where the upper one rides a little high, and the grit under it.
    return goesRound(seconds, rate, (length) => {
      const [deep, body, grit, waver] = [lowPass(rate, 95), bandPass(rate, 210, 0.9), bandPass(rate, 1300, 0.7), wander(rate, 5, rng)];
      return Float32Array.from({ length }, (_, k) => {
        const [x, turn] = [noise(rng), (k / rate / 3.5) * 2 * Math.PI];
        const rides = 0.68 + 0.24 * Math.sin(turn) + 0.08 * Math.sin(turn * 3 + 1);
        return (deep(x) * 1.6 + body(x) * 0.7 * (0.8 + 0.2 * waver())) * rides + grit(x) * 0.09 * rides * rides;
      });
    });
  }
  // The wind: breath at several pitches at once, each coming and going by itself, as it finds its way round corners.
  return goesRound(seconds, rate, (length) => {
    const breaths = [[190, 0.8, 1], [340, 2.2, 0.8], [620, 4, 0.5], [980, 6, 0.25]].map(([hertz, q, size]) => ({ size, pass: bandPass(rate, hertz, q), swell: wander(rate, 0.35, rng), flurry: wander(rate, 1.6, rng) }));
    return Float32Array.from({ length }, () => {
      const x = noise(rng);
      return breaths.reduce((sum, { size, pass, swell, flurry }) => sum + size * pass(x) * Math.max(0.08, 0.5 + 0.45 * swell() + 0.15 * flurry()), 0);
    });
  });
}
