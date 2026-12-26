// Battlements along the edges of cells, and the wall-walk behind them.
import type { Point } from '../grid/grid';
import { mitresOf, prism, upright, type Part, type UprightPoint } from './parts';
import { edgesOf, insetOutline } from './plan';

export const PARAPET_THICKNESS = 0.1;
export const CRENEL_SILL = 0.3;
export const MERLON_TOP = 0.65;
export const WALK_WIDTH = 0.4;
/** How much of each repeat is crenel (the gap); the rest is merlon (the upright). */
const CRENEL_SHARE = 0.4;
const TARGET_REPEAT = 0.55;

/**
 * The crenels of an edge, as [start, end] along it. The edge is a whole number of repeats, each a crenel between two
 * half merlons, so a merlon always turns the corner: 2 repeats of 0.5 on an edge of 1, 3 of 0.569 on the longer edge.
 */
export function crenels(edge: number): [number, number][] {
  const count = Math.max(1, Math.round(edge / TARGET_REPEAT));
  const repeat = edge / count;
  const half = (repeat * CRENEL_SHARE) / 2;
  return Array.from({ length: count }, (_, i) => [(i + 0.5) * repeat - half, (i + 0.5) * repeat + half]);
}

export function battlements(outline: readonly Point[], base: number, on: (edge: number) => boolean = () => true): Part[] {
  const edges = edgesOf(outline);
  const walled = edges.map((_, i) => on(i));
  return edges.flatMap(({ from, to, length }, i): Part[] => {
    if (!walled[i]) return [];
    const [sill, top] = [base + CRENEL_SILL, base + MERLON_TOP];
    const notches = crenels(length).reverse().flatMap(([start, end]): UprightPoint[] => [[end, top], [end, sill], [start, sill], [start, top]]);
    const profile: UprightPoint[] = [[0, base], [length, base], [length, top], ...notches, [0, top]];
    return [{ tone: 'wall', geometry: upright(from, to, profile, { near: 0, far: PARAPET_THICKNESS, mitres: mitresOf(outline, walled, i) }) }];
  });
}

/** A walk round the inside of a parapet, its surface at `level`, with the roof inside it left open. */
export function wallWalk(outline: readonly Point[], level: number): Part {
  const [outside, inside] = [0, PARAPET_THICKNESS + WALK_WIDTH].map((amount) => insetOutline(outline, amount));
  return { tone: 'floor', geometry: prism(outside, level - 0.12, level, [inside]) };
}
