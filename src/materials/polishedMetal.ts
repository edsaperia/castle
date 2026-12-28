// Polished things close to, painted as a ball of each: how bright it is by the way a face is turned to whoever looks. A
// face then takes its light from the picture of the ball (a Three.js "matcap"), so metal shines as it moves, in any
// room and by night, and costs next to nothing to draw. Plain pixels, made by code.
import { createRng } from '../rng';

type Colour = readonly [red: number, green: number, blue: number];

export interface Polish {
  /** Its colours from the dark side to the light, and of the glint. From 0 to 1. */
  readonly dark: Colour;
  readonly middle: Colour;
  readonly light: Colour;
  readonly glint: Colour;
  /** How strong the glint is, and how small: larger numbers make it smaller. */
  readonly shine: number;
  readonly tight: number;
  /** How strongly it mirrors a bright room over a dark floor, as metal does. */
  readonly mirror: number;
}

export const POLISHES = {
  brass: { dark: [0.2, 0.1, 0.03], middle: [0.72, 0.49, 0.17], light: [0.98, 0.82, 0.45], glint: [1, 0.97, 0.82], shine: 0.95, tight: 26, mirror: 0.42 },
  copper: { dark: [0.2, 0.07, 0.04], middle: [0.7, 0.36, 0.22], light: [0.97, 0.66, 0.47], glint: [1, 0.93, 0.85], shine: 0.9, tight: 26, mirror: 0.42 },
  steel: { dark: [0.1, 0.12, 0.15], middle: [0.5, 0.55, 0.6], light: [0.86, 0.9, 0.93], glint: [1, 1, 1], shine: 1, tight: 34, mirror: 0.5 },
  iron: { dark: [0.04, 0.045, 0.055], middle: [0.17, 0.18, 0.2], light: [0.38, 0.39, 0.41], glint: [0.85, 0.85, 0.82], shine: 0.4, tight: 12, mirror: 0.2 },
  leather: { dark: [0.07, 0.035, 0.02], middle: [0.29, 0.165, 0.095], light: [0.45, 0.28, 0.17], glint: [0.75, 0.6, 0.45], shine: 0.12, tight: 7, mirror: 0 },
  ruby: { dark: [0.2, 0, 0.03], middle: [0.62, 0.03, 0.1], light: [0.98, 0.25, 0.28], glint: [1, 0.95, 0.95], shine: 1, tight: 40, mirror: 0.2 },
  /** Glass with something in it, to be laid over with its colour. */
  glass: { dark: [0.38, 0.38, 0.42], middle: [0.86, 0.86, 0.88], light: [1, 1, 1], glint: [1, 1, 1], shine: 1, tight: 30, mirror: 0.25 },
  paw: { dark: [0.42, 0.22, 0.2], middle: [0.86, 0.6, 0.55], light: [1, 0.83, 0.78], glint: [1, 0.95, 0.9], shine: 0.2, tight: 9, mirror: 0 },
  fur: { dark: [0.2, 0.17, 0.15], middle: [0.55, 0.48, 0.43], light: [0.79, 0.73, 0.67], glint: [1, 1, 1], shine: 0, tight: 5, mirror: 0 },
  /** Mouse's sleeves, of soft brown leather, and the worn edge of her bracers. */
  sleeve: { dark: [0.12, 0.07, 0.05], middle: [0.42, 0.28, 0.2], light: [0.62, 0.44, 0.33], glint: [1, 0.9, 0.8], shine: 0.05, tight: 6, mirror: 0 },
  edge: { dark: [0.24, 0.15, 0.08], middle: [0.63, 0.45, 0.28], light: [0.84, 0.66, 0.45], glint: [1, 1, 1], shine: 0.05, tight: 6, mirror: 0 },
} as const satisfies Record<string, Polish>;
export type PolishName = keyof typeof POLISHES;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (low: number, high: number, value: number) => { const k = Math.min(1, Math.max(0, (value - low) / (high - low))); return k * k * (3 - 2 * k); };
/** Where the light is from: over the left shoulder. */
const LIGHT = (([x, y, z]) => { const long = Math.hypot(x, y, z); return [x / long, y / long, z / long]; })([-0.5, 0.72, 0.62]);

/** The ball, `size` pixels across, as red, green, blue and alpha, from the lowest row up. */
export function polishedBall({ dark, middle, light, glint, shine, tight, mirror }: Polish, size = 128): Uint8Array<ArrayBuffer> {
  const pixels = new Uint8Array(size * size * 4);
  const rng = createRng(7);
  // A few broad strokes of the brush, so that it is painted and not only worked out.
  const strokes = Array.from({ length: 5 }, () => ({ way: rng() * Math.PI, wave: 5 + rng() * 9, start: rng() * 6, strength: 0.012 + rng() * 0.014 }));
  for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
    let [x, y] = [((column + 0.5) / size) * 2 - 1, ((row + 0.5) / size) * 2 - 1];
    const out = Math.hypot(x, y);
    if (out > 0.995) [x, y] = [(x / out) * 0.995, (y / out) * 0.995];
    const z = Math.sqrt(1 - x * x - y * y);
    const facing = x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2];
    // What it mirrors: light from above, and the floor from below.
    const up = 2 * z * y;
    const room = smooth(-0.1, 0.5, up) * 0.9 - smooth(0.05, -0.18, up) * smooth(-0.98, -0.8, up) * 0.3;
    const stroke = strokes.reduce((sum, one) => sum + one.strength * Math.sin((x * Math.cos(one.way) + y * Math.sin(one.way)) * one.wave + one.start), 0);
    const tone = 0.5 + 0.45 * (facing - 0.5) + mirror * room * 0.55 + stroke;
    // The glint, about the line half way between the light and the eye.
    const half = (([a, b, c]) => { const long = Math.hypot(a, b, c); return (x * a + y * b + z * c) / long; })([LIGHT[0], LIGHT[1], LIGHT[2] + 1]);
    const spark = shine * Math.max(0, half) ** (tight * 2);
    for (let c = 0; c < 3; c++) {
      const own = tone < 0.5 ? mix(dark[c], middle[c], smooth(0, 0.5, Math.max(0, tone))) : mix(middle[c], light[c], smooth(0.5, 1, tone));
      pixels[(row * size + column) * 4 + c] = Math.round(255 * Math.min(1, mix(own, glint[c], Math.min(1, spark))));
    }
    pixels[(row * size + column) * 4 + 3] = 255;
  }
  return pixels;
}

/** Fine lines along metal that has been brushed or filed, light and dark about 1 at 232. It repeats both ways. */
export function brushedLines(seed: number, size = 128): Uint8Array<ArrayBuffer> {
  const rng = createRng(seed);
  const pixels = new Uint8Array(size * size * 4).fill(255);
  const tones = new Float32Array(size * size);
  for (let i = 0; i < size * 7; i++) {
    const [row, from, long, by] = [Math.floor(rng() * size), Math.floor(rng() * size), size * (0.15 + rng() * 0.6), (rng() - 0.5) * 0.09];
    for (let k = 0; k < long; k++) tones[row * size + ((from + k) % size)] += by * Math.sin((Math.PI * k) / long);
  }
  tones.forEach((tone, i) => pixels.fill(Math.round(Math.min(255, Math.max(150, 232 * (1 + tone)))), i * 4, i * 4 + 3));
  return pixels;
}
