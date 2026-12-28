/**
 * The pieces that stand in courts and gardens, and how large each is in a given space. Plain numbers in grid units (2 m),
 * so that a castle can place them without drawing anything.
 */
const HAIR = 1e-6;

export const STATUE_FIGURES = ['Queen', 'Knight', 'Pilgrim', 'Angel'] as const;
export type StatueFigure = (typeof STATUE_FIGURES)[number];
/** The design of a statue of the castle's own house: only its plinth is made with the garden, and the `houseStatues` feature draws who stands on it. */
export const OF_THE_HOUSE = 'House';
/** A statue's plinth is so much of its height. */
export const PLINTH_SHARE = 0.34;
export const PILLAR_STATES = ['Whole', 'Broken', 'Stump'] as const;
export type PillarState = (typeof PILLAR_STATES)[number];
export const TOPIARY_SHAPES = ['Cone', 'Ball', 'Spiral', 'Tiers', 'Bear'] as const;
export const KNOT_PATTERNS = ['Diamond', 'Rings', 'Squares'] as const;

export type GardenKind =
  | 'Statue' | 'Pillar' | 'Tiered fountain' | 'Basin fountain' | 'Bird bath' | 'Well' | 'Sundial' | 'Stone bench' | 'Urn' | 'Planter' | 'Hedge' | 'Garden path'
  | 'Topiary' | 'Rose bush' | 'Rose arbour' | 'Flower bed' | 'Knot garden';

export interface GardenModel {
  kind: GardenKind;
  /** Across it, or along a bench, a hedge or a path. */
  width: number;
  /** How high it is; for a path, how wide; for a bed, how deep. */
  height: number;
  /** A statue's figure, a pillar's state, or what a path is laid with. */
  design?: string;
  /** Worn: a statue that has lost a part. */
  isWorn?: boolean;
  /** Which of a few versions of it. */
  version?: number;
}

/** A round thing whose size goes with its height or its width, within limits. */
interface Range { least: number; most: number; /** Its height over its width. */ tall: number }

const RANGES = {
  Statue: { least: 0.32, most: 1.2, tall: 2.9 },
  Pillar: { least: 0.24, most: 0.7, tall: 4.6 },
  'Tiered fountain': { least: 1.8, most: 4, tall: 0.6 },
  'Basin fountain': { least: 0.9, most: 2.4, tall: 0.45 },
  'Bird bath': { least: 0.3, most: 0.6, tall: 1.2 },
  Well: { least: 0.6, most: 1.2, tall: 1.35 },
  Sundial: { least: 0.34, most: 0.6, tall: 1.15 },
  Urn: { least: 0.18, most: 0.6, tall: 1.7 },
  Planter: { least: 0.24, most: 0.6, tall: 1.7 },
  Topiary: { least: 0.3, most: 1.2, tall: 2 },
  'Rose bush': { least: 0.25, most: 0.8, tall: 1 },
  'Rose arbour': { least: 0.8, most: 1.6, tall: 1.35 },
} satisfies Partial<Record<GardenKind, Range>>;
export type RoundKind = keyof typeof RANGES;
export const ROUND_KINDS = Object.keys(RANGES) as RoundKind[];

export const BENCH = { depth: 0.22, height: 0.23, least: 0.6, most: 2 } as const;
export const HEDGE = { depth: 0.2, height: 0.26, least: 0.2 } as const;
/** A flagged path is whole flags wide. */
export const PATH = { flag: 0.3, least: 0.3, most: 1.2 } as const;

/** The largest of a kind that stands in a space so wide and so high, in its own proportions. */
export function fitRound(kind: RoundKind, { width, height }: { width: number; height: number }): GardenModel | undefined {
  const { least, most, tall } = RANGES[kind];
  const own = Math.min(width, height / tall, most);
  return own + HAIR >= least ? { kind, width: own, height: own * tall } : undefined;
}

export function fitBench(space: number): GardenModel | undefined {
  return space + HAIR >= BENCH.least ? { kind: 'Stone bench', width: Math.min(space, BENCH.most), height: BENCH.height } : undefined;
}
export function fitHedge(space: number, height: number = HEDGE.height): GardenModel | undefined {
  return space + HAIR >= HEDGE.least && height >= 0.12 ? { kind: 'Hedge', width: space, height: Math.min(height, 1) } : undefined;
}
export function fitPath({ width, length }: { width: number; length: number }, design: 'Gravel' | 'Flags' = 'Gravel'): GardenModel | undefined {
  const across = design === 'Flags' ? Math.floor(width / PATH.flag + HAIR) * PATH.flag : width;
  return across + HAIR >= PATH.least && length > 0 ? { kind: 'Garden path', width: length, height: Math.min(across, PATH.most), design } : undefined;
}

/** A bed of flowers, with an edge of box or stone. One that is `isOpen` lies on ground that is bare already. */
export function fitFlowerBed({ width, depth }: { width: number; depth: number }, edging: 'Box' | 'Stone' = 'Box', isOpen = false): GardenModel | undefined {
  return Math.min(width, depth) + HAIR >= 0.5 ? { kind: 'Flower bed', width: Math.min(width, 4), height: Math.min(depth, 4), design: isOpen ? `${edging}, open` : edging } : undefined;
}
/** A knot garden is square. */
export function fitKnot(space: number, pattern: (typeof KNOT_PATTERNS)[number] = 'Diamond', isOpen = false): GardenModel | undefined {
  return space + HAIR >= 2 ? { kind: 'Knot garden', width: Math.min(space, 5), height: Math.min(space, 5), design: isOpen ? `${pattern}, open` : pattern } : undefined;
}

/** How far a round thing reaches from its middle, all told. */
export const reachOf = ({ kind, width, height, design }: GardenModel): number => {
  switch (kind) {
    case 'Stone bench': return Math.hypot(width, BENCH.depth) / 2;
    case 'Hedge': return Math.hypot(width, HEDGE.depth) / 2;
    case 'Garden path': case 'Flower bed': case 'Knot garden': return Math.hypot(width, height) / 2;
    // What fell from a broken one lies beside it.
    case 'Pillar': return width * (design === 'Broken' || design === 'Stump' ? 1.3 : Math.SQRT1_2);
    // Square at the foot.
    case 'Statue': case 'Planter': case 'Urn': case 'Sundial': return width * Math.SQRT1_2;
    // Eight-sided, and so wide from side to side.
    case 'Tiered fountain': case 'Basin fountain': return width / 2 / Math.cos(Math.PI / 8);
    default: return width / 2;
  }
};
