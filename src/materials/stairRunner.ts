// The runner up a spiral stair (#213): a plain field of the house's own colour with a gold border along both edges, and
// for a tread now and then the house's beast small in the middle, upright to whoever comes up. Plain pixels.
import type { HouseName } from '../houses';
import { brushwork } from './brushwork';
import { beastFigureOf } from './flags';
import { createSurface, mix, setPixel, type Surface } from './surface';
import type { Yarn } from '../castle/means';
import { clothDyesOf, isLoose, looseStair } from './yarn';

/** Pixels across the runner, and the share of it that each border takes, with the dark line inside it. */
const ACROSS = 128;
export const STAIR_BORDER = { gold: 0.1, line: 0.025 } as const;
/** How much of the runner's width the beast takes: as much as a tread is long at its middle. */
const BEAST = { size: 0.26 } as const;

/**
 * A square of the runner, as wide as it is and as long: it repeats along it. With `beast`, one with the beast in its
 * middle, its head towards the top of the picture, which lies up the stair.
 */
export function stairRunnerSurface(seed: number, house: HouseName | undefined, beast: boolean, yarn?: Yarn): Surface {
  const dyes = clothDyesOf(seed, house, yarn);
  const surface = createSurface(ACROSS, ACROSS, 1, { tiles: !beast, roughness: 1 });
  const figure = house && beast ? beastFigureOf(house) : undefined;
  for (let y = 0; y < ACROSS; y++) {
    for (let x = 0; x < ACROSS; x++) {
      const across = (x + 0.5) / ACROSS;
      const edge = Math.min(across, 1 - across);
      let colour = dyes.ground;
      if (edge < STAIR_BORDER.gold) colour = dyes.figure;
      else if (edge < STAIR_BORDER.gold + STAIR_BORDER.line) colour = dyes.dark;
      else if (figure) {
        // The picture's y runs down; the beast's runs up.
        const [fx, fy] = [((across - 0.5) * 2) / BEAST.size, ((0.5 - (y + 0.5) / ACROSS) * 2) / BEAST.size];
        if (Math.abs(fx) <= 1 && Math.abs(fy) <= 1 && figure(fx, fy)) colour = mix(dyes.figure, dyes.ground, 0.1);
      }
      if (isLoose(yarn)) colour = looseStair(across, (y + 0.5) / ACROSS);
      setPixel(surface.colour, y * ACROSS + x, colour);
      // The pile stands a little higher than the line between field and border.
      surface.relief[y * ACROSS + x] = edge < STAIR_BORDER.gold + STAIR_BORDER.line && edge >= STAIR_BORDER.gold ? -0.6 : 0;
    }
  }
  return brushwork(surface, seed, { stroke: 9, strength: 0.4, broken: 0.5 });
}
