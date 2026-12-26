// A painting's picture from its choice: the subject's scene, painted in oils at a size that suits it (docs/PAINTINGS.md).
import type { PaintingChoice, PaintingSubject } from '../../paintingFitting';
import { housesOf, type Arms } from '../flags';
import type { Surface } from '../surface';
import { castleViewScene, landscapeScene, seascapeScene } from './landscapes';
import { paintInOils, pixelsFor, type OilLook, type Scene } from './oils';
import { portraitScene } from './portraits';
import { stillLifeScene } from './stillLife';
import { battleScene, devotionalScene, huntScene } from './stories';

const SCENES: Record<PaintingSubject, (seed: number, shape: number, houses: readonly Arms[]) => Scene> = {
  Portrait: (seed, shape, [house]) => portraitScene(seed, shape, house),
  Landscape: (seed, shape) => landscapeScene(seed, shape),
  Seascape: (seed, shape, [house]) => seascapeScene(seed, shape, house),
  'Still life': (seed, shape) => stillLifeScene(seed, shape),
  Hunt: (seed, shape) => huntScene(seed, shape),
  Battle: (seed, shape, houses) => battleScene(seed, shape, houses),
  Devotional: (seed, shape) => devotionalScene(seed, shape),
  'Castle view': (seed, shape, [house]) => castleViewScene(seed, shape, house),
};

/** Older pictures are darker under their varnish: a devotional panel most of all, a seascape least. */
const LOOKS: Record<PaintingSubject, OilLook> = {
  Portrait: { age: 0.6 }, Landscape: { age: 0.45 }, Seascape: { age: 0.35 }, 'Still life': { age: 0.6, ground: [90, 60, 40] },
  Hunt: { age: 0.5 }, Battle: { age: 0.55 }, Devotional: { age: 0.75, ground: [170, 120, 60] }, 'Castle view': { age: 0.35 },
};

/**
 * The picture inside a painting's frame: `shape` is its width over its height, and `long` the pixels of its longer side
 * (`paintingPixels` says how many suit its size). The house's colours come from the castle's seed, as its flags' do.
 */
export function paintingPicture({ subject, seed, house }: PaintingChoice, shape: number, long: number): Surface {
  const houses = house ? [...housesOf(house.seed).slice(house.house), ...housesOf(house.seed).slice(0, house.house)] : [];
  const [width, height] = pixelsFor(shape, long);
  return paintInOils(seed, width, height, SCENES[subject](seed, shape, houses), LOOKS[subject]);
}
