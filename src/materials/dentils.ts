// The picture of a course of dentils, for those too far off to be worth making as blocks: pale fronts, and the dark
// between them, deepest under the ledge.
import { DENTIL } from '../dentilFitting';
import { brushwork } from './brushwork';
import { clamp01, deriveSeed, hash01, noiseField, smoothstep } from './noise';
import { createSurface, mix, setPixel, type Colour, type Surface } from './surface';

/** How many blocks there are in the picture before it repeats. */
export const DENTILS_IN_PICTURE = 8;
const [ACROSS, UP] = [64, 64];
/** As the carved stone has them. */
const [LIGHT, GREY, WARM]: Colour[] = [[240, 237, 230], [212, 212, 212], [226, 213, 194]];

/** How much lighter or darker one block is than the next. The blocks that are made have it too. */
export const dentilTone = (block: number): number => 0.93 + 0.12 * hash01(block % DENTILS_IN_PICTURE, 11);

/** It runs on from side to side: a block's middle is at every whole share of the width and a half. Its top is under the ledge. */
export function dentilRelief(seed: number): Surface {
  const [width, height] = [ACROSS * DENTILS_IN_PICTURE, UP];
  const surface = createSurface(width, height, DENTILS_IN_PICTURE * DENTIL.pitch);
  const lumps = noiseField(width, height, deriveSeed(seed, 'dentil lumps'), { cells: [32, 4], octaves: 4 });
  const clouds = noiseField(width, height, deriveSeed(seed, 'dentil clouds'), { cells: [8, 1], octaves: 3 });
  const regions = new Int32Array(width * height);
  const half = (DENTIL.share / 2) * ACROSS;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const block = Math.floor(x / ACROSS);
      const aside = Math.abs((x % ACROSS) + 0.5 - ACROSS / 2);
      const isBlock = aside < half;
      const up = (y + 0.5) / UP;
      regions[i] = isBlock ? block * 2 : block * 2 + 1;
      const stone = mix(mix(LIGHT, GREY, lumps[i]), WARM, smoothstep(0.4, 0.75, clouds[i]) * 0.7);
      // A block is worn pale along its edges, and shaded where it meets the ledge. A gap is dark up there and lighter low down.
      const edge = clamp01(1 - (half - aside) / 5) * 0.05;
      const light = isBlock ? dentilTone(block) + edge - 0.16 * smoothstep(0.72, 1, up) : 0.62 - 0.26 * smoothstep(0, 0.9, up);
      setPixel(surface.colour, i, stone, light);
    }
  }
  return brushwork(surface, deriveSeed(seed, 'dentil strokes'), { stroke: 9, strength: 0.4, broken: 0.35 }, regions);
}
