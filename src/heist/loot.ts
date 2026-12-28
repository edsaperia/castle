// What there is to take in a heist: a prize for each sort of room, worth more the deeper the round that asks for it, and
// where on a piece of furniture it stands. The worths and weights are for the offer between rounds, and to be tuned.
import type { Furnishing, Model } from '../castle/furnish';
import type { ThingKind } from '../play/carry';

export interface Loot {
  /** What the words call it. */
  name: string;
  /** What it is worth on the tavern's table, the crown being 200. */
  worth: number;
  /** In kilograms: what is heavy may have to be dropped. */
  weight: number;
}

export const LOOT: Partial<Record<ThingKind, Loot>> = {
  // The first round's, near the outside.
  'Silver ewer': { name: 'silver jug', worth: 10, weight: 1.5 },
  'Salt cellar': { name: 'golden salt cellar', worth: 15, weight: 1 },
  // The second's.
  Reliquary: { name: 'reliquary', worth: 35, weight: 3 },
  'Jewelled book': { name: 'jewelled book', worth: 30, weight: 2.5 },
  'Golden king': { name: 'golden chess king', worth: 25, weight: 0.8 },
  // The third's.
  Astrolabe: { name: 'astrolabe', worth: 60, weight: 1.5 },
  'Scent bottle': { name: 'scent bottle', worth: 45, weight: 0.3 },
  'Jewel casket': { name: 'jewel casket', worth: 80, weight: 4 },
  Crown: { name: 'crown', worth: 200, weight: 2 },
  // A set's pieces, each worth a little, all of them more (sets.ts).
  'Gold candlestick': { name: 'gold candlestick', worth: 15, weight: 2 },
};

/** A bare place on top of a piece: how far to its left as it faces out, how far out from its back, or along it from its middle, and how high. */
interface Spot { left: number; out: number; height: number }

/**
 * The places, found by letting rays fall on each piece as it is made (`test/loot.test.ts` does so again): flat, empty, and
 * mostly nearer its front than its back. A washstand has none, for what is flat there is water. The same at each of a piece's widths, unless they are given.
 */
const SPOTS: Record<string, Spot | ((width: number) => Spot)> = {
  // Between what is in the middle of the table, a dish or a candle, and the next.
  'Trestle table': { left: 0, out: -0.15, height: 0.382 },
  Altar: { left: -0.22, out: 0.3, height: 0.5 },
  'Work table Bread and dough': { left: 0.08, out: 0.12, height: 0.42 },
  'Work table Vegetables': { left: 0, out: 0.1, height: 0.42 },
  'Reading table Open books': (width) => ({ left: width > 1 ? -0.02 : -0.2, out: 0.52, height: 0.382 }),
  'Reading table Maps': { left: -0.04, out: 0.52, height: 0.384 },
  'Desk Books and candles': { left: 0, out: 0.22, height: 0.389 },
  'Desk Papers': { left: 0, out: 0.22, height: 0.389 },
  'Desk A small globe': { left: 0, out: 0.22, height: 0.389 },
  'Chess table Set out': { left: 0, out: 0.22, height: 0.368 },
  'Chess table A game begun': { left: 0, out: 0.22, height: 0.368 },
  'Vanity Round mirror': { left: 0, out: 0.12, height: 0.377 },
  'Vanity Arched mirror': { left: 0, out: 0.12, height: 0.377 },
  'Chest Carved': { left: 0, out: 0.16, height: 0.31 },
  'Console table Candlesticks': { left: -0.12, out: 0.14, height: 0.41 },
  'Console table A vase': { left: 0.16, out: 0.12, height: 0.41 },
};

/** Where on a piece a thing can stand, if anywhere. */
export function spotOn({ kind, width, furniture }: Pick<Model, 'kind' | 'width' | 'furniture'>): Spot | undefined {
  const spot = SPOTS[furniture ? `${kind} ${furniture.design}` : kind];
  return typeof spot === 'function' ? spot(width) : spot;
}
/** Where a thing can stand on a piece, in the drawing's coordinates. */
export function placeOn({ piece: { at: [x, y, z], facing }, model }: { piece: Furnishing; model: Model }): { x: number; y: number; z: number } | undefined {
  const spot = spotOn(model);
  if (!spot) return undefined;
  const [px, py] = [x + Math.cos(facing) * spot.out - Math.sin(facing) * spot.left, y + Math.sin(facing) * spot.out + Math.cos(facing) * spot.left];
  return { x: px, y: z + spot.height, z: -py };
}
export const PLACES_FOR_LOOT = Object.keys(SPOTS);
