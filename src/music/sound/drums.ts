// Drums, cymbals and snaps: a skin or a disc rings at pitches that are not a harmonic series, each dying at its own speed.
import type { Rng } from '../../rng';
import { bandPass, chain, endSoftly, highPass, lowPass, noise, type Filter } from './filters';

/** Where an ideal round skin rings, as multiples of its lowest pitch. */
const SKIN = [1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501] as const;

/** Adds one ringing pitch. `falls` is how much sharper it starts: a struck skin is stretched for a moment. */
function ring(out: Float32Array, rate: number, hertz: number, dies: number, size: number, falls = 0): void {
  let phase = 0;
  const end = Math.min(out.length, Math.ceil((8 / dies) * rate));
  for (let k = 0; k < end; k++) {
    const t = k / rate;
    phase += (2 * Math.PI * hertz * (1 + falls * Math.exp(-t / 0.025))) / rate;
    out[k] += size * Math.exp(-dies * t) * Math.sin(phase);
  }
}

function hiss(out: Float32Array, rate: number, filter: Filter, size: number, dies: number, rng: Rng, from = 0): void {
  for (let k = Math.round(from * rate); k < out.length; k++) {
    const t = k / rate - from;
    if (t > 9 / dies) break;
    out[k] += filter(noise(rng)) * size * Math.exp(-dies * t);
  }
}

const ROUND = 1.1;

const finish = (out: Float32Array, rate: number, level: number, softly = 0.0008): Float32Array => {
  // A skin gives way when it is hit hard, so the blow is rounded off rather than a spike.
  for (let k = 0; k < out.length; k++) out[k] = level * ROUND * Math.tanh((out[k] * Math.min(1, k / (softly * rate))) / ROUND);
  return endSoftly(out, rate);
};

export function frameDrum(stroke: string, force: number, rate: number, rng: Rng): Float32Array {
  const middle = stroke === 'D';
  const out = new Float32Array(Math.ceil((middle ? 0.65 : 0.3) * rate));
  const base = 104 * (1 + 0.015 * noise(rng));
  if (middle) {
    // Struck in the middle, the lowest pitches ring; a phone's speaker hears the ones from 140 Hz up.
    SKIN.forEach((ratio, i) => ring(out, rate, base * ratio, 9 + 5 * i, [0.5, 0.65, 0.85, 0.85, 0.8, 0.7, 0.6, 0.5][i], 0.09 + 0.05 * force));
    hiss(out, rate, bandPass(rate, 520, 0.7), 2.6, 70, rng);
    return finish(out, rate, 0.42);
  }
  SKIN.forEach((ratio, i) => ring(out, rate, base * 2.6 * ratio, 38 + 9 * i, [0.25, 0.4, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25][i], 0.03));
  hiss(out, rate, bandPass(rate, 2600, 0.8), 0.9 + 0.3 * force, 95, rng);
  return finish(out, rate, 0.24, 0.0004);
}

export function tabor(stroke: string, force: number, rate: number, rng: Rng): Float32Array {
  const hard = stroke === 'x';
  const out = new Float32Array(Math.ceil(0.4 * rate));
  const base = 236 * (1 + 0.012 * noise(rng));
  SKIN.forEach((ratio, i) => ring(out, rate, base * ratio, 16 + 7 * i, [0.5, 0.6, 0.5, 0.4, 0.35, 0.3, 0.25, 0.2][i], 0.05));
  // The gut snare rattles against the skin just after the stick lands.
  hiss(out, rate, chain(highPass(rate, 1300), lowPass(rate, 6500)), hard ? 0.95 + 0.15 * force : 0.7, hard ? 22 : 36, rng, 0.003);
  hiss(out, rate, bandPass(rate, 1900, 1.2), hard ? 1.1 : 0.4, 260, rng);
  return finish(out, rate, hard ? 0.34 : 0.15, 0.0004);
}

export function fingerCymbals(force: number, rate: number, rng: Rng): Float32Array {
  const out = new Float32Array(Math.ceil(1.6 * rate));
  // Two cymbals, never quite the same, so each pitch beats slowly against its twin.
  const pitches = [[2310, 3.2, 1], [4090, 4.2, 0.7], [5480, 5.5, 0.55], [6890, 7, 0.4], [8820, 9, 0.25]];
  for (const [hertz, dies, size] of pitches) {
    ring(out, rate, hertz * (1 + 0.001 * noise(rng)), dies, size * 0.6);
    ring(out, rate, hertz * (1.0022 + 0.001 * noise(rng)), dies * 1.1, size * 0.5);
  }
  hiss(out, rate, highPass(rate, 5000), 0.5 + 0.2 * force, 300, rng);
  return finish(out, rate, 0.2, 0.0006);
}

export function fingerSnap(force: number, rate: number, rng: Rng): Float32Array {
  const out = new Float32Array(Math.ceil(0.22 * rate));
  // Several people, not quite together: the finger slides off the thumb, then slaps the palm, whose hollow gives the pitch.
  for (let person = 0; person < 3; person++) {
    const late = person === 0 ? 0 : 0.004 + 0.009 * rng();
    const hollow = 1650 * (1 + 0.16 * noise(rng));
    hiss(out, rate, highPass(rate, 3500), 0.06, 200, rng, late);
    hiss(out, rate, chain(bandPass(rate, hollow, 2.6)), 1.9 - 0.4 * person + 0.2 * force, 95, rng, late + 0.009);
    hiss(out, rate, bandPass(rate, hollow * 2.1, 2), 0.9 - 0.2 * person, 150, rng, late + 0.009);
  }
  return finish(out, rate, 0.42, 0.0004);
}
