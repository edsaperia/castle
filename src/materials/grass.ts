import { createRng } from '../rng';
import { metres } from '../scale';
import { deriveSeed, lerp, noiseField, wrap } from './noise';
import { createSurface, mix, type Colour, type Surface } from './surface';

const SIZE = 512;
/** Tufts each way. They stand on a loose grid, so that no bare patch or thicket gives the repeat away. */
const TUFTS = 24;

const DEEP: Colour = [78, 98, 48];
const BLADES: readonly Colour[] = [[112, 138, 68], [124, 146, 76], [100, 128, 62], [138, 148, 82], [116, 142, 64]];

/**
 * Rough grass from above: tufts whose blades lean out all round, over a darker ground. It is painted in summer's green;
 * the land gives it the colour of its season.
 */
export function meadowGrass(seed: number): Surface {
  const rng = createRng(seed);
  const surface = createSurface(SIZE, SIZE, metres(3.2), { roughness: 1 });
  const field = (label: string, cells: number, octaves: number) =>
    noiseField(SIZE, SIZE, deriveSeed(seed, label), { cells: [cells, cells], octaves });
  const [ground, grain, lean] = [field('ground', 7, 4), field('grain', 90, 2), field('lean', 3, 2)];
  for (let i = 0; i < ground.length; i++) {
    const light = 0.86 + 0.24 * ground[i] + 0.16 * (grain[i] - 0.5);
    for (let c = 0; c < 3; c++) surface.colour[i * 4 + c] = lerp(DEEP[c], BLADES[0][c], 0.45) * light;
    surface.relief[i] = (grain[i] - 0.5) * 0.8;
  }

  /** One blade: a stroke that bends, thins to a point and grows lighter towards it. */
  const blade = (x: number, y: number, angle: number, length: number, colour: Colour, light: number) => {
    const bend = (rng() - 0.5) * 0.06;
    for (let k = 0; k < length; k++) {
      const share = k / length;
      const [half, height] = [1.5 * (1 - share * 0.8), 2.4 * Math.sin(Math.PI * Math.min(1, share * 0.8 + 0.2))];
      const paint = mix(DEEP, colour, 0.35 + 0.65 * share);
      for (let side = -2; side <= 2; side++) {
        const cover = Math.min(1, half + 0.5 - Math.abs(side));
        if (cover <= 0) continue;
        const [px, py] = [wrap(Math.round(x - Math.sin(angle) * side), SIZE), wrap(Math.round(y + Math.cos(angle) * side), SIZE)];
        const i = py * SIZE + px;
        for (let c = 0; c < 3; c++) surface.colour[i * 4 + c] = lerp(surface.colour[i * 4 + c], paint[c] * light, cover * 0.85);
        surface.relief[i] = lerp(surface.relief[i], height, cover);
      }
      x += Math.cos(angle);
      y += Math.sin(angle);
      angle += bend;
    }
  };

  const step = SIZE / TUFTS;
  for (let k = 0; k < TUFTS * TUFTS; k++) {
    const [x, y] = [((k % TUFTS) + rng() * 1.4) * step, (Math.floor(k / TUFTS) + rng() * 1.4) * step];
    // The wind has laid them over a little, one way here and another there.
    const laid = lean[wrap(Math.floor(y), SIZE) * SIZE + wrap(Math.floor(x), SIZE)] * 4 * Math.PI;
    const [colour, light] = [BLADES[Math.floor(rng() * BLADES.length)], 0.9 + rng() * 0.24];
    const blades = 7 + Math.floor(rng() * 5);
    for (let b = 0; b < blades; b++) {
      const angle = rng() < 0.55 ? laid + (rng() - 0.5) * 1.6 : rng() * 2 * Math.PI;
      blade(x + (rng() - 0.5) * 7, y + (rng() - 0.5) * 7, angle, 13 + rng() * 17, colour, light * (0.92 + rng() * 0.16));
    }
  }
  return surface;
}
