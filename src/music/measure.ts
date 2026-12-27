// Music measured, for the tests and for whoever cannot listen: loudness as broadcasters measure it (ITU-R BS.1770),
// peaks, clicks and spectra. No page loads it.
import { highPass } from './sound/filters';
import { fourier } from './sound/fourier';

const toDecibels = (power: number): number => 10 * Math.log10(Math.max(1e-12, power));

/** Loudness in LUFS over the whole of it, quiet passages left out as the standard says. */
export function loudness(channels: readonly Float32Array[], rate: number): number {
  const blocks = blockPowers(channels, rate, 0.4, 0.1);
  const lufs = (powers: number[]) => -0.691 + toDecibels(powers.reduce((sum, p) => sum + p, 0) / Math.max(1, powers.length));
  const heard = blocks.filter((p) => lufs([p]) > -70);
  const gate = lufs(heard) - 10;
  return lufs(heard.filter((p) => lufs([p]) > gate));
}

/** Loudness of each short stretch, in LUFS. */
export const loudnessOverTime = (channels: readonly Float32Array[], rate: number, window = 0.4, hop = 0.4): number[] =>
  blockPowers(channels, rate, window, hop).map((p) => -0.691 + toDecibels(p));

function blockPowers(channels: readonly Float32Array[], rate: number, window: number, hop: number): number[] {
  const [size, every] = [Math.round(window * rate), Math.round(hop * rate)];
  const powers: number[] = [];
  channels.forEach((samples) => {
    // The ear's own weighting: a shelf up above 1.5 kHz for the head, and less of what is very low.
    const [low, head] = [highPass(rate, 38, 0.5), shelf(rate)];
    const sums = new Float64Array(samples.length + 1);
    for (let k = 0; k < samples.length; k++) sums[k + 1] = sums[k] + low(head(samples[k])) ** 2;
    for (let start = 0, i = 0; start + size <= samples.length; start += every, i++) powers[i] = (powers[i] ?? 0) + (sums[start + size] - sums[start]) / size;
  });
  return powers;
}

/** The standard's shelf: 4 dB more above about 1.7 kHz. */
function shelf(rate: number) {
  const a = 10 ** (4 / 40);
  const w = (2 * Math.PI * 1682) / rate;
  const [cos, alpha] = [Math.cos(w), Math.sin(w) / (2 * 0.7072)];
  const root = 2 * Math.sqrt(a) * alpha;
  const a0 = a + 1 - (a - 1) * cos + root;
  const [b0, b1, b2, a1, a2] = [a * (a + 1 + (a - 1) * cos + root), -2 * a * (a - 1 + (a + 1) * cos), a * (a + 1 + (a - 1) * cos - root), 2 * (a - 1 - (a + 1) * cos), a + 1 - (a - 1) * cos - root].map((v) => v / a0);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return (x: number) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

/** The highest sample, in decibels under full scale (0 is as loud as a file can hold). */
export const peakOf = (channels: readonly Float32Array[]): number =>
  20 * Math.log10(Math.max(1e-9, channels.reduce((most, samples) => samples.reduce((m, v) => Math.max(m, Math.abs(v)), most), 0)));

/** How strong each pitch is, as power, in steps of `rate / size`. */
export function spectrum(samples: Float32Array, size: number, from = 0): Float64Array {
  const [re, im] = [new Float64Array(size), new Float64Array(size)];
  for (let k = 0; k < size && from + k < samples.length; k++) re[k] = samples[from + k] * (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / size));
  fourier(re, im);
  return Float64Array.from({ length: size / 2 }, (_, k) => (re[k] ** 2 + im[k] ** 2) / size);
}

/** Decibels of each of a note's first overtones, against the strongest. */
export function overtones(samples: Float32Array, rate: number, hertz: number, count: number, from = 0): number[] {
  const size = 16384;
  const powers = spectrum(samples, size, from);
  const sizes = Array.from({ length: count }, (_, i) => {
    const at = ((i + 1) * hertz * size) / rate;
    const reach = Math.max(3, at * 0.012);
    let sum = 0;
    for (let k = Math.max(1, Math.floor(at - reach)); k <= at + reach && k < powers.length; k++) sum += powers[k];
    return sum;
  });
  const most = Math.max(...sizes);
  return sizes.map((s) => toDecibels(s / most));
}

