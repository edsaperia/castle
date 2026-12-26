import { createRng, type Rng } from '../rng';
import { metres } from '../scale';
import { clamp01, deriveSeed, hash01, lerp, noiseField, smoothstep, wrap } from './noise';
import { createSurface, mix, pick, setPixel, type Colour, type Surface } from './surface';

/** Which stone each pixel belongs to, and how many pixels inside that stone's edge it lies (negative in a joint). */
interface StoneMap {
  stone: Int32Array;
  inside: Float32Array;
}

/** An oblong stone, in pixels, from its bottom left corner. */
interface Slab { x: number; y: number; width: number; height: number }

const SIZE = 512;

/** How far each pixel is pushed sideways and up, so that straight edges come out hand-cut. */
function wobble(seed: number, cells: number, pixels: number): [Float32Array, Float32Array] {
  const field = (label: string) =>
    noiseField(SIZE, SIZE, deriveSeed(seed, label), { cells: [cells, cells], octaves: 3 }).map((n) => (n - 0.5) * 2 * pixels);
  return [field('wobble x'), field('wobble y')];
}

function mapSlabs(slabs: readonly Slab[], cornerRadius: number, [pushX, pushY]: [Float32Array, Float32Array]): StoneMap {
  const stone = new Int32Array(SIZE * SIZE);
  const inside = new Float32Array(SIZE * SIZE).fill(-SIZE);
  const margin = 8;
  slabs.forEach((slab, id) => {
    const [halfX, halfY] = [slab.width / 2, slab.height / 2];
    const [centreX, centreY] = [slab.x + halfX, slab.y + halfY];
    for (let y = Math.floor(slab.y) - margin; y < slab.y + slab.height + margin; y++) {
      const row = wrap(y, SIZE) * SIZE;
      for (let x = Math.floor(slab.x) - margin; x < slab.x + slab.width + margin; x++) {
        const i = row + wrap(x, SIZE);
        const qx = Math.abs(x + pushX[i] - centreX) - halfX + cornerRadius;
        const qy = Math.abs(y + pushY[i] - centreY) - halfY + cornerRadius;
        const corner = Math.sqrt(Math.max(qx, 0) ** 2 + Math.max(qy, 0) ** 2);
        const depth = cornerRadius - corner - Math.min(Math.max(qx, qy), 0);
        if (depth > inside[i]) {
          inside[i] = depth;
          stone[i] = id;
        }
      }
    }
  });
  return { stone, inside };
}

interface StoneLook {
  stones: readonly Colour[];
  mortar: Colour;
  /** Half the width of a joint, in pixels. */
  joint: number;
  /** How many pixels a stone takes to rise from the joint to its face. */
  bevel: number;
  /** How far a face stands out from the joint, in pixels. */
  rise: number;
  /** How rough a face is, in pixels: its lumps. */
  roughness: number;
  /** How deep its fine grain is, in pixels. */
  grain: number;
  /** How ragged the stones' edges are, in pixels. */
  chips: number;
  /** How much stones differ in brightness, from 0 to 1. */
  variety: number;
  /** How uneven the colour of each face is, from 0 to 1. */
  mottle: number;
  /** How dark the joints are, from 0 to 1. */
  shadow: number;
  /** How much moss grows in the joints and hollows, from 0 to 1. */
  moss: number;
}

const MOSS: Colour = [92, 98, 58];

function paintStones(seed: number, span: number, { stone, inside }: StoneMap, look: StoneLook): Surface {
  const surface = createSurface(SIZE, SIZE, span);
  surface.pieces = { of: stone };
  const field = (label: string, cells: number, octaves: number) =>
    noiseField(SIZE, SIZE, deriveSeed(seed, label), { cells: [cells, cells], octaves });
  const lumps = field('lumps', 12, 4);
  const grain = field('grain', 96, 2);
  const stains = field('stains', 3, 4);
  const chips = field('chips', 40, 2);
  for (let i = 0; i < stone.length; i++) {
    const id = stone[i];
    const depth = inside[i] - look.joint - (chips[i] - 0.5) * 2 * look.chips;
    const face = smoothstep(0, look.bevel, depth);
    const rough = (lumps[i] - 0.5) * 2 * look.roughness + (grain[i] - 0.5) * 2 * look.grain;
    surface.relief[i] = face * (look.rise * (0.8 + 0.4 * hash01(id, seed)) + rough) + (1 - face) * (grain[i] - 0.5) * 2 * look.grain;

    const base = pick(look.stones, hash01(id, seed + 1));
    const bright = 1 + (hash01(id, seed + 2) - 0.5) * 2 * look.variety;
    const weather = 1 + look.mottle * (0.28 * (lumps[i] - 1) + 0.3 * (grain[i] - 0.5) + 0.3 * (stains[i] - 0.5));
    // Joints and the feet of the stones lie in shadow, even where no light is drawn.
    const shade = lerp(1 - look.shadow, 1, smoothstep(-2, look.bevel + 5, depth));
    const colour = mix(look.mortar, [base[0] * bright, base[1] * bright, base[2] * bright], face);
    const damp = look.moss * smoothstep(0.52, 0.72, stains[i]) * (1 - 0.65 * face);
    setPixel(surface.colour, i, mix(colour, MOSS, clamp01(damp)), weather * shade);
  }
  return surface;
}

/** Splits `total` into `count` lengths that differ by up to `variation` of the average. */
function unevenLengths(rng: Rng, total: number, count: number, variation: number): number[] {
  const parts = Array.from({ length: count }, () => 1 + (rng() - 0.5) * 2 * variation);
  const sum = parts.reduce((a, b) => a + b, 0);
  return parts.map((part) => (part / sum) * total);
}

const startsOf = (lengths: readonly number[]): number[] => {
  let at = 0;
  return lengths.map((length) => (at += length) - length);
};

/** Oblong slabs of many sizes, fitted together like a puzzle. */
export function flagstoneFloor(seed: number): Surface {
  const rng = createRng(seed);
  const cells = 8;
  const widths = unevenLengths(rng, SIZE, cells, 0.3);
  const heights = unevenLengths(rng, SIZE, cells, 0.3);
  const [xs, ys] = [startsOf(widths), startsOf(heights)];
  // The lines start off the edge, so that the edge of the picture crosses slabs like any other place.
  const [shiftX, shiftY] = [rng() * SIZE, rng() * SIZE];
  const taken = new Array<boolean>(cells * cells).fill(false);
  const at = (c: number, r: number) => (r % cells) * cells + (c % cells);
  const sum = (lengths: number[], from: number, count: number) =>
    Array.from({ length: count }, (_, k) => lengths[(from + k) % cells]).reduce((a, b) => a + b, 0);
  const slabs: Slab[] = [];
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      if (taken[at(c, r)]) continue;
      const [wantAcross, wantUp] = pick([[1, 1], [2, 1], [1, 2], [2, 2], [2, 2], [3, 2], [2, 3]], rng());
      let across = 1;
      while (across < wantAcross && !taken[at(c + across, r)]) across++;
      let up = 1;
      const rowFree = (row: number) => Array.from({ length: across }, (_, k) => !taken[at(c + k, row)]).every(Boolean);
      while (up < wantUp && rowFree(r + up)) up++;
      for (let j = 0; j < up; j++) for (let k = 0; k < across; k++) taken[at(c + k, r + j)] = true;
      slabs.push({ x: xs[c] + shiftX, y: ys[r] + shiftY, width: sum(widths, c, across), height: sum(heights, r, up) });
    }
  }
  return paintStones(seed, metres(4), mapSlabs(slabs, 7, wobble(seed, 10, 3)), {
    stones: [[204, 199, 188], [184, 182, 176], [212, 203, 184], [170, 170, 170], [194, 184, 170], [180, 186, 188]],
    mortar: [160, 154, 143], joint: 0.4, bevel: 4, mottle: 0.7, shadow: 0.08, rise: 1, roughness: 1.2, grain: 0.3, chips: 1.4, variety: 0.06, moss: 0.15,
  });
}

/**
 * The castle's main stone (Ed, 2026-12-26: "mostly made of a smooth, white stone"): squared white blocks,
 * finely jointed in level courses, the upright joints broken from one course to the next.
 */
export function ashlarWall(seed: number): Surface {
  const rng = createRng(seed);
  const slabs: Slab[] = [];
  const shiftY = rng() * SIZE;
  const heights = unevenLengths(rng, SIZE, 8, 0.12);
  startsOf(heights).forEach((y, course) => {
    const widths = unevenLengths(rng, SIZE, 4, 0.22);
    const shiftX = (course % 2) * (SIZE / 8) + (rng() - 0.5) * 24 + SIZE / 16;
    startsOf(widths).forEach((x, k) => {
      slabs.push({ x: x + shiftX, y: y + shiftY, width: widths[k], height: heights[course] });
    });
  });
  return paintStones(seed, metres(2.4), mapSlabs(slabs, 3, wobble(seed, 8, 1)), {
    // The blocks are told apart by close, quiet tones and hardly at all by their edges, like old whitewash
    // (Ed, 2026-12-26). The other stones follow, each in its own colours.
    stones: [[240, 238, 232], [233, 229, 220], [224, 224, 222], [235, 230, 218], [216, 214, 210], [229, 228, 227], [226, 220, 212]],
    mortar: [217, 213, 205], joint: 0, bevel: 2.5, mottle: 0.45, shadow: 0.05, rise: 0.45, roughness: 0.5, grain: 0.12, chips: 0.6, variety: 0.025, moss: 0.05,
  });
}

/** Rough stones of all sizes, as they came, bedded in plenty of mortar. */
export function rubbleWall(seed: number): Surface {
  const rng = createRng(seed);
  const [across, up] = [6, 9];
  const stones = Array.from({ length: across * up }, (_, k) => ({
    x: ((k % across) + 0.5 + (Math.floor(k / across) % 2) * 0.5 + (rng() - 0.5) * 0.7) * (SIZE / across),
    y: (Math.floor(k / across) + 0.5 + (rng() - 0.5) * 0.7) * (SIZE / up),
    // A stone with more reach pushes its neighbours' edges away and comes out bigger.
    reach: rng() * 1500,
  }));
  const [pushX, pushY] = wobble(seed, 14, 9);
  const stone = new Int32Array(SIZE * SIZE);
  const inside = new Float32Array(SIZE * SIZE);
  const near: { id: number; dx: number; dy: number; distance: number }[] =
    Array.from({ length: 25 }, () => ({ id: 0, dx: 0, dy: 0, distance: 0 }));
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const [px, py] = [x + pushX[i], y + pushY[i]];
      const [column, row] = [Math.floor((px / SIZE) * across), Math.floor((py / SIZE) * up)];
      let nearest = near[0];
      for (let k = 0; k < 25; k++) {
        const c = column + (k % 5) - 2;
        const r = row + Math.floor(k / 5) - 2;
        const id = wrap(r, up) * across + wrap(c, across);
        const other = near[k];
        other.id = id;
        other.dx = stones[id].x + Math.floor(c / across) * SIZE - px;
        other.dy = stones[id].y + Math.floor(r / up) * SIZE - py;
        other.distance = other.dx * other.dx + other.dy * other.dy - stones[id].reach;
        if (k === 0 || other.distance < nearest.distance) nearest = other;
      }
      // The distance to each neighbour's edge, blended so that corners come out round.
      let crowding = 0;
      for (const other of near) {
        if (other === nearest) continue;
        const further = other.distance - nearest.distance;
        // Too far off to make a difference.
        if (further > 40000) continue;
        const gap = Math.sqrt((other.dx - nearest.dx) ** 2 + (other.dy - nearest.dy) ** 2);
        crowding += Math.exp(-0.22 * further / (2 * gap));
      }
      stone[i] = nearest.id;
      inside[i] = -Math.log(crowding) / 0.22;
    }
  }
  return paintStones(seed, metres(2), { stone, inside }, {
    stones: [[166, 158, 144], [140, 137, 132], [182, 166, 138], [154, 140, 122], [128, 131, 132], [172, 154, 142]],
    mortar: [150, 142, 127], joint: 0.8, bevel: 9, mottle: 0.8, shadow: 0.12, rise: 3, roughness: 2.2, grain: 0.4, chips: 1.6, variety: 0.08, moss: 0.25,
  });
}

/** Smooth white stone with fine chisel marks and no joints, for columns, surrounds and tracery. */
export function carvedStone(seed: number): Surface {
  const size = 256;
  const surface = createSurface(size, size, metres(1));
  const chisel = noiseField(size, size, deriveSeed(seed, 'chisel'), { cells: [48, 8], octaves: 2 });
  const lumps = noiseField(size, size, deriveSeed(seed, 'lumps'), { cells: [5, 5], octaves: 5 });
  const clouds = noiseField(size, size, deriveSeed(seed, 'clouds'), { cells: [2, 2], octaves: 3 });
  for (let i = 0; i < size * size; i++) {
    surface.relief[i] = (chisel[i] - 0.5) * 0.7 + (lumps[i] - 0.5) * 2;
    setPixel(surface.colour, i, mix(mix([240, 237, 230], [212, 212, 212], lumps[i]), [226, 213, 194], smoothstep(0.4, 0.75, clouds[i]) * 0.7), 0.94 + 0.1 * chisel[i]);
  }
  return surface;
}

/** Dark and light fired tiles, worn pale along the way people walk. */
export function chequeredTileFloor(seed: number): Surface {
  const across = 4;
  const side = SIZE / across;
  const slabs = Array.from({ length: across * across }, (_, k) => ({
    // Half a tile in, so that the picture's edge crosses the tiles' middles.
    x: ((k % across) + 0.5) * side, y: (Math.floor(k / across) + 0.5) * side, width: side, height: side,
  }));
  const { stone, inside } = mapSlabs(slabs, 3, wobble(seed, 6, 1.2));
  const schemes: readonly (readonly [Colour, Colour])[] = [
    [[66, 56, 52], [206, 186, 146]],
    [[128, 58, 42], [210, 182, 132]],
    [[58, 74, 66], [204, 194, 162]],
  ];
  const [dark, light] = pick(schemes, createRng(deriveSeed(seed, 'scheme'))());
  const surface = createSurface(SIZE, SIZE, metres(1.6), { roughness: 0.6 });
  const isDarkTile = (id: number) => ((id % across) + Math.floor(id / across)) % 2 === 0;
  surface.pieces = { of: stone, kinds: Uint8Array.from(slabs, (_, id) => Number(isDarkTile(id))) };
  const wear = noiseField(SIZE, SIZE, deriveSeed(seed, 'wear'), { cells: [3, 3], octaves: 6 });
  const grain = noiseField(SIZE, SIZE, deriveSeed(seed, 'grain'), { cells: [80, 80], octaves: 2 });
  const chips = noiseField(SIZE, SIZE, deriveSeed(seed, 'chips'), { cells: [14, 14], octaves: 4 });
  for (let i = 0; i < stone.length; i++) {
    const id = stone[i];
    const isDark = isDarkTile(id);
    const chipped = smoothstep(0.66, 0.84, chips[i]) * 6;
    const face = smoothstep(0, 3, inside[i] - 1.4 - chipped);
    const worn = smoothstep(0.45, 0.75, wear[i]) * 0.55;
    const glaze = mix(isDark ? dark : light, [172, 150, 122], worn);
    const bright = (0.8 + 0.32 * hash01(id, seed)) * (0.86 + 0.28 * grain[i]);
    surface.relief[i] = face * 1.2 + (wear[i] - 0.5) * 2 + (grain[i] - 0.5) * (0.4 + worn);
    setPixel(surface.colour, i, mix([140, 127, 108], glaze, face), bright * lerp(0.92, 1, face));
  }
  return surface;
}

/** Overlapping slates in courses, thickest at their lower edges, each a little out of line. */
export function roofSlates(seed: number): Surface {
  const rng = createRng(seed);
  const courses = 8;
  const rise = SIZE / courses;
  const rows = Array.from({ length: courses }, (_, course) => {
    const widths = unevenLengths(rng, SIZE, 8, 0.25);
    return { starts: startsOf(widths), shift: (course % 2) * (SIZE / 16) + rng() * 10 + 12, drops: widths.map(() => rng() * 9) };
  });
  const surface = createSurface(SIZE, SIZE, metres(2), { roughness: 0.72 });
  const pieces = new Int32Array(SIZE * SIZE);
  surface.pieces = { of: pieces };
  const ragged = noiseField(SIZE, SIZE, deriveSeed(seed, 'ragged'), { cells: [32, 32], octaves: 2 });
  const layers = noiseField(SIZE, SIZE, deriveSeed(seed, 'layers'), { cells: [6, 24], octaves: 4 });
  const lichen = noiseField(SIZE, SIZE, deriveSeed(seed, 'lichen'), { cells: [9, 9], octaves: 4 });
  const slates: readonly Colour[] = [[92, 101, 114], [80, 87, 98], [104, 108, 114], [92, 88, 100], [100, 110, 108]];
  /** The slate of a course under a pixel: its number, and how far the pixel is from its sides. */
  const slateAt = (course: number, x: number) => {
    const { starts, shift } = rows[course];
    const along = wrap(x - shift, SIZE);
    let k = starts.length - 1;
    while (starts[k] > along) k--;
    return { k, side: Math.min(along - starts[k], (starts[k + 1] ?? SIZE) - along) };
  };
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      // Each slate hangs a little below its course's line, by a different amount.
      let course = Math.floor((y + 12) / rise);
      let slate = slateAt(course % courses, x);
      let above = y + 12 - course * rise - rows[course % courses].drops[slate.k] - ragged[i] * 5;
      let shadow = 1;
      if (above < 0) {
        shadow = lerp(0.72, 1, smoothstep(0, 9, -above));
        course = course - 1 + courses;
        slate = slateAt(course % courses, x);
        above = y + 12 + SIZE - course * rise - rows[course % courses].drops[slate.k];
      }
      const id = (course % courses) * 16 + slate.k;
      pieces[i] = id;
      const gap = smoothstep(0.6, 2.6, slate.side + (ragged[i] - 0.5) * 2);
      const upSlope = clamp01(above / rise);
      surface.relief[i] = gap * (3 - 2.6 * upSlope) + (layers[i] - 0.5) * 3 + (hash01(id, seed) - 0.5) * 2;
      const light = shadow * lerp(0.8, 1, gap) * (0.76 + 0.48 * hash01(id, seed + 3)) * (0.78 + 0.44 * layers[i]);
      const colour = mix(pick(slates, hash01(id, seed + 4)), [150, 148, 112], 0.6 * smoothstep(0.62, 0.78, lichen[i]));
      setPixel(surface.colour, i, colour, light);
    }
  }
  return surface;
}
