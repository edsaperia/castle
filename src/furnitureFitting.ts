/**
 * The sizes of the furniture of a castle's chambers, and which size of each fits a space. Plain numbers in grid units
 * (2 m), so that a room can be furnished without drawing anything (docs/FURNITURE.md). `src/props/beds.ts`,
 * `cabinets.ts`, `pastimes.ts` and `washing.ts` make them.
 */
import { metres } from './scale';

/** The space a piece may fill: along the wall behind it, out from that wall, and up. */
export interface Space { width: number; depth: number; height: number }

const HANGINGS = ['Red', 'Blue', 'Green'] as const;

/**
 * Every kind of furniture. Its `widths` are the sizes it is made in, the largest first, and it is that wide along its
 * back; all in metres. `depth` and `height` are of all there is of it, with the seat drawn up to it. `front` is the floor to
 * keep clear before it, and `sides` beside it, to use it; or all round it, if it stands out on the floor.
 */
interface Making { designs: readonly string[]; widths: readonly number[]; depth: number; height: number; /** Of the designs that are lower than the rest. */ lower?: Record<string, number>; front: number; sides?: number; /** One side is enough: the other may be to a wall. */ isOneSided?: boolean; /** It stands out on the floor, to be walked round. */ isFree?: boolean }
const MAKINGS = {
  'Four-poster bed': { designs: HANGINGS, widths: [1.9, 1.5], depth: 2.2, height: 2.3, front: 0.55, sides: 0.5 },
  'Canopy bed': { designs: HANGINGS, widths: [1.6, 1.3], depth: 2.1, height: 2.2, front: 0.55, sides: 0.5 },
  'Single bed': { designs: HANGINGS, widths: [0.95], depth: 2.0, height: 1.05, front: 0.5, sides: 0.5, isOneSided: true },
  'Truckle bed': { designs: HANGINGS, widths: [0.8], depth: 1.75, height: 0.5, front: 0.4, sides: 0.5, isOneSided: true },
  'Day bed': { designs: HANGINGS, widths: [1.9, 1.7], depth: 0.8, height: 0.85, front: 0.55 },
  Chest: { designs: ['Iron-banded', 'Carved'], widths: [1.2, 0.95], depth: 0.55, height: 0.62, front: 0.5 },
  Dresser: { designs: ['With drawers', 'With plates'], widths: [1.5, 1.1], depth: 0.5, height: 1.95, lower: { 'With drawers': 1.01 }, front: 0.55 },
  Wardrobe: { designs: ['Carved', 'Painted'], widths: [1.65, 1.1], depth: 0.62, height: 2.1, front: 0.6 },
  Desk: { designs: ['Books and candles', 'Papers', 'A small globe'], widths: [1.5, 1.2], depth: 1.12, height: 1.15, lower: { 'Books and candles': 1.12, Papers: 1.1 }, front: 0.35 },
  'Console table': { designs: ['Candlesticks', 'A vase'], widths: [1.3, 1], depth: 0.4, height: 1.25, lower: { Candlesticks: 1.19 }, front: 0.5 },
  Vanity: { designs: ['Round mirror', 'Arched mirror'], widths: [1.15], depth: 0.9, height: 1.6, front: 0.35 },
  Washstand: { designs: ['Basin and ewer', 'Stone sink'], widths: [0.75], depth: 0.5, height: 1.2, lower: { 'Basin and ewer': 1.09 }, front: 0.5 },
  Bath: { designs: ['Wooden tub', 'Copper bath'], widths: [1.6], depth: 0.85, height: 0.78, front: 0.5 },
  'Folding screen': { designs: ['Flowers'], widths: [1.5, 1.2], depth: 0.42, height: 1.75, front: 0.4 },
  'Chess table': { designs: ['Set out', 'A game begun'], widths: [1.87], depth: 0.7, height: 1.06, front: 0.35, isFree: true },
  'Card table': { designs: ['Round', 'Square'], widths: [1.6], depth: 1.6, height: 1.03, front: 0.35, isFree: true },
  Globe: { designs: ['On a stand'], widths: [0.75], depth: 0.75, height: 1.2, front: 0.45 },
} as const satisfies Record<string, Making>;

export type FurnitureKind = keyof typeof MAKINGS;
export const FURNITURE_KINDS = Object.keys(MAKINGS) as FurnitureKind[];
export const designsOf = (kind: FurnitureKind): readonly string[] => MAKINGS[kind].designs;
/** Whether it stands out on the floor. The rest stand with their backs to a wall. */
export const isFreeStanding = (kind: FurnitureKind): boolean => !!(MAKINGS[kind] as Making).isFree;

/** Whether candles burn on it. */
export const hasCandles = (kind: FurnitureKind, design: string): boolean => kind === 'Desk' || kind === 'Card table' || (kind === 'Console table' && design === 'Candlesticks');

export interface FurnitureFit extends Space { /** Floor to keep clear before it and beside it. */ front: number; sides: number; isOneSided: boolean }

export function heightOf(kind: FurnitureKind, design: string): number {
  const { height, lower }: Making = MAKINGS[kind];
  return metres(lower?.[design] ?? height);
}

/** The sizes a piece comes in, the largest first. */
export function sizesOf(kind: FurnitureKind, design: string): FurnitureFit[] {
  const { widths, depth, front, sides = 0, isOneSided = false }: Making = MAKINGS[kind];
  return widths.map((width) => ({ width: metres(width), depth: metres(depth), height: heightOf(kind, design), front: metres(front), sides: metres(sides), isOneSided }));
}

const HAIR = 1e-6;
/** The largest that a space has room for, if any. The floor to keep clear is not part of the space asked about. */
export const fitFurniture = (kind: FurnitureKind, design: string, space: Space): FurnitureFit | undefined =>
  sizesOf(kind, design).find(({ width, depth, height }) => width <= space.width + HAIR && depth <= space.depth + HAIR && height <= space.height + HAIR);
