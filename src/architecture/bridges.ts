// A high bridge between two towers, on one round arch.
import type { Point } from '../grid/grid';
import { archHeight, archStops } from './arches';
import { battlements } from './battlements';
import { upright, type Part, type UprightPoint } from './parts';
import { along, direction, distance, leftOf } from './plan';

/** The stone over the top of the arch, up to the deck. */
export const BRIDGE_CROWN = 0.3;

/**
 * From a to b, the right-hand ends of two facing edges of length `width`, with the walkway at `deck`. The arch springs
 * from the towers' walls, half the span below its top.
 */
export function highBridge(a: Point, b: Point, width: number, deck: number): Part[] {
  const span = distance(a, b);
  const springing = deck - BRIDGE_CROWN - span / 2;
  const half = archStops(16).map((k): UprightPoint => [(k * span) / 2, springing + archHeight((k * span) / 2, span / 2, span / 2)]);
  const under = [...half, ...half.slice(0, -1).reverse().map(([s, z]): UprightPoint => [span - s, z])];
  const left = leftOf(direction(a, b));
  const across = (p: Point): Point => [p[0] + left[0] * width, p[1] + left[1] * width];
  const deckOutline = [a, along(a, b, 1), across(b), across(a)];
  return [
    { tone: 'wall', geometry: upright(a, b, [...under, [span, deck], [0, deck]], { near: 0, far: width }) },
    ...battlements(deckOutline, deck, (edge) => edge === 0 || edge === 2),
  ];
}
