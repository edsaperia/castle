// The room they play in: a small stone hall, as the echo of one clap in it, for the left ear and the right.
import { createRng } from '../../rng';
import { lowPass, highPass, noise } from './filters';

/** Seconds until the echo is 60 dB down, for low sounds; high ones go sooner. */
export const ECHO_SECONDS = 1.25;

export function roomEcho(rate: number, seed = 7): [Float32Array, Float32Array] {
  return [0, 1].map((ear) => {
    const rng = createRng(seed + ear * 101);
    const out = new Float32Array(Math.ceil(ECHO_SECONDS * rate));
    // The first few walls, heard one by one.
    for (const [ms, size] of [[11, 0.5], [17, -0.42], [23, 0.36], [31, 0.3], [41, -0.24], [53, 0.2]]) out[Math.round(((ms + ear * 1.7 + 2 * rng()) / 1000) * rate)] += size;
    // Then too many to tell apart: a low band that lingers and a high one that stone and air soon take.
    for (const [filter, size, dies] of [[lowPass(rate, 900), 0.2, 6.9 / ECHO_SECONDS], [highPass(rate, 900), 0.075, 6.9 / 0.7]] as const) {
      const top = lowPass(rate, 5500);
      for (let k = 0; k < out.length; k++) {
        const t = k / rate;
        out[k] += top(filter(noise(rng))) * size * Math.min(1, t / 0.03) * Math.exp(-dies * t);
      }
    }
    // No rumble, and the same strength at any sampling rate.
    const rumble = highPass(rate, 160);
    let power = 0;
    for (let k = 0; k < out.length; k++) {
      out[k] = rumble(out[k]);
      power += out[k] * out[k];
    }
    const scale = 1 / Math.sqrt(power);
    for (let k = 0; k < out.length; k++) out[k] *= scale * Math.min(1, (out.length - k) / (0.05 * rate));
    return out;
  }) as [Float32Array, Float32Array];
}
