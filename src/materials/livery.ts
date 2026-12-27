// A house's livery on its castle's cloth (#213, piece 1; Ed, 2026-12-27: "We should stick to one livery (flags, banners,
// etc) for each castle (that of the animal)"). Carpets and tapestries are painted once in the library's own dyes, as
// they always were, and then dyed again for a house: each colour of the old set becomes the house's, its light and its
// shade kept, so no picture is painted twice and nothing more is drawn.
import type { HouseName } from '../houses';
import type { Dyes } from './carpets';
import { HOUSE_ARMS } from './houseArms';
import { mix, type Colour, type Surface } from './surface';

/** A colour as cloth is dyed it indoors: the same hue, older and deeper than on a flag in the sun. */
export const deeper = (colour: Colour, by = 0.66): Colour => mix([colour[0] * by, colour[1] * by, colour[2] * by], [96, 84, 70], 0.08);

/** Old gold, which a metal of the arms becomes in thread. */
const THREAD_GOLD: Colour = [214, 176, 104];

/** The dyes of a house's cloth: its field deeper for the ground, its second for the second, its metal for the figure. */
export function liveryDyes(house: HouseName): Dyes {
  const { field, second, metal } = HOUSE_ARMS[house];
  // The ground as deep as the banners' field and no browner, so that carpet and banner side by side are one blue.
  const shade = (colour: Colour, by: number): Colour => [colour[0] * by, colour[1] * by, colour[2] * by];
  return {
    ground: shade(field, 0.8),
    second: deeper(second, 0.72),
    figure: mix(metal, THREAD_GOLD, 0.25),
    accents: [mix(second, [214, 200, 168], 0.4), mix(field, [255, 255, 255], 0.3), mix(field, second, 0.5)],
    dark: deeper(field, 0.3),
  };
}

/**
 * Dyes a painted surface again: each pixel is taken as one of `from`'s colours at some light, and becomes `to`'s colour
 * at the same light, with whatever the brush and the wear added kept as it was.
 */
export function redye(surface: Surface, from: Dyes, to: Dyes): Surface {
  const sources = [from.ground, from.second, from.figure, ...from.accents, from.dark];
  const targets = [to.ground, to.second, to.figure, ...to.accents, to.dark];
  const norms = sources.map(([r, g, b]) => r * r + g * g + b * b || 1);
  // Which dye a pixel is, worked out once for each of 32 steps of red, green and blue: a sheet has a few thousand
  // colours that matter, not one for each of its pixels. Its light against that dye is worked out for each pixel.
  const dyeOf = new Int8Array(32 * 32 * 32).fill(-1);
  const nearest = (r: number, g: number, b: number) => {
    let [best, which] = [Infinity, 0];
    for (let k = 0; k < sources.length; k++) {
      const [sr, sg, sb] = sources[k];
      const s = Math.min(1.8, Math.max(0.2, (r * sr + g * sg + b * sb) / norms[k]));
      const d = (r - s * sr) ** 2 + (g - s * sg) ** 2 + (b - s * sb) ** 2;
      if (d < best) [best, which] = [d, k];
    }
    return which;
  };
  const [from3, to3] = [Float64Array.from(sources.flat()), Float64Array.from(targets.flat())];
  const { colour } = surface;
  for (let i = 0; i < colour.length; i += 4) {
    const r = colour[i], g = colour[i + 1], b = colour[i + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let k = dyeOf[key];
    if (k < 0) k = dyeOf[key] = nearest(((key >> 10) << 3) + 4, (((key >> 5) & 31) << 3) + 4, ((key & 31) << 3) + 4);
    const o = k * 3;
    const sr = from3[o], sg = from3[o + 1], sb = from3[o + 2];
    let scale = (r * sr + g * sg + b * sb) / norms[k];
    scale = scale < 0.2 ? 0.2 : scale > 1.8 ? 1.8 : scale;
    colour[i] = r + scale * (to3[o] - sr);
    colour[i + 1] = g + scale * (to3[o + 1] - sg);
    colour[i + 2] = b + scale * (to3[o + 2] - sb);
  }
  return surface;
}
