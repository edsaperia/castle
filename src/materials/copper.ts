// Copper as an old house has it: warm, bright where it is polished and catches the light, brown in its hollows, and green
// with verdigris where water has been. Up the picture it goes from the one to the other and back again, so that whoever
// shapes a thing of it says by the height in the picture how each part of it has worn (`worn`).
import { metres } from '../scale';
import { clamp01, deriveSeed, noiseField, smoothstep } from './noise';
import { createSurface, mix, setPixel, type Colour, type Surface } from './surface';

const SIZE = 256;
const [GLINT, WARM, BROWN]: Colour[] = [[255, 186, 118], [208, 116, 68], [122, 64, 44]];
const [GREEN, PALE]: Colour[] = [[72, 146, 124], [142, 200, 176]];

/**
 * How high in the picture a place is that has worn so: 0 is polished and in the light, about 0.25 is plain copper, 0.5 is
 * brown, and over 0.6 it goes green, to 1.
 */
export const worn = (wear: number): number => 0.01 + clamp01(wear) * 0.48;

export function copper(seed: number): Surface {
  const surface = createSurface(SIZE, SIZE, metres(0.8), { roughness: 0.45, metalness: 0.2 });
  surface.glow = new Uint8ClampedArray(SIZE * SIZE * 4).fill(255);
  const beaten = noiseField(SIZE, SIZE, deriveSeed(seed, 'beaten'), { cells: [14, 14], octaves: 2 });
  const stain = noiseField(SIZE, SIZE, deriveSeed(seed, 'stain'), { cells: [6, 6], octaves: 4 });
  const crust = noiseField(SIZE, SIZE, deriveSeed(seed, 'crust'), { cells: [22, 22], octaves: 3 });
  for (let i = 0; i < SIZE * SIZE; i++) {
    const up = Math.floor(i / SIZE) / SIZE;
    const wear = clamp01(1 - Math.abs(up * 2 - 1) + (stain[i] - 0.5) * 0.24);
    const metal = wear < 0.16 ? mix(GLINT, WARM, smoothstep(0.03, 0.16, wear)) : mix(WARM, BROWN, smoothstep(0.18, 0.52, wear));
    const green = smoothstep(0.56, 0.74, wear + (crust[i] - 0.5) * 0.3);
    setPixel(surface.colour, i, mix(metal, mix(GREEN, PALE, clamp01(crust[i] * 1.6 - 0.4)), green * 0.92), 0.88 + 0.24 * beaten[i]);
    surface.relief[i] = beaten[i] * 3 * (1 - green) + green * crust[i] * 5;
    // The light along its polished edge is what one follows across a dark room.
    setPixel(surface.glow, i, [70, 40, 20], 1 - smoothstep(0.02, 0.14, wear));
  }
  return surface;
}
