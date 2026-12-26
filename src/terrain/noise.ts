import type { Rng } from '../rng';

/** Smooth noise over the plan: about -1 to 1, changing over a distance of about 1. */
export type Noise = (x: number, y: number) => number;

const TABLE = 256;
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Gradient (Perlin) noise. Each call takes its own table from the generator, so no two layers line up. */
export function createNoise(rng: Rng): Noise {
  const order = Uint8Array.from({ length: TABLE }, (_, i) => i);
  for (let i = TABLE - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const gradientX = new Float32Array(TABLE);
  const gradientY = new Float32Array(TABLE);
  for (let i = 0; i < TABLE; i++) {
    const angle = rng() * Math.PI * 2;
    gradientX[i] = Math.cos(angle);
    gradientY[i] = Math.sin(angle);
  }
  const corner = (cx: number, cy: number, dx: number, dy: number) => {
    const g = order[(order[cx & 255] + cy) & 255];
    return gradientX[g] * dx + gradientY[g] * dy;
  };
  return (x, y) => {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    const dx = x - cx;
    const dy = y - cy;
    const s = fade(dx);
    const t = fade(dy);
    const a = corner(cx, cy, dx, dy);
    const b = corner(cx + 1, cy, dx - 1, dy);
    const c = corner(cx, cy + 1, dx, dy - 1);
    const d = corner(cx + 1, cy + 1, dx - 1, dy - 1);
    return 1.5 * (a + (b - a) * s + (c - a + (a - b - c + d) * s) * t);
  };
}

/** Layered noise (fBm): each octave is twice as fine as the one before and half as strong. */
export function layered(noise: Noise, x: number, y: number, octaves: number): number {
  let sum = 0;
  let strength = 0.5;
  for (let octave = 0; octave < octaves; octave++) {
    sum += noise(x, y) * strength;
    // The offset keeps every octave's zero points from meeting at the origin.
    x = x * 2 + 17.3;
    y = y * 2 - 9.1;
    strength /= 2;
  }
  return sum;
}

/** Ridged noise, 0 to about 1: folded at zero, so its crests are sharp. Fine ridges grow only on the large ones. */
export function ridged(noise: Noise, x: number, y: number, octaves: number): number {
  let sum = 0;
  let strength = 0.55;
  let weight = 1;
  for (let octave = 0; octave < octaves; octave++) {
    const fold = 1 - Math.min(1, Math.abs(noise(x, y)) * 1.4);
    const ridge = fold * fold * weight;
    sum += ridge * strength;
    weight = Math.min(1, ridge * 1.6);
    x = x * 2.1 + 31.7;
    y = y * 2.1 + 11.9;
    strength /= 2;
  }
  return sum;
}

/** 0 below `from`, 1 above `to`, smooth between. */
export function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
