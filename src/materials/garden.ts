import { createRng } from '../rng';
import { metres } from '../scale';
import { deriveSeed, hash01, noiseField, smoothstep, wrap } from './noise';
import { createSurface, mix, pick, setPixel, type Colour, type Surface } from './surface';

const SIZE = 256;

const PEBBLES: readonly Colour[] = [[196, 186, 166], [178, 170, 154], [208, 200, 184], [164, 156, 144], [188, 172, 148]];
const BETWEEN: Colour = [132, 122, 104];

/** Pale rounded gravel, raked level. */
export function gravel(seed: number): Surface {
  const across = 22;
  const cell = SIZE / across;
  const surface = createSurface(SIZE, SIZE, metres(0.9), { roughness: 1 });
  const dust = noiseField(SIZE, SIZE, deriveSeed(seed, 'dust'), { cells: [4, 4], octaves: 4 });
  // Each pebble's place in its cell and its size, worked out once: every pixel looks at nine of them.
  const pebbles = Array.from({ length: across * across }, (_, id) => ({
    x: 0.15 + 0.7 * hash01(id, seed), y: 0.15 + 0.7 * hash01(id, seed + 1), size: 1.6 * hash01(id, seed + 2),
  }));
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const [column, row] = [Math.floor(x / cell), Math.floor(y / cell)];
      let [best, next, nearest] = [Infinity, Infinity, 0];
      for (let r = row - 1; r <= row + 1; r++) {
        for (let c = column - 1; c <= column + 1; c++) {
          const id = wrap(r, across) * across + wrap(c, across);
          const pebble = pebbles[id];
          const dx = (c + pebble.x) * cell - x;
          const dy = (r + pebble.y) * cell - y;
          const distance = Math.sqrt(dx * dx + dy * dy) - pebble.size;
          if (distance < best) {
            next = best;
            best = distance;
            nearest = id;
          } else if (distance < next) next = distance;
        }
      }
      const face = smoothstep(0, 2.4, next - best);
      surface.relief[i] = face * (2.6 - best * 0.22);
      setPixel(surface.colour, i, mix(BETWEEN, pick(PEBBLES, hash01(nearest, seed + 3)), face), (0.9 + 0.2 * hash01(nearest, seed + 4)) * (0.92 + 0.16 * dust[i]));
    }
  }
  return surface;
}

const SHADE: Colour = [34, 46, 26];
const LEAVES: readonly Colour[] = [[74, 98, 48], [88, 112, 54], [64, 88, 44], [102, 124, 62]];

/** The clipped face of a box hedge: small leaves, close together, over the dark inside. */
export function boxHedge(seed: number): Surface {
  const rng = createRng(seed);
  const surface = createSurface(SIZE, SIZE, metres(0.7), { roughness: 1 });
  const clumps = noiseField(SIZE, SIZE, deriveSeed(seed, 'clumps'), { cells: [5, 5], octaves: 3 });
  for (let i = 0; i < clumps.length; i++) setPixel(surface.colour, i, SHADE, 0.8 + 0.5 * clumps[i]);
  for (let k = 0; k < 1500; k++) {
    const [x, y, angle] = [rng() * SIZE, rng() * SIZE, rng() * Math.PI];
    const [long, wide] = [4.5 + rng() * 3, 2.4 + rng() * 1.4];
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const clump = clumps[wrap(Math.floor(y), SIZE) * SIZE + wrap(Math.floor(x), SIZE)];
    // Later leaves lie over earlier ones, and are lighter.
    const [colour, light, height] = [pick(LEAVES, rng()), (0.62 + 0.5 * (k / 1500)) * (0.75 + 0.5 * clump), 1 + (k / 1500) * 3];
    for (let dy = -8; dy <= 8; dy++) {
      for (let dx = -8; dx <= 8; dx++) {
        const [u, v] = [(dx * cos + dy * sin) / long, (dy * cos - dx * sin) / wide];
        if (Math.abs(u) >= 1 || Math.abs(v) > 1 - u * u) continue;
        const i = wrap(Math.floor(y) + dy, SIZE) * SIZE + wrap(Math.floor(x) + dx, SIZE);
        setPixel(surface.colour, i, colour, light * (0.94 + 0.14 * v));
        surface.relief[i] = height * (1 - 0.4 * (u * u + v * v));
      }
    }
  }
  return surface;
}
