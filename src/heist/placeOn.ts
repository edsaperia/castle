// Where in the castle a thing stands to be taken, on a piece of its furniture: for the heist's names of places, and for the holes that Mouse sees it by.
import type { Furnishing, Model } from '../castle/furnish';
import { spotOn } from './loot';

/** Where a thing can stand on a piece, in the drawing's coordinates. */
export function placeOn({ piece: { at: [x, y, z], facing }, model }: { piece: Furnishing; model: Model }): { x: number; y: number; z: number } | undefined {
  const spot = spotOn(model);
  if (!spot) return undefined;
  const [px, py] = [x + Math.cos(facing) * spot.out - Math.sin(facing) * spot.left, y + Math.sin(facing) * spot.out + Math.cos(facing) * spot.left];
  return { x: px, y: z + spot.height, z: -py };
}
