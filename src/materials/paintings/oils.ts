import { metres } from '../../scale';
import { clamp01, deriveSeed, hash01, noiseField, smoothstep } from '../noise';
import { createSurface, type Colour, type Surface } from '../surface';

/** The colour of a picture at a point: x from 0 (left) to 1, y from 0 (bottom) to 1. */
export type Scene = (x: number, y: number) => Colour;

export interface OilLook {
  /** How old it is: 0 is fresh, 1 is under a deep amber varnish with many cracks. */
  age?: number;
  /** The warm ground the picture was painted over, which shows where strokes part. */
  ground?: Colour;
}

/** The varnish darkens and yellows, blue most of all. */
const AMBER: Colour = [1, 0.93, 0.76];

/**
 * Paints a scene in strokes of a loaded brush, then ages it (Ed, 2026-12-26: "make all of the textures have a bit of a
 * painterly look"; the brief for paintings: "visible brushwork, glazes, and a slightly darkened varnish").
 *
 * - Strokes are longer than they are wide and follow a slow flow, each one colour, the colour of the scene at its middle.
 *   Where the scene changes sharply, as round an eye or a mast, the exact scene shows through, so small things still read.
 * - Between strokes a little of the warm ground shows.
 * - The bristles leave ridges along each stroke, and pale paint lies thicker than dark (impasto), for the light to catch.
 * - A glaze of varnish yellows and darkens it, most at the edges, and fine cracks run through it.
 */
export function paintInOils(seed: number, width: number, height: number, scene: Scene, { age = 0.5, ground = [150, 96, 52] }: OilLook = {}): Surface {
  const surface = createSurface(width, height, metres(1), { tiles: false, roughness: 0.42 });
  // The scene once for every pixel: strokes take their colour from here.
  const exact = new Float32Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = scene((x + 0.5) / width, (y + 0.5) / height);
      const i = (y * width + x) * 3;
      exact[i] = r;
      exact[i + 1] = g;
      exact[i + 2] = b;
    }
  }
  // Softened a little, so that no edge is cut to the pixel: a brush has none.
  const soft = new Float32Array(exact.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const row = Math.min(Math.max(y + dy, 0), height - 1) * width;
          for (let dx = -1; dx <= 1; dx++) sum += exact[(row + Math.min(Math.max(x + dx, 0), width - 1)) * 3 + c] * (dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1);
        }
        soft[(y * width + x) * 3 + c] = sum / 16;
      }
    }
  }
  exact.set(soft);
  // About 60 strokes across, whatever the size, so that a small panel and a great canvas are painted with the same hand.
  const dab = Math.max(2.5, Math.max(width, height) / 60);
  const [across, up] = [Math.ceil(width / dab) + 2, Math.ceil(height / dab) + 2];
  const dabs = Array.from({ length: across * up }, (_, k) => {
    const x = ((k % across) - 0.5 + hash01(k, seed)) * dab;
    const y = (Math.floor(k / across) - 0.5 + hash01(k, seed + 1)) * dab;
    const i = (Math.min(Math.max(Math.round(y), 0), height - 1) * width + Math.min(Math.max(Math.round(x), 0), width - 1)) * 3;
    const light = 0.93 + 0.14 * hash01(k, seed + 2);
    // A stroke is a little warmer or cooler than the next.
    const warm = (hash01(k, seed + 3) - 0.5) * 0.06;
    return { x, y, r: exact[i] * light * (1 + warm), g: exact[i + 1] * light, b: exact[i + 2] * light * (1 - warm), phase: hash01(k, seed + 4) * 6.3 };
  });
  const flow = noiseField(width, height, deriveSeed(seed, 'flow'), { cells: [4, 4], octaves: 2 });
  const grain = noiseField(width, height, deriveSeed(seed, 'canvas'), { cells: [Math.max(2, Math.round(width / 3)), Math.max(2, Math.round(height / 3))], octaves: 1 });
  const cracks = noiseField(width, height, deriveSeed(seed, 'cracks'), { cells: [12, 12], octaves: 3 });
  const finer = noiseField(width, height, deriveSeed(seed, 'fine cracks'), { cells: [30, 30], octaves: 2 });
  const crackWidth = 0.004 + 0.01 * age;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const [c, r] = [Math.floor(x / dab) + 1, Math.floor(y / dab) + 1];
      const turn = flow[i] * Math.PI * 2;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      let nearest = dabs[0];
      let best = Infinity;
      let side = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const other = dabs[Math.min(Math.max(r + dr, 0), up - 1) * across + Math.min(Math.max(c + dc, 0), across - 1)];
          const [dx, dy] = [(x - other.x) / dab, (y - other.y) / dab];
          const [along, beside] = [dx * cos + dy * sin, dy * cos - dx * sin];
          const distance = (along / 1.8) ** 2 + beside ** 2;
          if (distance < best) [best, nearest, side] = [distance, other, beside];
        }
      }
      const e = i * 3;
      const [er, eg, eb] = [exact[e], exact[e + 1], exact[e + 2]];
      // Fine work where the scene changes sharply under the stroke.
      const differs = Math.abs(nearest.r - er) + Math.abs(nearest.g - eg) + Math.abs(nearest.b - eb);
      const own = 0.22 + 0.6 * smoothstep(50, 160, differs);
      let [red, green, blue] = [nearest.r + (er - nearest.r) * own, nearest.g + (eg - nearest.g) * own, nearest.b + (eb - nearest.b) * own];
      // The ground between strokes.
      const thin = smoothstep(0.55, 0.95, best) * 0.35;
      red += (ground[0] - red) * thin;
      green += (ground[1] - green) * thin;
      blue += (ground[2] - blue) * thin;
      const bristle = Math.sin(side * 9 + nearest.phase);
      const lightness = (red + green + blue) / 765;
      // Varnish: amber everywhere, more at the edges, where old varnish was never cleaned off.
      const edge = smoothstep(0.3, 0.72, Math.max(Math.abs(x / width - 0.5), Math.abs(y / height - 0.5)) * 1.1 + 0.15 * Math.hypot(x / width - 0.5, y / height - 0.5));
      const varnish = age * (0.55 + 0.45 * edge);
      const crack = (1 - smoothstep(0, crackWidth, Math.abs(cracks[i] - 0.5))) * 0.8 + (1 - smoothstep(0, crackWidth * 0.6, Math.abs(finer[i] - 0.5))) * 0.5 * age;
      const dark = (1 - 0.16 * varnish) * (1 - 0.22 * clamp01(crack)) * (0.96 + 0.08 * grain[i]) * (0.97 + 0.03 * bristle);
      surface.colour[i * 4] = red * (1 - varnish * (1 - AMBER[0])) * dark;
      surface.colour[i * 4 + 1] = green * (1 - varnish * (1 - AMBER[1])) * dark;
      surface.colour[i * 4 + 2] = blue * (1 - varnish * (1 - AMBER[2])) * dark;
      surface.relief[i] = bristle * 0.35 * (0.4 + lightness) + lightness * 0.8 - thin * 1.2 + (grain[i] - 0.5) * 0.6 - clamp01(crack) * 0.6;
    }
  }
  return surface;
}

/** The size in pixels of a picture `shape` times as wide as it is tall, its longer side `long`. */
export const pixelsFor = (shape: number, long: number): [number, number] =>
  shape >= 1 ? [long, Math.max(8, Math.round(long / shape))] : [Math.max(8, Math.round(long * shape)), long];
