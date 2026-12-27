// Plucked strings, worked out from how a string moves: each overtone starts as strongly as the place it was plucked
// allows, the higher ones are softened by the finger and die away sooner, and the instrument's body lifts some of them.
import type { Rng } from '../../rng';
import { bandPass, endSoftly, noise } from './filters';

export interface PluckedInstrument {
  /** Where along the string it is plucked, from the bridge: 0.5 is the middle. */
  readonly pluckedAt: number;
  /** The pitch above which the finger or quill softens the overtones. */
  readonly soft: number;
  /** How fast a note dies, per second: `[always, for each 1000 Hz, for each 1000 Hz squared]`. */
  readonly dies: readonly [number, number, number];
  /** How far the overtones are stretched sharp by the string's stiffness. */
  readonly stiff: number;
  /** The strings sounded for each note: how much higher (2 is an octave), how far out of tune in cents, how loud. */
  readonly strings: readonly (readonly [number, number, number])[];
  /** The body's resonances: `[pitch in Hz, width in Hz, how much it lifts]`. */
  readonly body: readonly (readonly [number, number, number])[];
  /** Above this the body gives less and less. */
  readonly bodyTop: number;
  /** How much of the knock of the pluck itself is heard, and how high the scrape of it is. */
  readonly knock: number;
  readonly scrape: number;
  readonly scrapeAt: number;
  /** How fast a stopped string falls silent, in seconds. */
  readonly stops: number;
}

const bodyLift = ({ body, bodyTop }: PluckedInstrument, hertz: number): number =>
  (0.35 + body.reduce((sum, [at, width, lift]) => sum + lift / (1 + ((hertz - at) / (width / 2)) ** 2), 0)) / (1 + (hertz / bodyTop) ** 2);

export function pluck(make: PluckedInstrument, hertz: number, seconds: number, force: number, rate: number, rng: Rng): Float32Array {
  const [always, byPitch, bySquare] = make.dies;
  const length = Math.ceil((seconds + 4.5 * make.stops) * rate);
  const out = new Float32Array(length);
  // Nobody plucks in quite the same place twice.
  const place = make.pluckedAt * (1 + 0.16 * noise(rng));
  const soft = make.soft * [0.5, 1, 1.9][force];
  const add = (at: number, dies: number, size: number) => {
    if (at > rate * 0.45) return;
    const w = (2 * Math.PI * at) / rate;
    const r = Math.exp(-dies / rate);
    const [turn, shrink] = [2 * r * Math.cos(w), r * r];
    let [before, now] = [0, size * r * Math.sin(w)];
    // Until it is 80 dB down.
    const end = Math.min(length, Math.ceil((9.2 / dies) * rate));
    for (let k = 1; k < end; k++) {
      out[k] += now;
      const next = turn * now - shrink * before;
      before = now;
      now = next;
    }
  };
  for (const [ratio, cents, loud] of make.strings) {
    const base = hertz * ratio * 2 ** ((cents + 1.2 * noise(rng)) / 1200);
    for (let n = 1; n <= 60; n++) {
      const at = n * base * Math.sqrt(1 + make.stiff * n * n);
      if (at > 12000) break;
      const size = (loud * Math.sin(Math.PI * n * place)) / n * Math.exp(-((at / soft) ** 1.3)) * bodyLift(make, at);
      if (Math.abs(size) < 1e-5) continue;
      const kilo = at / 1000;
      const dies = always + byPitch * kilo + bySquare * kilo * kilo;
      // A string swings two ways at once, and one of them gives its sound to the body more slowly.
      add(at, dies, size * 0.78);
      add(at * 1.0002, dies * 0.42, size * 0.22);
    }
  }
  for (const [at, width, lift] of make.body) add(at * (1 + 0.02 * noise(rng)), Math.PI * width * 1.4, make.knock * lift * 0.12 * (0.8 + 0.4 * rng()));
  const [scrape, tick] = [bandPass(rate, make.scrapeAt, 0.8), 0.004 * rate];
  const softly = 0.0016 * rate;
  const stop = seconds * rate;
  for (let k = 0; k < length; k++) {
    if (k < tick * 8) out[k] += scrape(noise(rng) * Math.exp(-k / tick)) * make.scrape * (0.7 + 0.3 * force);
    if (k < softly) out[k] *= 0.5 - 0.5 * Math.cos((Math.PI * k) / softly);
    if (k > stop) out[k] *= Math.exp(-(k - stop) / (make.stops * rate));
  }
  return endSoftly(out, rate);
}

/** Gut strings in pairs, plucked by a finger near the rose. */
export const LUTE: PluckedInstrument = {
  pluckedAt: 0.15, soft: 4300, dies: [1.7, 2.4, 0.55], stiff: 0.00004,
  strings: [[1, -1.5, 1], [1, 2, 0.85]],
  body: [[128, 40, 0.8], [235, 45, 1], [345, 60, 0.9], [510, 90, 0.9], [760, 140, 0.8], [1250, 400, 0.8], [2300, 900, 0.5]], bodyTop: 4800,
  knock: 1, scrape: 0.16, scrapeAt: 2400, stops: 0.03,
};
/** Small, thin gut strings, played hard with a quill near the bridge, and stopped at once. */
export const GITTERN: PluckedInstrument = {
  pluckedAt: 0.1, soft: 5200, dies: [3.2, 3, 0.4], stiff: 0.00005,
  strings: [[1, -2, 1], [1, 2.5, 0.9]],
  body: [[240, 60, 0.6], [420, 80, 1], [680, 120, 1], [1100, 250, 0.9], [2100, 600, 0.7]], bodyTop: 5200,
  knock: 0.7, scrape: 0.35, scrapeAt: 3800, stops: 0.018,
};
/** Metal strings: they ring long and high. */
export const PSALTERY: PluckedInstrument = {
  pluckedAt: 0.13, soft: 7500, dies: [1.1, 0.7, 0.07], stiff: 0.00016,
  strings: [[1, -2.5, 1], [1, 1, 0.9], [1, 3.5, 0.7]],
  body: [[310, 70, 0.7], [560, 110, 0.9], [980, 200, 0.9], [1900, 600, 0.8], [3400, 1200, 0.6]], bodyTop: 7000,
  knock: 0.5, scrape: 0.25, scrapeAt: 5000, stops: 0.14,
};
/** One thick gut string, plucked by the side of a finger. Its second to sixth overtones carry it on a phone. */
export const PLUCKED_BASS: PluckedInstrument = {
  pluckedAt: 0.13, soft: 2300, dies: [2.8, 4.2, 1.6], stiff: 0.00012,
  strings: [[1, 0, 1]],
  body: [[78, 30, 0.35], [125, 40, 0.4], [225, 80, 1], [340, 110, 1.6], [560, 180, 1.8], [900, 300, 1]], bodyTop: 2600,
  knock: 1.2, scrape: 0.1, scrapeAt: 1100, stops: 0.04,
};
