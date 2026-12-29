/**
 * The sizes of the furniture of a castle's chambers, and which size of each fits a space. Plain numbers in grid units
 * (2 m), so that a room can be furnished without drawing anything (docs/FURNITURE.md). `src/props/beds.ts`,
 * `cabinets.ts`, `pastimes.ts`, `washing.ts`, `kitchen.ts`, `stores.ts`, `library.ts` and `stables.ts` make them.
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
/** How much of its size a bed is where all the beds are very small (Mousehold's, docs/ASLEEP.md). */
export const SMALL_BED = 0.6;

interface Making { designs: readonly string[]; widths: readonly number[]; depth: number; height: number; /** Of the designs that are lower than the rest. */ lower?: Record<string, number>; /** Of those that stand further out. */ deeper?: Record<string, number>; front: number; sides?: number; /** One side is enough: the other may be to a wall. */ isOneSided?: boolean; /** It stands out on the floor, to be walked round. */ isFree?: boolean; /** It lies flat, and is walked on. */ isFlat?: boolean; /** It hangs on the wall, so high over the floor. */ foot?: number }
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
  // A kitchen's.
  'Kitchen hearth': { designs: ['Spit and cauldron', 'Great spit'], widths: [2.6, 2.1], depth: 1.05, height: 3.66, lower: { 'Spit and cauldron': 2.3 }, deeper: { 'Great spit': 1.38 }, front: 0.75 },
  'Bread oven': { designs: ['Domed'], widths: [1.5], depth: 1.2, height: 1.9, front: 0.6 },
  'Work table': { designs: ['Bread and dough', 'Vegetables'], widths: [2.6, 2, 1.5], depth: 0.85, height: 1.14, front: 0.45, isFree: true },
  'Pan rack': { designs: ['Copper pans', 'Onions and herbs'], widths: [1.7, 1.2], depth: 0.5, height: 1.95, front: 0.5 },
  'Water butt': { designs: ['With a ladle'], widths: [0.75], depth: 0.75, height: 1, front: 0.45 },
  // A store room's.
  Barrels: { designs: ['Standing', 'On a rack'], widths: [1.5, 0.75], depth: 0.75, height: 1.5, lower: { Standing: 0.95 }, front: 0.45 },
  Sacks: { designs: ['Grain', 'Flour'], widths: [1.4, 0.85], depth: 0.75, height: 0.95, front: 0.45 },
  Crates: { designs: ['Apples', 'Roots'], widths: [1.4, 0.8], depth: 0.65, height: 1.05, front: 0.45 },
  'Bottle rack': { designs: ['Wine'], widths: [1.4, 0.95], depth: 0.4, height: 1.7, front: 0.5 },
  Ropes: { designs: ['On pegs'], widths: [1.1], depth: 0.6, height: 1.6, front: 0.45 },
  Firewood: { designs: ['Split logs'], widths: [1.6, 1.1], depth: 0.5, height: 1.1, front: 0.45 },
  // A clock tower's: the iron bed that its wheels stand on (docs/MACHINES.md).
  'Clock frame': { designs: ['Iron'], widths: [1.2], depth: 0.8, height: 2.45, front: 0.75 },
  // A library's.
  'Tall bookcase': { designs: ['Books', 'Books and scrolls'], widths: [2.1, 1.5, 1], depth: 0.38, height: 2.38, front: 0.5 },
  'Bookcase and ladder': { designs: ['Books'], widths: [2.1, 1.5], depth: 0.9, height: 2.38, front: 0.4 },
  'Reading table': { designs: ['Open books', 'Maps'], widths: [2.2, 1.7], depth: 1.6, height: 1.15, front: 0.35, isFree: true },
  // A stable's.
  Stalls: { designs: ['With hay'], widths: [2.6, 1.4], depth: 2.2, height: 1.85, front: 0.6 },
  'Tack rail': { designs: ['Saddles and bridles'], widths: [1.7, 1.1], depth: 0.6, height: 1.75, front: 0.5 },
  'Hay heap': { designs: ['With a fork'], widths: [1.7, 1.2], depth: 1, height: 1.5, front: 0.45 },
  'Water trough': { designs: ['Stone'], widths: [1.7, 1.2], depth: 0.6, height: 0.6, front: 0.5 },
  Cart: { designs: ['With hay', 'Empty'], widths: [1.45], depth: 2.9, height: 1.5, lower: { Empty: 1.2 }, front: 0.35, isFree: true },
  Straw: { designs: ['Strewn', 'Rushes'], widths: [2.4, 1.7], depth: 2.4, height: 0.03, front: 0, isFlat: true },
  // A poor house's (docs/FURNISHINGS.md, *A house's means*).
  'Straw bed': { designs: ['Patched'], widths: [1, 0.85], depth: 1.85, height: 0.52, front: 0.4, sides: 0.5, isOneSided: true },
  Bench: { designs: ['With a blanket', 'With a basket'], widths: [1.6, 1.1], depth: 0.42, height: 0.72, front: 0.45 },
  'Plain table': { designs: ['Laid for supper', 'Scratched for a game'], widths: [1.75], depth: 0.8, height: 0.85, front: 0.36, isFree: true },
  'Spinning wheel': { designs: ['With a stool'], widths: [1.35], depth: 0.5, height: 1.2, front: 0.4 },
  'Chained book': { designs: ['Open'], widths: [0.8], depth: 0.58, height: 1.32, front: 0.5 },
  Churns: { designs: ['Milk', 'Crocks'], widths: [1.4, 0.8], depth: 0.52, height: 1, front: 0.4 },
  // These hang on its walls.
  Brooms: { designs: ['On pegs'], widths: [1.2, 0.7], depth: 0.24, height: 1.9, front: 0.36, foot: 0.4 },
  Herbs: { designs: ['Onions and herbs'], widths: [1.3, 0.75], depth: 0.19, height: 2, front: 0.36, foot: 1.28 },
  Cloaks: { designs: ['On pegs'], widths: [1.3, 0.8], depth: 0.15, height: 1.9, front: 0.36, foot: 0.7 },
  Drawings: { designs: ['The house', 'The family'], widths: [1.1, 0.55], depth: 0.03, height: 1.8, front: 0.36, foot: 1.22 },
  // Whose own room it is (docs/UNDERGROUND.md, *A room of one's own*).
  'Lock shelf': { designs: ['Locks and a candle'], widths: [0.8, 0.6], depth: 0.2, height: 1.245, front: 0.4, foot: 0.75 },
  // A dungeon's.
  'Cell bench': { designs: ['On chains'], widths: [1.7, 1.25], depth: 0.6, height: 1, front: 0.4, foot: 0.275 },
  'Wall chain': { designs: ['With a tally', 'With a drawing'], widths: [0.8], depth: 0.07, height: 1.75, front: 0.4, foot: 0.78 },
  'Gaoler table': { designs: ['With supper'], widths: [1.5, 1.15], depth: 1, height: 0.96, front: 0.8 },
  'Key board': { designs: ['Three hooks'], widths: [0.7], depth: 0.09, height: 1.5, front: 0.4, foot: 1.34 },
  'Turned portrait': { designs: ['Its face to the wall'], widths: [0.75], depth: 0.06, height: 1.8, front: 0.4, foot: 0.85 },
} as const satisfies Record<string, Making>;

export type FurnitureKind = keyof typeof MAKINGS;
export const FURNITURE_KINDS = Object.keys(MAKINGS) as FurnitureKind[];
export const designsOf = (kind: FurnitureKind): readonly string[] => MAKINGS[kind].designs;
/** Whether it only lies on the floor, to be walked over. */
export const isFlat = (kind: FurnitureKind): boolean => !!(MAKINGS[kind] as Making).isFlat;
/** How high over the floor the lowest of it hangs, for what hangs on a wall. */
export const footOf = (kind: FurnitureKind): number => metres((MAKINGS[kind] as Making).foot ?? 0);
/** Whether it stands out on the floor. The rest stand with their backs to a wall. */
export const isFreeStanding = (kind: FurnitureKind): boolean => !!(MAKINGS[kind] as Making).isFree;

/** Whether candles burn on it. */
export const hasCandles = (kind: FurnitureKind, design: string): boolean => kind === 'Desk' || kind === 'Card table' || (kind === 'Console table' && design === 'Candlesticks') || kind === 'Reading table' || kind === 'Gaoler table' || kind === 'Plain table' || kind === 'Chained book' || kind === 'Lock shelf';
/** Whether a fire burns in it. */
export const hasFire = (kind: FurnitureKind): boolean => kind === 'Kitchen hearth';

/** Between two stalls, and at the end of each row of them, in metres. */
export const PARTITION = 0.08;
export const MANGER = { depth: 0.55, height: 0.8 };
/** How many stalls a row of a width has, in metres. */
export const stallsIn = (width: number): number => Math.round(width / 1.3);

export interface FurnitureFit extends Space { /** Floor to keep clear before it and beside it. */ front: number; sides: number; isOneSided: boolean }

export function heightOf(kind: FurnitureKind, design: string): number {
  const { height, lower }: Making = MAKINGS[kind];
  return metres(lower?.[design] ?? height);
}

/** The sizes a piece comes in, the largest first. */
export function sizesOf(kind: FurnitureKind, design: string): FurnitureFit[] {
  const { widths, depth, deeper, front, sides = 0, isOneSided = false }: Making = MAKINGS[kind];
  return widths.map((width) => ({ width: metres(width), depth: metres(deeper?.[design] ?? depth), height: heightOf(kind, design), front: metres(front), sides: metres(sides), isOneSided }));
}

const HAIR = 1e-6;
/** The largest that a space has room for, if any. The floor to keep clear is not part of the space asked about. */
export const fitFurniture = (kind: FurnitureKind, design: string, space: Space): FurnitureFit | undefined =>
  sizesOf(kind, design).find(({ width, depth, height }) => width <= space.width + HAIR && depth <= space.depth + HAIR && height <= space.height + HAIR);
