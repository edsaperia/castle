import { createRng } from '../rng';
import { brushwork } from './brushwork';
import { deriveSeed, hash01, noiseField, smoothstep } from './noise';
import { createSurface, mix, pick, setPixel, type Colour, type Surface } from './surface';

/** The stone between openings. Every other pane number is a piece of glass. */
const STONE = 0;

/** Which piece of glass is at a point. Pieces of the same number that touch are one pane. */
export type PaneAt = (x: number, y: number) => number;

/** A pane's number: its job in the design (from 1), its place, and which side of the mirror line it is on. */
const pane = (job: number, place: number, x: number): number => ((job * 4096 + place) * 2 + (x < 0 ? 1 : 0));
const jobOf = (id: number): number => Math.floor(id / 8192);
/** The same for a pane and its mirror image, so that they get the same colour. */
const twinOf = (id: number): number => Math.floor(id / 2);

const JOB = { borderA: 1, borderB: 2, fillet: 3, ground: 4, ring: 5, figure: 6, heart: 7 } as const;

export interface GlassScheme { borderA: Colour; borderB: Colour; ground: readonly Colour[]; ring: Colour; figure: readonly Colour[] }

export const PEARL: Colour = [244, 236, 204];
export const SCHEMES: readonly GlassScheme[] = [
  { borderA: [212, 28, 36], borderB: [36, 84, 214], ground: [[24, 62, 190], [30, 92, 220], [18, 44, 150]], ring: [214, 24, 34], figure: [[250, 190, 48], [54, 160, 86], [226, 60, 40]] },
  { borderA: [32, 140, 88], borderB: [246, 184, 44], ground: [[176, 20, 40], [206, 38, 44], [140, 14, 44]], ring: [30, 78, 200], figure: [[250, 200, 70], [66, 130, 230], [240, 232, 200]] },
  { borderA: [120, 50, 180], borderB: [250, 180, 50], ground: [[30, 120, 140], [24, 92, 150], [40, 146, 132]], ring: [150, 40, 160], figure: [[250, 170, 50], [220, 50, 80], [240, 226, 160]] },
];

export const PALE_GLASS: readonly Colour[] = [[232, 236, 236], [214, 226, 236], [238, 232, 214], [220, 216, 236]];

/** How many pixels away the nearest edge between two panes is. */
function distanceToEdges(id: Int32Array, width: number, height: number, isFramed: boolean): Float32Array {
  const distance = new Float32Array(width * height).fill(1e6);
  for (let i = 0; i < id.length; i++) {
    const right = i % width < width - 1 && id[i] !== id[i + 1];
    const up = i + width < id.length && id[i] !== id[i + width];
    if (right) distance[i] = distance[i + 1] = 0.5;
    if (up) distance[i] = distance[i + width] = 0.5;
  }
  if (isFramed) {
    for (let x = 0; x < width; x++) distance[x] = distance[distance.length - 1 - x] = 0;
    for (let y = 0; y < height; y++) distance[y * width] = distance[(y + 1) * width - 1] = 0;
  }
  const relax = (i: number, x: number, dx: number, dy: number) => {
    const j = i + dy * width + dx;
    if (x + dx < 0 || x + dx >= width || j < 0 || j >= id.length) return;
    distance[i] = Math.min(distance[i], distance[j] + (dx && dy ? Math.SQRT2 : 1));
  };
  for (let i = 0; i < id.length; i++) for (const [dx, dy] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) relax(i, i % width, dx, dy);
  for (let i = id.length - 1; i >= 0; i--) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) relax(i, i % width, dx, dy);
  return distance;
}

interface GlassLook {
  colourOf(id: number): Colour;
  /** Half the width of a lead line, in pixels. */
  lead: number;
  /** Whether a lead runs round the whole picture, so that any other may stand beside it. */
  isFramed?: boolean;
}

/** Paints the panes, the leads between them, and any stone tracery. x and y are in widths, from the middle of the bottom. */
export function glaze(seed: number, width: number, height: number, span: number, paneAt: PaneAt, { colourOf, lead, isFramed = false }: GlassLook): Surface {
  const surface = createSurface(width, height, span, { tiles: false, roughness: 0.35 });
  const glow = new Uint8ClampedArray(width * height * 4).fill(255);
  surface.glow = glow;
  const id = new Int32Array(width * height);
  for (let i = 0; i < id.length; i++) {
    id[i] = paneAt(((i % width) + 0.5) / width - 0.5, (Math.floor(i / width) + 0.5) / width);
  }
  const toEdge = distanceToEdges(id, width, height, isFramed);
  const streaks = noiseField(width, height, deriveSeed(seed, 'streaks'), { cells: [10, 6], octaves: 4 });
  const grime = noiseField(width, height, deriveSeed(seed, 'grime'), { cells: [4, 4], octaves: 5 });
  const unlit: Colour = [0, 0, 0];
  for (let i = 0; i < id.length; i++) {
    const leaded = 1 - smoothstep(lead - 0.7, lead + 0.8, toEdge[i]);
    if (id[i] === STONE) {
      setPixel(glow, i, unlit);
      setPixel(surface.colour, i, mix([226, 222, 212], [48, 46, 48], leaded), 0.84 + 0.28 * grime[i]);
      surface.relief[i] = 3 + 4 * smoothstep(lead, 9, toEdge[i]);
      continue;
    }
    const twin = twinOf(id[i]);
    const tint = colourOf(id[i]);
    // Hand-made glass: each pane a little different, streaky, and grimy near its leads.
    const light = (0.72 + 0.4 * hash01(twin, seed)) * (0.68 + 0.6 * streaks[i]) * (0.72 + 0.28 * smoothstep(lead, 10, toEdge[i]));
    setPixel(glow, i, mix(tint, unlit, leaded), light);
    setPixel(surface.colour, i, mix([tint[0] * 0.3 + 14, tint[1] * 0.3 + 14, tint[2] * 0.3 + 14], [44, 44, 48], leaded));
    surface.relief[i] = leaded * 2.5 + (streaks[i] - 0.5) * 2;
  }
  // A frame's lead takes no paint from the glass beside it, or light would show between two panels.
  const regions = isFramed ? id.map((pane, i) => (Math.min(i % width, width - 1 - (i % width)) < 1 || i < width || i >= width * (height - 1) ? -1 : pane)) : id;
  // Lightly, so that the leads stay whole, and pane by pane, so that no light spills onto the stone.
  return brushwork(surface, deriveSeed(seed, 'brushwork'), { stroke: 6, strength: 0.3, broken: 0.9 }, regions);
}

function schemeColours(seed: number, scheme: GlassScheme): (id: number) => Colour {
  return (id) => {
    const chance = hash01(twinOf(id), seed + 1);
    switch (jobOf(id)) {
      case JOB.borderA: return scheme.borderA;
      case JOB.borderB: return scheme.borderB;
      case JOB.fillet: return PEARL;
      case JOB.ring: return chance < 0.75 ? scheme.ring : scheme.figure[0];
      case JOB.figure: return pick(scheme.figure, chance);
      case JOB.heart: return scheme.figure[0];
      default: return pick(scheme.ground, chance);
    }
  };
}

/**
 * How far a point is inside a pointed arch one wide and `tall` high, negative outside it.
 * Each side of the point is a curve centred on the foot of the other side.
 */
export function insidePointedArch(x: number, y: number, tall: number): number {
  const spring = tall - Math.sqrt(3) / 2;
  const ax = Math.abs(x);
  return Math.min(y, y < spring ? 0.5 - ax : 1 - Math.hypot(ax + 0.5, y - spring));
}

/** Lozenge panes, `size` wide and half as tall again. */
function lozenge(x: number, y: number, size: number): number {
  const [across, up] = [Math.abs(x) / size, y / (size * 1.5)];
  return (Math.floor(across + up) & 63) * 64 + (Math.floor(up - across) & 63);
}

/** Leaded panes in a tall pointed arch: medallions on a ground of lozenges, inside a border. `tall` is its height over its width. */
export function stainedGlassPointedWindow(seed: number, tall = 2.2, span = 1): Surface {
  const rng = createRng(deriveSeed(seed, 'design'));
  const scheme = pick(SCHEMES, rng());
  const petals = pick([4, 6, 8], rng());
  const radius = 0.3;
  const pitch = radius * 2 + 0.06;
  const count = Math.floor((tall - 0.45) / pitch);
  const first = 0.14 + radius + (tall - 0.5 - count * pitch) * 0.25;
  const paneAt: PaneAt = (x, y) => {
    const edge = insidePointedArch(x, y, tall);
    if (edge < 0) return STONE;
    if (edge < 0.075) {
      // Numbered up the side, and in from the side along the sill.
      const place = Math.floor((edge === y ? 0.5 - Math.abs(x) : y + 10) / 0.12);
      return pane(place % 2 ? JOB.borderA : JOB.borderB, place, x);
    }
    if (edge < 0.1) return pane(JOB.fillet, 0, x);
    const k = Math.round((y - first) / pitch);
    if (k >= 0 && k < count) {
      const dy = y - first - k * pitch;
      const r = Math.hypot(x, dy);
      const turn = Math.atan2(dy, Math.abs(x)) / (2 * Math.PI) + 0.5;
      if (r < radius) {
        if (r > radius - 0.02) return pane(JOB.fillet, k + 1, x);
        if (r > radius - 0.075) return pane(JOB.ring, k * 32 + Math.floor(turn * 16), x);
        if (r < 0.055) return pane(JOB.heart, k, 1);
        const petal = Math.cos((turn * 2 * Math.PI + (petals === 6 ? Math.PI / 2 : 0)) * petals);
        if (r < 0.15 + 0.055 * petal) return pane(JOB.figure, k * 32 + Math.floor(turn * petals + (petals === 6 ? 0.25 : 0.5)), x);
        return pane(JOB.ground, 2048 + k * 32 + Math.floor(turn * 8), x);
      }
    }
    return pane(JOB.ground, lozenge(x, y, 0.11) % 2048, x);
  };
  const width = 256;
  return glaze(seed, width, Math.round(width * tall), span, paneAt, { colourOf: schemeColours(seed, scheme), lead: 1.2 });
}

/**
 * A wide pointed window divided by stone bars that branch and cross in its head, as at Holyrood Abbey.
 * Its glass is mostly pale, to let the sky through.
 */
export function stainedGlassTraceriedWindow(seed: number, tall = 1.7, span = 1): Surface {
  const rng = createRng(deriveSeed(seed, 'design'));
  const scheme = pick(SCHEMES, rng());
  const lights = pick([3, 4], rng());
  const bar = 0.022;
  const spring = tall - Math.sqrt(3) / 2;
  const bars = Array.from({ length: lights - 1 }, (_, k) => (k + 1) / lights - 0.5);
  const paneAt: PaneAt = (x, y) => {
    if (insidePointedArch(x, y, tall) < 0) return STONE;
    let toBar = 1;
    let opening = 0;
    for (const at of bars) {
      if (y < spring) {
        toBar = Math.min(toBar, Math.abs(x - at));
        opening = opening * 4 + (x > at ? 2 : 1);
        continue;
      }
      // Above the spring each bar splits in two, each half curving as the arch itself does.
      const left = Math.hypot(x - (at - 1), y - spring) - 1;
      const right = Math.hypot(x - (at + 1), y - spring) - 1;
      toBar = Math.min(toBar, Math.abs(left), Math.abs(right));
      opening = opening * 4 + (left > 0 ? 2 : 0) + (right > 0 ? 1 : 0);
    }
    if (toBar < bar) return STONE;
    const inner = Math.min(toBar - bar, insidePointedArch(x, y, tall));
    if (inner < 0.026) {
      const place = Math.floor(y / 0.09);
      return pane(place % 2 ? JOB.borderA : JOB.borderB, place, 1);
    }
    return pane(JOB.ground, (lozenge(x, y, 0.062) + opening * 7) % 4096, x);
  };
  const colours = schemeColours(seed, scheme);
  const colourOf = (id: number): Colour => {
    const chance = hash01(twinOf(id), seed + 2);
    if (jobOf(id) !== JOB.ground) return colours(id);
    // One pane in twelve is coloured.
    return chance * 12 < 1 ? pick([...scheme.ground, ...scheme.figure], chance * 12) : pick(PALE_GLASS, hash01(twinOf(id), seed + 3));
  };
  const width = 384;
  return glaze(seed, width, Math.round(width * tall), span, paneAt, { colourOf, lead: 1.1 });
}

/** A round window: stone tracery like the spokes of a wheel, its openings filled with leaded panes. */
export function stainedGlassRoseWindow(seed: number, span = 1): Surface {
  const rng = createRng(deriveSeed(seed, 'design'));
  const scheme = pick(SCHEMES, rng());
  const spokes = pick([8, 10, 12], rng());
  const step = (2 * Math.PI) / spokes;
  const paneAt: PaneAt = (x, rawY) => {
    const y = rawY - 0.5;
    const r = Math.hypot(x, y);
    const angle = Math.atan2(y, x) + 2 * Math.PI;
    /** Points round the wheel, each with its own number and the place of this point beside it. */
    const nearSpoke = (offset: number) => {
      const k = Math.round(angle / step - offset);
      const a = angle - (k + offset) * step;
      return { k: k % spokes, along: r * Math.cos(a), aside: r * Math.sin(a) };
    };
    // The eye.
    if (r < 0.085) {
      if (r < 0.03) return pane(JOB.heart, 0, 1);
      return pane(r > 0.068 ? JOB.fillet : JOB.figure, Math.floor(angle / step) % spokes, 1);
    }
    // The petals, with round outer ends.
    const petal = nearSpoke(0);
    const petalEnd = 0.315;
    const half = Math.min(0.056 * (8 / spokes) ** 0.6, 0.4) * Math.min(1, 0.35 + petal.along * 2.2);
    const beyond = Math.max(petal.along - petalEnd, 0);
    const petalEdge = Math.min(half - Math.hypot(petal.aside, beyond), petal.along - 0.108);
    if (petalEdge > 0) {
      if (petalEdge < 0.011) return pane(JOB.fillet, 64 + petal.k, 1);
      const ring = Math.floor((petal.along - 0.108) / 0.06);
      return pane(ring % 2 ? JOB.ring : JOB.ground, petal.k * 32 + ring * 2 + (petal.aside > 0 ? 1 : 0), 1);
    }
    // Round lights between the ends of the petals.
    const round = nearSpoke(0.5);
    const size = 0.42 * Math.sin(step / 2) * 0.52;
    const fromRound = Math.hypot(round.along - 0.425, round.aside);
    if (fromRound < size) {
      if (fromRound > size * 0.78) return pane(JOB.borderA, round.k, 1);
      if (fromRound < size * 0.3) return pane(JOB.heart, 1 + round.k, 1);
      return pane(JOB.figure, 512 + round.k * 4 + (round.along > 0.425 ? 2 : 0) + (round.aside > 0 ? 1 : 0), 1);
    }
    // Small lights outside the petals.
    const small = nearSpoke(0);
    if (Math.hypot(small.along - 0.448, small.aside) < Math.min(size * 0.45, 0.028)) return pane(JOB.borderB, small.k, 1);
    return STONE;
  };
  return glaze(seed, 512, 512, span, paneAt, { colourOf: schemeColours(seed, scheme), lead: 1.1 });
}
