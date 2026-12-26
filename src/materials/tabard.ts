// A guard's tabard in the castle's own arms: the field, its division and the figure in the house's metal, as on its
// banners (flags.ts). Front over back, each half of the picture, with brushwork like every other texture.
import { metres } from '../scale';
import { brushwork } from './brushwork';
import { housesOf } from './flags';
import { deriveSeed } from './noise';
import { createSurface, setPixel, type Colour, type Surface } from './surface';

const WIDTH = 64;
/** Front and back, one over the other. */
const HEIGHT = 192;

export function tabardPicture(seed: number): Surface {
  const [{ field, second, metal, figure, division }] = housesOf(seed);
  const surface = createSurface(WIDTH, HEIGHT, metres(0.4), { tiles: false, roughness: 1 });
  const regions = new Int32Array(WIDTH * HEIGHT);
  const half = HEIGHT / 2;
  const colours: Colour[] = [field, second, metal];
  for (let row = 0; row < HEIGHT; row++) {
    for (let column = 0; column < WIDTH; column++) {
      // -1 to 1 across each half, and up it.
      const x = ((column + 0.5) / WIDTH) * 2 - 1;
      const y = (((row % half) + 0.5) / half) * 2 - 1;
      const isEdge = Math.abs(x) > 0.86 || y < -0.9;
      const isDivided = division === 'halves' ? x > 0 : division === 'stripe' ? Math.abs(x) < 0.3 : false;
      // The figure on the chest, front and back.
      const onChest = figure(x / 0.62, (y - 0.25) / 0.45 * 0.8);
      const region = isEdge || onChest ? 2 : isDivided ? 1 : 0;
      const i = row * WIDTH + column;
      regions[i] = region;
      setPixel(surface.colour, i, colours[region], (column + row) % 2 ? 1.03 : 0.98);
    }
  }
  brushwork(surface, deriveSeed(seed, 'tabard brushwork'), { stroke: 4, strength: 0.4, broken: 0.7 }, regions);
  return surface;
}

/** Where the front and the back are in the picture, as the bottom and top of each in texture coordinates. */
export const TABARD_HALVES = { front: [0, 0.5], back: [0.5, 1] } as const;
