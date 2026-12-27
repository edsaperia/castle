// What the sounds of the world are shaped with: bursts, rings, grains, whistles, creaks, breaths and grunts. Plain samples.
import { bandPass, lowPass, noise } from '../music/sound/filters';
import type { Rng } from '../rng';

export const blank = (seconds: number, rate: number) => new Float32Array(Math.round(seconds * rate));

/** Adds a burst of filtered noise that comes at once, or within `rises`, and dies by a factor of e in `dies` seconds. */
export function burst(out: Float32Array, rate: number, rng: Rng, { at = 0, size, dies, rises = 0.0008, filter }: { at?: number; size: number; dies: number; rises?: number; filter: (x: number) => number }): void {
  const start = Math.round(at * rate);
  for (let k = 0; start + k < out.length && k < (rises + dies * 8) * rate; k++) {
    const t = k / rate;
    out[start + k] += size * filter(noise(rng)) * (t < rises ? t / rises : Math.exp(-(t - rises) / dies));
  }
}

/** Adds something that rings: each pitch in Hz, how fast it dies per second, and its size. */
export function ring(out: Float32Array, rate: number, at: number, modes: readonly (readonly [hertz: number, dies: number, size: number])[]): void {
  const start = Math.round(at * rate);
  for (const [hertz, dies, size] of modes) {
    for (let k = 0; start + k < out.length && k < (8 / dies) * rate; k++) {
      const t = k / rate;
      out[start + k] += size * Math.min(1, t / 0.0007) * Math.exp(-dies * t) * Math.sin(2 * Math.PI * hertz * t);
    }
  }
}

/** Many small grains, as of gravel or grass, within `seconds`, thickest in the middle. */
export function grains(out: Float32Array, rate: number, rng: Rng, { count, seconds, low, high, dies, size }: { count: number; seconds: number; low: number; high: number; dies: number; size: number }): void {
  for (let n = 0; n < count; n++) {
    const at = seconds * (rng() + rng()) / 2;
    burst(out, rate, rng, { at, size: size * (0.3 + 0.7 * rng() ** 2), dies: dies * (0.5 + rng()), filter: bandPass(rate, low * (high / low) ** rng(), 1.2) });
  }
}

/** A whistle that glides through its pitches: `[seconds, Hz, size]`, as birds do. */
export function whistle(out: Float32Array, rate: number, at: number, points: readonly (readonly [seconds: number, hertz: number, size: number])[], rough = 0, rng?: Rng): number {
  let phase = 0;
  const end = points.at(-1)![0];
  for (let k = 0, i = 0; k < end * rate; k++) {
    const t = k / rate;
    while (i < points.length - 2 && t >= points[i + 1][0]) i++;
    const [[from, low, soft], [to, high, loud]] = [points[i], points[i + 1]];
    const share = (t - from) / (to - from);
    phase += (low * (high / low) ** share) / rate;
    const own = Math.round(at * rate) + k;
    if (own < out.length) out[own] += (soft + (loud - soft) * share) * (Math.sin(2 * Math.PI * phase) + rough * (rng ? noise(rng) : 0));
  }
  return at + end;
}

/** A creak: something that sticks and slips, faster and slower, through the wood or the rope that it shakes. */
export function creak(rate: number, rng: Rng, seconds: number, slips: readonly [from: number, to: number], body: readonly number[]): Float32Array {
  const out = blank(seconds + 0.1, rate);
  const wood = body.map((hertz) => bandPass(rate, hertz * (1 + 0.08 * noise(rng)), 9));
  let phase = 0;
  for (let k = 0; k < out.length; k++) {
    const t = k / rate / seconds;
    if (t < 1) phase += (slips[0] + (slips[1] - slips[0]) * t) * (1 + 0.25 * noise(rng)) / rate;
    const slip = phase >= 1 && t < 1 ? 1 : 0;
    if (slip) phase -= 1;
    const x = slip * (0.5 + 0.5 * rng()) * Math.sin(Math.PI * Math.min(1, t)) * 14;
    for (const one of wood) out[k] += one(x);
  }
  return out;
}

/** A breath through a small nose, or a mouth: how long, and from which pitch to which in Hz. */
export function sigh(out: Float32Array, rate: number, rng: Rng, at: number, seconds: number, [from, to]: readonly [number, number], size: number): void {
  const [start, end, hush] = [bandPass(rate, from, 1.3), bandPass(rate, to, 1.3), lowPass(rate, 5200)];
  const count = Math.round(seconds * rate);
  for (let k = 0; k < count && Math.round(at * rate) + k < out.length; k++) {
    const share = k / count;
    const x = noise(rng);
    out[Math.round(at * rate) + k] += size * hush(start(x) * (1 - share) + end(x) * share) * Math.sin(Math.PI * share ** 0.8) ** 1.5;
  }
}

/** How a man grunts it: each syllable's length, the pitch it goes from and to as shares of his own, its vowel, its size and the gap after it. */
export type Syllable = readonly [seconds: number, from: number, to: number, vowel: readonly [number, number], size: number, gap: number];
export const [OO, OH, AH, EH, MM] = [[320, 780], [470, 850], [720, 1150], [540, 1650], [240, 1000]] as const;
/** `rough` is how much of the voice is breath and gravel. */
export function grunts(rate: number, rng: Rng, pitch: number, syllables: readonly Syllable[], rough = 0.06): Float32Array {
  const out = blank(syllables.reduce((sum, [seconds, , , , , gap]) => sum + seconds + gap, 0.08), rate);
  let [at, phase] = [0.02, 0];
  for (const [seconds, from, to, vowel, size, gap] of syllables) {
    const mouth = [bandPass(rate, vowel[0], 4), bandPass(rate, vowel[1], 6)];
    const [start, count] = [Math.round(at * rate), Math.round(seconds * rate)];
    for (let k = 0; k < count; k++) {
      const share = k / count;
      phase += (pitch * (from + (to - from) * share) * (1 + 0.012 * Math.sin((2 * Math.PI * 5.5 * k) / rate))) / rate;
      const x = Math.exp(14 * (Math.cos(2 * Math.PI * phase) - 1)) - 0.1 + rough * noise(rng);
      if (start + k < out.length) out[start + k] += size * Math.sin(Math.PI * share ** 0.7) ** 0.6 * (mouth[0](x) + 0.6 * mouth[1](x));
    }
    at += seconds + gap;
  }
  return out.map(lowPass(rate, 2600));
}
