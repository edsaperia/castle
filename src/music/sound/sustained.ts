// Everything that holds a note: bows, breath and the hurdy-gurdy's wheel. Each is a source that repeats at the note's
// pitch, shaped by the instrument's body, with the noise of what drives it. Pitch and loudness are never quite still.
import type { Rng } from '../../rng';
import { bandPass, chain, endSoftly, highPass, lowPass, noise, peak, wander, type Filter } from './filters';

export interface HeldNote {
  readonly at: number;
  readonly length: number;
  readonly hertz: number;
}

interface Playing {
  /** How long the sound takes to speak, and to stop, in seconds. */
  readonly speaks: number;
  readonly stops: number;
  /** How far below the note it starts, in cents, and how soon it is there. */
  readonly scoop: number;
  /** Vibrato: how fast, how deep in cents and in loudness, and how long a note is held before it comes. */
  readonly vibrato: { readonly hertz: number; readonly cents: number; readonly loud: number; readonly after: number };
  /** How far the pitch wanders, in cents. */
  readonly wanders: number;
  /** How long a joined note takes to slide to the next. */
  readonly slides: number;
}

/**
 * Plays one bow or breath, asking `source` for each sample: it is told how far through its cycle the note is (0 to 1),
 * how far each sample goes (`step`), how loud the playing is now (0 to 1), and the note's pitch.
 */
function hold(notes: readonly HeldNote[], how: Playing, rate: number, rng: Rng, source: (phase: number, step: number, loud: number, hertz: number, seconds: number) => number): Float32Array {
  const last = notes.at(-1)!;
  const end = last.at + last.length;
  const total = Math.ceil((end + how.stops * 1.6) * rate);
  const out = new Float32Array(total);
  const drift = wander(rate, 9, rng);
  const [shake, sway] = [wander(rate, 37, rng), wander(rate, 6, rng)];
  const rateOfVibrato = how.vibrato.hertz * (1 + 0.08 * noise(rng));
  // A short note speaks faster, or it would be over before it began.
  const speaks = Math.min(how.speaks, end * 0.35);
  let [phase, index, swing, bend] = [rng(), 0, 0, 0];
  const cents = (hertz: number) => 1200 * Math.log2(hertz);
  for (let k = 0; k < total; k++) {
    const t = k / rate;
    while (index < notes.length - 1 && t >= notes[index + 1].at) {
      bend += cents(notes[index].hertz) - cents(notes[index + 1].hertz);
      index++;
    }
    // The pitch falls onto each new note rather than jumping there.
    bend *= Math.exp(-3 / (how.slides * rate));
    const note = notes[index];
    const held = t - note.at;
    const depth = Math.min(1, Math.max(0, (held - how.vibrato.after) / 0.35));
    swing += rateOfVibrato / rate;
    const wave = Math.sin(2 * Math.PI * swing) * depth;
    const off = bend - how.scoop * Math.exp(-t / 0.03) + how.vibrato.cents * wave + how.wanders * (0.7 * drift() + 0.3 * shake());
    const hertz = note.hertz * 2 ** (off / 1200);
    const step = hertz / rate;
    phase += step;
    phase -= Math.floor(phase);
    const up = t < speaks ? Math.sin((0.5 * Math.PI * t) / speaks) ** 2 : 1;
    const down = t > end ? Math.exp((-3.5 * (t - end)) / how.stops) : 1;
    // Long notes swell a little, then ease.
    const swell = 0.86 + 0.14 * Math.sin(Math.PI * Math.min(1, t / Math.max(0.2, end)));
    const loud = up * down * swell * (1 + how.vibrato.loud * wave + 0.05 * sway());
    out[k] = source(phase, step, loud, hertz, t) * loud;
  }
  return endSoftly(out, rate);
}

/** A saw-tooth, the shape a bow drags a string into, with its corner rounded so that nothing false is heard. */
function saw(phase: number, step: number): number {
  let value = 2 * phase - 1;
  if (phase < step) {
    const x = phase / step;
    value -= x + x - x * x - 1;
  } else if (phase > 1 - step) {
    const x = (phase - 1) / step;
    value -= x * x + x + x + 1;
  }
  return value;
}

const vielleBody = (rate: number, force: number): Filter => chain(
  highPass(rate, 190), peak(rate, 290, 5, 6), peak(rate, 480, 5, 7), peak(rate, 760, 4, 3), peak(rate, 1150, 3, 5), peak(rate, 1700, 4, -5),
  peak(rate, 2500, 2, 5), lowPass(rate, [2800, 3900, 5200][force]),
);

/** The mediaeval fiddle: a rough gut string, little vibrato, and the bow heard on it. */
export function vielle(notes: readonly HeldNote[], force: number, rate: number, rng: Rng): Float32Array {
  const body = vielleBody(rate, force);
  const hiss = bandPass(rate, 2300, 0.7);
  const bowAt = 0.11 + 0.03 * rng();
  return hold(notes, {
    speaks: 0.055, stops: 0.07, scoop: 22, slides: 0.045, wanders: 5,
    vibrato: { hertz: 5.2, cents: 9, loud: 0.05, after: 0.28 },
  }, rate, rng, (phase, step, loud, _hertz, t) => {
    const string = saw(phase, step) - 0.45 * saw((phase + bowAt) % 1, step);
    // The bow grips and lets go once in each cycle, so its noise comes in puffs; and it scratches as it starts.
    const bow = hiss(noise(rng)) * (0.05 + 0.1 * (phase < 0.25 ? 1 : 0) + 0.5 * Math.exp(-t / 0.018));
    return 0.16 * body(string + bow / Math.max(0.3, loud));
  });
}

/** The hurdy-gurdy's drones: strings bowed by a wheel that is never perfectly round. */
export function wheelDrone(chord: readonly number[], seconds: number, rate: number, rng: Rng): Float32Array {
  const out = new Float32Array(Math.ceil((seconds + 0.2) * rate));
  chord.forEach((hertz, i) => {
    const body = chain(highPass(rate, 140), peak(rate, 260, 4, 5), peak(rate, 620, 3, 5), peak(rate, 1300, 2, 4), peak(rate, 2600, 2, 3), lowPass(rate, 3400));
    const hiss = bandPass(rate, 2800, 0.8);
    const turn = 2 * Math.PI * (1.55 + 0.05 * rng());
    const lag = 2 * Math.PI * rng();
    const string = hold([{ at: 0, length: seconds, hertz: hertz * 2 ** (noise(rng) * 2 / 1200) }], {
      speaks: 0.11, stops: 0.09, scoop: 30, slides: 0.02, wanders: 3, vibrato: { hertz: 5, cents: 0, loud: 0, after: 9 },
    }, rate, rng, (phase, step, _loud, _hertz, t) =>
      0.11 * body(saw(phase, step) * (1 + 0.16 * Math.sin(turn * t + lag) + 0.05 * Math.sin(2 * turn * t)) + 0.09 * hiss(noise(rng))));
    const loud = [1, 0.8, 0.7][i] ?? 0.6;
    for (let k = 0; k < Math.min(out.length, string.length); k++) out[k] += loud * string[k];
  });
  return endSoftly(out, rate);
}

/**
 * A narrow pulse, once a cycle, with no more overtones than its width allows: what a reed lets through each time it
 * opens. Its mean is taken off by the instrument's own filter.
 */
const pulse = (phase: number, sharp: number): number => Math.exp(sharp * (Math.cos(2 * Math.PI * phase) - 1));

/** The loose bridge (the *chien*) hammering on the soundboard while the wheel is flicked. */
export function buzz(hertz: number, seconds: number, force: number, rate: number, rng: Rng): Float32Array {
  const board = chain(highPass(rate, 500), peak(rate, 900, 3, 6), peak(rate, 1900, 2.5, 8), peak(rate, 3200, 2, 4), lowPass(rate, 5200));
  return hold([{ at: 0, length: Math.max(0.09, seconds), hertz }], {
    speaks: 0.014, stops: 0.05, scoop: 45, slides: 0.02, wanders: 14, vibrato: { hertz: 5, cents: 0, loud: 0, after: 9 },
  }, rate, rng, (phase, _step, loud) => {
    // It lands a little differently each time.
    const hit = pulse(phase, 220) + 0.55 * pulse((phase + 0.37) % 1, 320);
    return 0.5 * board(hit * (0.8 + 0.4 * rng()) * (0.8 + 0.2 * force) * loud);
  });
}

/** A recorder: nearly a pure tone, its odd overtones stronger than its even ones, in a stream of breath. */
export function recorder(notes: readonly HeldNote[], force: number, rate: number, rng: Rng): Float32Array {
  const overtones = [[1, 1], [2, 0.035], [3, 0.11], [4, 0.012], [5, 0.03], [7, 0.008]] as const;
  const first = notes[0].hertz;
  const [air, chiff] = [bandPass(rate, Math.min(9000, first * 2.6), 0.9), bandPass(rate, Math.min(9000, first * 3), 1.6)];
  return hold(notes, {
    speaks: 0.032, stops: 0.045, scoop: 38, slides: 0.02, wanders: 4,
    vibrato: { hertz: 4.9, cents: 5, loud: 0.09, after: 0.3 },
  }, rate, rng, (phase, step, loud, _hertz, t) => {
    let tone = 0;
    // Harder blowing brings out what is above the first tone.
    for (const [n, size] of overtones) if (n * step < 0.45) tone += (n === 1 ? size : size * loud * (0.7 + 0.4 * force)) * Math.sin(2 * Math.PI * n * phase);
    const breath = air(noise(rng)) * 0.045 + chiff(noise(rng)) * 0.55 * Math.exp(-t / 0.014);
    return 0.42 * (tone + breath);
  });
}

interface Reed {
  /** How much of the cycle the reed is open for: larger is narrower, and brighter. */
  readonly sharp: number;
  readonly bore: (rate: number) => Filter;
  readonly how: Playing;
  readonly level: number;
}

function reed(make: Reed, notes: readonly HeldNote[], force: number, rate: number, rng: Rng): Float32Array {
  const bore = make.bore(rate);
  const hiss = bandPass(rate, 2500, 0.8);
  return hold(notes, make.how, rate, rng, (phase, _step, loud, _hertz, t) => {
    // Played harder, the reed shuts faster and the sound brightens.
    const sharp = make.sharp * (0.45 + 0.55 * loud) * [0.7, 1, 1.35][force];
    const open = pulse(phase, sharp) + 0.35 * pulse(phase, sharp * 6);
    return make.level * bore(open * Math.sqrt(sharp / make.sharp) + 0.05 * hiss(noise(rng)) * (1 + 3 * Math.exp(-t / 0.012)));
  });
}

/** Loud, nasal and quick to speak: its first tone is weaker than the ones above it. */
const SHAWM: Reed = {
  sharp: 14, level: 0.3,
  bore: (rate) => chain(highPass(rate, 520), highPass(rate, 300), peak(rate, 1150, 2.2, 9), peak(rate, 2700, 2.4, 7), lowPass(rate, 4600), lowPass(rate, 6500)),
  how: { speaks: 0.022, stops: 0.04, scoop: 45, slides: 0.018, wanders: 6, vibrato: { hertz: 5.6, cents: 10, loud: 0.05, after: 0.3 } },
};
/** The low one: plummy, with a bark at the front of the note, much as a bassoon. */
const BOMBARD: Reed = {
  sharp: 22, level: 0.34,
  bore: (rate) => chain(highPass(rate, 170), peak(rate, 480, 2.6, 10), peak(rate, 1180, 3, 6), peak(rate, 2200, 3, 2), lowPass(rate, 2500), lowPass(rate, 4200)),
  how: { speaks: 0.026, stops: 0.05, scoop: 70, slides: 0.022, wanders: 7, vibrato: { hertz: 5, cents: 11, loud: 0.06, after: 0.32 } },
};
export const shawm = (notes: readonly HeldNote[], force: number, rate: number, rng: Rng): Float32Array => reed(SHAWM, notes, force, rate, rng);
export const bombard = (notes: readonly HeldNote[], force: number, rate: number, rng: Rng): Float32Array => reed(BOMBARD, notes, force, rate, rng);
