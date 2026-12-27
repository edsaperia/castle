import { metres } from '../scale';
import { brushwork } from './brushwork';
import { HOUSES, housesOf, type Arms, type PictureBox } from './flags';
import { deriveSeed, noiseField } from './noise';
import { createSurface, mix, setPixel, type Colour, type Surface } from './surface';

/** What the plain parts of shields, weapons and armour are made of. */
export const ARMS_STUFFS = ['steel', 'iron', 'timber', 'leather', 'gilding'] as const;
export type ArmsStuff = (typeof ARMS_STUFFS)[number];
/** A house's arms painted for a tall shield, whose top part is a shorter one's too; or for a round one, set about its boss. */
export type ShieldPicture = 'tall' | 'round';

/** The pixels of one of the library's materials, for a patch of it to be used here. */
export interface Swatch { width: number; height: number; pixels: ArrayLike<number> }

/** Half as many pixels as a shield is wide, twice over: a tall picture is two of these high, and a round one is one. */
const UNIT = 160;
const WIDTH = UNIT * HOUSES;
const PATCH = { width: WIDTH / ARMS_STUFFS.length, height: 64 };
const HEIGHT = UNIT * 3 + PATCH.height;
/** A picture is used up to this many pixels from its edge, so that nothing beside it on the sheet shows. */
const MARGIN = 3;
const WORN: Colour = [150, 130, 104];

const boxOf = (left: number, bottom: number, width: number, height: number): PictureBox =>
  [(left + MARGIN) / WIDTH, (bottom + MARGIN) / HEIGHT, (width - 2 * MARGIN) / WIDTH, (height - 2 * MARGIN) / HEIGHT];

export const shieldBox = (picture: ShieldPicture, house: number): PictureBox =>
  (picture === 'tall' ? boxOf(house * UNIT, PATCH.height, UNIT, UNIT * 2) : boxOf(house * UNIT, PATCH.height + UNIT * 2, UNIT, UNIT));
export const stuffBox = (stuff: ArmsStuff): PictureBox => boxOf(ARMS_STUFFS.indexOf(stuff) * PATCH.width, 0, PATCH.width, PATCH.height);

/** The colour of a shield: `x` goes from -1 to 1 across it, and `down` from 0 at its top, in the same measure. */
function shieldColour(picture: ShieldPicture, { field, second, metal, figure, division }: Arms, x: number, down: number): Colour {
  const isOn = picture === 'tall'
    // A large figure on the broad part, and a small one towards the point of a kite.
    ? figure(x / 0.62, (1.02 - down) / 0.62) || figure(x / 0.25, (2.72 - down) / 0.25)
    // One in each quarter, round the boss.
    : figure((Math.abs(x) - 0.42) / 0.3, (Math.abs(1 - down) - 0.42) / 0.3);
  if (isOn) return metal;
  return (division === 'sides' && Math.abs(x) > 0.66) || (division === 'halves' && x > 0) || (division === 'stripe' && Math.abs(x) < 0.34) ? second : field;
}

/**
 * All that a castle's shields, weapons and armour show, on one sheet, so that each kind can be drawn at once: the arms of
 * its three houses for a tall and a round shield, and patches of steel, iron, timber, leather and gilding.
 */
export function armsSheet(seed: number, from: Record<'iron' | 'timber' | 'gilding', Swatch>, houses: readonly Arms[] = housesOf(seed)): Surface {
  const surface = createSurface(WIDTH, HEIGHT, metres(1), { tiles: false, roughness: 0.55 });
  const wear = noiseField(WIDTH, HEIGHT, deriveSeed(seed, 'arms wear'), { cells: [12, 14], octaves: 3 });
  // Which colour each pixel is in, so that no stroke carries one over the edge of another.
  const regions = new Int32Array(WIDTH * HEIGHT).fill(-1);
  const colours: Colour[] = [];
  houses.forEach((arms, house) => {
    for (const [picture, bottom, high] of [['tall', PATCH.height, UNIT * 2], ['round', PATCH.height + UNIT * 2, UNIT]] as const) {
      for (let row = 0; row < high; row++) {
        for (let column = 0; column < UNIT; column++) {
          const i = (bottom + row) * WIDTH + house * UNIT + column;
          const colour = shieldColour(picture, arms, ((column + 0.5) / UNIT) * 2 - 1, ((high - row - 0.5) / UNIT) * 2);
          let region = colours.indexOf(colour);
          if (region < 0) region = colours.push(colour) - 1;
          regions[i] = region;
          setPixel(surface.colour, i, mix(colour, WORN, wear[i] ** 2 * 0.3), 0.92 + 0.2 * wear[i]);
        }
      }
    }
  });
  brushwork(surface, deriveSeed(seed, 'arms brushwork'), { stroke: 7, strength: 0.5, broken: 0.7 }, regions);
  ARMS_STUFFS.forEach((stuff, k) => {
    for (let row = 0; row < PATCH.height; row++) {
      for (let column = 0; column < PATCH.width; column++) {
        const i = row * WIDTH + k * PATCH.width + column;
        const across = (column + 0.5) / PATCH.width;
        if (stuff === 'leather') {
          setPixel(surface.colour, i, [92, 60, 40], 0.7 + 0.6 * wear[i]);
          continue;
        }
        const { width, pixels } = from[stuff === 'steel' ? 'iron' : stuff];
        const p = (row * width + column) * 4;
        const colour: Colour = [pixels[p], pixels[p + 1], pixels[p + 2]];
        if (stuff !== 'steel') {
          setPixel(surface.colour, i, colour);
          continue;
        }
        // Steel is the same metal polished: bright towards the light on the left, and darker beyond.
        const tone = (colour[0] + colour[1] + colour[2]) / 3;
        const light = 0.72 + 0.42 * Math.exp(-(((across - 0.3) / 0.16) ** 2)) - 0.16 * across;
        setPixel(surface.colour, i, [186, 192, 200], light * (0.8 + Math.min(0.4, tone / 260)));
      }
    }
  });
  return surface;
}
