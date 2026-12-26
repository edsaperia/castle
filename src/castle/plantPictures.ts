// Paints the plants that grow on the castle's ledges, as one plain picture of eight: two tufts of grass, a shrub, stems in
// flower, two lengths of hanging ivy and two of ivy climbing from the ground. Row 0 is the bottom.
import { createRng, type Rng } from '../rng';
import type { Colour } from '../materials/surface';

export type Plant = 'grass' | 'shrub' | 'flowers' | 'hanging ivy' | 'climbing ivy';

const TILE = 192;
export const PLANT_SHEET = { width: TILE * 4, height: TILE * 2 };
/** The tiles of each plant, counted from the bottom left along each row. */
export const PLANT_TILES: Record<Plant, readonly number[]> = { grass: [0, 1], shrub: [2], flowers: [3], 'hanging ivy': [4, 5], 'climbing ivy': [6, 7] };

/** A tile's left, bottom, width and height as texture coordinates, a little inside its edges. */
export function plantBox(tile: number): readonly [number, number, number, number] {
  const spare = 1 / TILE;
  return [((tile % 4) + spare) / 4, (Math.floor(tile / 4) + spare) / 2, (1 - 2 * spare) / 4, (1 - 2 * spare) / 2];
}

const LEAVES: readonly Colour[] = [[112, 134, 72], [132, 150, 82], [94, 118, 68], [150, 156, 94]];
const BLADES: readonly Colour[] = [[170, 172, 102], [138, 154, 84], [196, 186, 126], [120, 140, 76]];
const PETALS: readonly Colour[] = [[196, 142, 160], [212, 190, 110], [205, 200, 190]];
const BARK: Colour = [118, 100, 80];

/** Draws dabs of colour in one tile, with 0 to 1 across and up it. */
class Tile {
  constructor(private readonly pixels: Uint8Array, private readonly tile: number) {}

  /** A leaf-shaped dab, turned by `angle`, lighter towards its upper side. */
  dab(x: number, y: number, long: number, wide: number, angle: number, [r, g, b]: Colour, light: number) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const [left, bottom] = [(this.tile % 4) * TILE, Math.floor(this.tile / 4) * TILE];
    const reach = Math.max(long, wide) * TILE;
    const [cx, cy] = [x * TILE, y * TILE];
    for (let py = Math.max(0, Math.floor(cy - reach)); py < Math.min(TILE, cy + reach); py++) {
      for (let px = Math.max(0, Math.floor(cx - reach)); px < Math.min(TILE, cx + reach); px++) {
        const [dx, dy] = [(px + 0.5 - cx) / TILE, (py + 0.5 - cy) / TILE];
        const [u, v] = [(dx * cos + dy * sin) / long, (dy * cos - dx * sin) / wide];
        // Pointed at both ends.
        if (Math.abs(u) >= 1 || Math.abs(v) > 1 - u * u) continue;
        const shade = light * (0.88 + 0.16 * v);
        const i = ((bottom + py) * PLANT_SHEET.width + left + px) * 4;
        this.pixels.set([Math.min(255, r * shade), Math.min(255, g * shade), Math.min(255, b * shade), 255], i);
      }
    }
  }

  /** A stroke that starts at a place and bends as it goes, thinning to a point. Returns where it ends. */
  stroke(x: number, y: number, angle: number, length: number, bend: number, wide: number, colour: Colour, light: number, at?: (x: number, y: number, angle: number, share: number) => void) {
    const steps = Math.ceil(length * 28);
    for (let k = 0; k < steps; k++) {
      const share = k / steps;
      this.dab(x, y, (length / steps) * 1.3, Math.max(0.004, wide * (1 - share * 0.85)), angle, colour, light * (0.75 + 0.35 * share));
      at?.(x, y, angle, share);
      x += (Math.cos(angle) * length) / steps;
      y += (Math.sin(angle) * length) / steps;
      angle += bend / steps;
    }
  }
}

const some = <T>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)];

function grass(tile: Tile, rng: Rng, high: number) {
  for (let k = 0; k < 95; k++) {
    const x = 0.5 + (rng() - 0.5) * 0.44;
    const lean = (x - 0.5) * 1.5 + (rng() - 0.5) * 0.55;
    const length = high * (0.4 + 0.6 * rng()) * (1 - Math.abs(x - 0.5) * 0.9);
    tile.stroke(x, 0, Math.PI / 2 - lean, length, -lean * 0.9, 0.011, some(rng, BLADES), 0.6 + 0.5 * (k / 95));
  }
}

function ivyLeaf(tile: Tile, rng: Rng, x: number, y: number, light: number) {
  const [size, angle, colour] = [0.026 + rng() * 0.02, -Math.PI / 2 + (rng() - 0.5) * 1.6, some(rng, LEAVES)];
  // Three points, the middle one the longest.
  for (const turn of [-0.9, 0.9, 0]) tile.dab(x + Math.cos(angle + turn) * size * 0.5, y + Math.sin(angle + turn) * size * 0.5, size * (turn ? 0.8 : 1.05), size * 0.5, angle + turn, colour, light);
}

function hangingIvy(tile: Tile, rng: Rng) {
  for (let k = 0; k < 13; k++) {
    const x = 0.12 + (0.76 * (k + rng() * 0.6)) / 13;
    const length = (0.35 + 0.6 * rng()) * (1 - Math.abs(x - 0.5) * 0.7);
    tile.stroke(x, 0.985, -Math.PI / 2 + (rng() - 0.5) * 0.3, length, (rng() - 0.5) * 0.6, 0.007, BARK, 0.8, (px, py, _, share) => {
      for (let n = 0; n < (share < 0.3 ? 3 : 2); n++) if (rng() < 0.8) ivyLeaf(tile, rng, px + (rng() - 0.5) * 0.07, Math.min(0.96, py + (rng() - 0.5) * 0.03), 0.65 + rng() * 0.5);
    });
  }
}

function climbingIvy(tile: Tile, rng: Rng) {
  // From one old stem at the foot, out like a fan and up, each branch as far as it has got.
  for (let k = 0; k < 19; k++) {
    const side = (k / 18 - 0.5) * 2;
    const lean = side * 0.95 + (rng() - 0.5) * 0.3;
    const length = (0.4 + 0.58 * rng()) * (1 - Math.abs(side) * 0.25);
    tile.stroke(0.5 + side * 0.07, 0, Math.PI / 2 - lean, length, lean * 1.1, 0.014, BARK, 0.75, (px, py, _, share) => {
      const spread = 0.05 + 0.1 * Math.sin(share * Math.PI);
      for (let n = 0; n < 3; n++) if (rng() < 0.85) ivyLeaf(tile, rng, px + (rng() - 0.5) * spread, Math.max(0.03, py + (rng() - 0.5) * 0.07), 0.62 + rng() * 0.5);
    });
  }
}

function shrub(tile: Tile, rng: Rng) {
  for (let k = 0; k < 11; k++) {
    const lean = (k / 10 - 0.5) * 2 + (rng() - 0.5) * 0.3;
    tile.stroke(0.5 + lean * 0.05, 0, Math.PI / 2 - lean, 0.45 + rng() * 0.38, lean * 0.7, 0.014, BARK, 0.8, (px, py, _, share) => {
      if (share < 0.2) return;
      for (let n = 0; n < 5; n++) tile.dab(px + (rng() - 0.5) * 0.17, py + (rng() - 0.5) * 0.15, 0.024 + rng() * 0.016, 0.012, rng() * Math.PI, some(rng, LEAVES), 0.6 + 0.5 * rng() + 0.2 * py);
    });
  }
}

function flowers(tile: Tile, rng: Rng) {
  grass(tile, rng, 0.42);
  for (let k = 0; k < 16; k++) {
    const lean = (rng() - 0.5) * 1.1;
    const petal = some(rng, PETALS);
    tile.stroke(0.5 + lean * 0.25, 0, Math.PI / 2 - lean, 0.45 + rng() * 0.4, -lean * 0.4, 0.008, BLADES[1], 0.9, (px, py, _, share) => {
      if (share > 0.25 && share < 0.7) tile.dab(px + (rng() - 0.5) * 0.04, py, 0.03, 0.007, rng() * Math.PI, LEAVES[1], 0.9);
      if (share > 0.72) for (let n = 0; n < 2; n++) tile.dab(px + (rng() - 0.5) * 0.05, py + (rng() - 0.5) * 0.03, 0.013, 0.011, rng() * 3, petal, 0.85 + rng() * 0.3);
    });
  }
}

export function paintPlants(seed: number): Uint8Array<ArrayBuffer> {
  const pixels = new Uint8Array(PLANT_SHEET.width * PLANT_SHEET.height * 4);
  // Clear pixels are green too, or a pale rim would show round every leaf from afar.
  for (let i = 0; i < pixels.length; i += 4) pixels.set([112, 128, 74, 0], i);
  const painters = [(t: Tile, r: Rng) => grass(t, r, 0.95), (t: Tile, r: Rng) => grass(t, r, 0.7), shrub, flowers, hangingIvy, hangingIvy, climbingIvy, climbingIvy];
  painters.forEach((paint, tile) => paint(new Tile(pixels, tile), createRng(seed * 31 + tile)));
  return pixels;
}
