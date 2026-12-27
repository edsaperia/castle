// The small tools the instruments are made with: filters and noise, a sample at a time.
import type { Rng } from '../../rng';

export type Filter = (input: number) => number;

/** Two-pole filters, after Robert Bristow-Johnson's well-known recipes. */
function biquad(b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): Filter {
  const [p, q, r, s, t] = [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return (x) => {
    const y = p * x + q * x1 + r * x2 - s * y1 - t * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

function shape(rate: number, hertz: number, q: number) {
  const w = (2 * Math.PI * Math.min(hertz, rate * 0.45)) / rate;
  return { cos: Math.cos(w), alpha: Math.sin(w) / (2 * q) };
}

export function lowPass(rate: number, hertz: number, q = Math.SQRT1_2): Filter {
  const { cos, alpha } = shape(rate, hertz, q);
  return biquad((1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha);
}

export function highPass(rate: number, hertz: number, q = Math.SQRT1_2): Filter {
  const { cos, alpha } = shape(rate, hertz, q);
  return biquad((1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha);
}

export function bandPass(rate: number, hertz: number, q: number): Filter {
  const { cos, alpha } = shape(rate, hertz, q);
  return biquad(alpha, 0, -alpha, 1 + alpha, -2 * cos, 1 - alpha);
}

/** Lifts (or lowers) the sound round one pitch by some decibels: a resonance of a body or a bore. */
export function peak(rate: number, hertz: number, q: number, decibels: number): Filter {
  const { cos, alpha } = shape(rate, hertz, q);
  const a = 10 ** (decibels / 40);
  return biquad(1 + alpha * a, -2 * cos, 1 - alpha * a, 1 + alpha / a, -2 * cos, 1 - alpha / a);
}

export const chain = (...filters: Filter[]): Filter => (input) => filters.reduce((value, filter) => filter(value), input);

export const noise = (rng: Rng): number => 2 * rng() - 1;

/** A value that wanders about 0, some `hertz` times a second, seldom past ±1: a hand or a breath that is never quite still. */
export function wander(rate: number, hertz: number, rng: Rng): () => number {
  const every = Math.max(1, Math.round(rate / hertz));
  let [from, to, k] = [0, noise(rng), 0];
  return () => {
    if (k === every) { from = to; to = noise(rng); k = 0; }
    const t = k++ / every;
    return from + (to - from) * t * t * (3 - 2 * t);
  };
}

/** Fades the last few thousandths of a second to nothing, so that no sound ends in a click. */
export function endSoftly(samples: Float32Array, rate: number, seconds = 0.012): Float32Array {
  const length = Math.min(samples.length, Math.round(rate * seconds));
  for (let k = 0; k < length; k++) samples[samples.length - 1 - k] *= k / length;
  return samples;
}
