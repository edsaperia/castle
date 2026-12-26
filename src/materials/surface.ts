import { wrap } from './noise';
import type { Tones } from './tones';

/** A colour as red, green and blue, 0 to 255, in sRGB. */
export type Colour = readonly [number, number, number];

/** The separate stones, tiles or boards of a surface. */
export interface Pieces {
  /** Which piece each pixel belongs to. */
  of: Int32Array;
  /** The kind of each piece, where two kinds are meant to look different, such as dark and light tiles. */
  kinds?: Uint8Array;
}

/** A picture of a material as plain data. Row 0 is the bottom row and x runs to the right. */
export interface Surface {
  width: number;
  height: number;
  /** Whether opposite edges continue into each other, so the surface can repeat. */
  tiles: boolean;
  /** The length its width covers, in grid units. */
  span: number;
  /** Red, green, blue and alpha for each pixel. */
  colour: Uint8ClampedArray;
  /** How far each pixel stands out, measured in pixels. */
  relief: Float32Array;
  /** The light each pixel gives off, as red, green, blue and alpha, for glass lit from behind. */
  glow?: Uint8ClampedArray;
  /** The stones, tiles or boards it is made of, if it has any. */
  pieces?: Pieces;
  /** What lets its tones change from one repeat to the next (`tones.ts`). */
  tones?: Tones;
  /** Whether it has no joints, so that it can be laid on in patches from here and there in its picture. */
  isInPatches?: boolean;
  /** 0 is a mirror, 1 is chalk. */
  roughness: number;
  /** 0 for everything but metal. */
  metalness: number;
}

export type SurfaceOptions = Partial<Pick<Surface, 'tiles' | 'roughness' | 'metalness'>>;

export function createSurface(width: number, height: number, span: number, options: SurfaceOptions = {}): Surface {
  return {
    width, height, span,
    tiles: true, roughness: 0.9, metalness: 0,
    ...options,
    colour: new Uint8ClampedArray(width * height * 4).fill(255),
    relief: new Float32Array(width * height),
  };
}

/** Sets a pixel's colour, each channel multiplied by `light`. */
export function setPixel(pixels: Uint8ClampedArray, index: number, [r, g, b]: Colour, light = 1): void {
  pixels[index * 4] = r * light;
  pixels[index * 4 + 1] = g * light;
  pixels[index * 4 + 2] = b * light;
}

export function mix(a: Colour, b: Colour, t: number): Colour {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export const pick = <T>(items: readonly T[], random: number): T => items[Math.floor(random * items.length)];

/** The surface's normal map: which way each pixel faces, worked out from its relief, for light to catch. */
export function normalMap({ width, height, relief, tiles }: Surface): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4);
  const beside = (i: number, size: number) => (tiles ? wrap(i, size) : Math.min(Math.max(i, 0), size - 1));
  const [lefts, rights] = [-1, 1].map((step) => Int32Array.from({ length: width }, (_, x) => beside(x + step, width)));
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const below = beside(y - 1, height) * width;
    const above = beside(y + 1, height) * width;
    for (let x = 0; x < width; x++) {
      const dx = (relief[row + rights[x]] - relief[row + lefts[x]]) / 2;
      const dy = (relief[above + x] - relief[below + x]) / 2;
      const scale = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (row + x) * 4;
      pixels[i] = 127.5 - dx * scale;
      pixels[i + 1] = 127.5 - dy * scale;
      pixels[i + 2] = 127.5 + scale;
      pixels[i + 3] = 255;
    }
  }
  return pixels;
}
