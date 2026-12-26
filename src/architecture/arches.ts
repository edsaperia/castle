// Arches, and the walls they are cut through.
import type { Point } from '../grid/grid';
import { FLOOR_HEIGHT, WALL_THICKNESS } from './measures';
import { mitresOf, upright, type Part, type UprightPoint } from './parts';
import { distance, edgesOf } from './plan';

export type ArchShape = 'round' | 'pointed';

/** How far each side of an arcade's arch stands from the end of its edge: half a pier. */
export const HALF_PIER = 0.17;

/** An arched opening in a wall. Heights are from the wall's base; a sill of 0 makes it a doorway. */
export interface Opening {
  /** The middle of the opening, as a fraction of the edge. */
  readonly at: number;
  readonly width: number;
  readonly sill: number;
  /** Where the arch starts to curve. */
  readonly springing: number;
  /** From the springing to the top of the arch. */
  readonly rise: number;
}

/**
 * The height of an arch above its springing, x in from one side. A rise of half the span is a semicircle; more is a
 * pointed arch of two arcs; less is half an ellipse.
 */
export function archHeight(x: number, halfSpan: number, rise: number): number {
  if (rise < halfSpan) return rise * Math.sqrt(Math.max(0, 1 - (1 - x / halfSpan) ** 2));
  const radius = (halfSpan ** 2 + rise ** 2) / (2 * halfSpan);
  return Math.sqrt(Math.max(0, radius ** 2 - (radius - x) ** 2));
}

/** From 0 to 1, closer together at the start, where an arch is steepest. */
export const archStops = (count: number) => Array.from({ length: count + 1 }, (_, i) => 1 - Math.cos((i / count) * (Math.PI / 2)));

export const ROUND_RISE = 1 / 2;
/** Two arcs, each centred on the other's foot: the plain pointed arch. */
export const POINTED_RISE = Math.sqrt(3) / 2;
const riseOf = (shape: ArchShape, width: number) => width * (shape === 'round' ? ROUND_RISE : POINTED_RISE);

/** An arcade's arch: as wide as its edge allows between half piers. */
export function arcadeOpening(edge: number, shape: ArchShape, springing = 0.36 * FLOOR_HEIGHT): Opening {
  const width = edge - 2 * HALF_PIER;
  // On the longer edge a plain pointed arch would come within a hand of the floor above, so it is held down a little.
  const headroom = FLOOR_HEIGHT * 0.86 - springing;
  return { at: 1 / 2, width, sill: 0, springing, rise: Math.min(riseOf(shape, width), Math.max(headroom, width / 2)) };
}

/** A doorway: 0.6 wide on an edge of 1, and 1 wide on the longer edge. */
export function doorway(edge: number, shape: ArchShape): Opening {
  const width = edge < 1.5 ? 0.6 : 1;
  return { at: 1 / 2, width, sill: 0, springing: 0.4 * FLOOR_HEIGHT, rise: riseOf(shape, width) };
}

/** A tall narrow pointed window. */
export function lancet(width: number, sill: number, top: number, at = 1 / 2): Opening {
  const rise = Math.min(width * 1.2, top - sill);
  return { at, width, sill, springing: top - rise, rise };
}

/** The curve of an opening's arch from its left springing to its right. */
function archCurve(centre: number, { width, springing, rise }: Opening, base: number): UprightPoint[] {
  const half = width / 2;
  const side = archStops(9).map((k): [number, number] => [k * half, base + springing + archHeight(k * half, half, rise)]);
  return [
    ...side.map(([x, z]): UprightPoint => [centre - half + x, z]),
    ...side.slice(0, -1).reverse().map(([x, z]): UprightPoint => [centre + half - x, z]),
  ];
}

/** A wall from a to b, standing to the left of the line, with its openings. */
export function archedWall(
  a: Point, b: Point,
  { base, height, openings = [], thickness = WALL_THICKNESS, mitres }: {
    base: number; height: number; openings?: readonly Opening[]; thickness?: number; mitres?: [number, number];
  },
): Part {
  const length = distance(a, b);
  const outline: UprightPoint[] = [[0, base]];
  const holes: UprightPoint[][] = [];
  for (const opening of [...openings].sort((p, q) => p.at - q.at)) {
    const centre = opening.at * length;
    const [left, right] = [centre - opening.width / 2, centre + opening.width / 2];
    const curve = archCurve(centre, opening, base);
    const loop: UprightPoint[] = [[left, base + opening.sill], ...curve, [right, base + opening.sill]];
    if (opening.sill > 0) holes.push(loop);
    else outline.push(...loop);
  }
  outline.push([length, base], [length, base + height], [0, base + height]);
  return { tone: 'wall', geometry: upright(a, b, outline, { near: 0, far: thickness, mitres }, holes) };
}

/** Walls on the chosen edges of an outline, standing inside it. `wallOn` gives an edge's openings, or null for no wall. */
export function cellWalls(
  outline: readonly Point[], base: number, height: number,
  wallOn: (edge: number, length: number) => readonly Opening[] | null, thickness = WALL_THICKNESS,
): Part[] {
  const edges = edgesOf(outline);
  const openings = edges.map(({ length }, i) => wallOn(i, length));
  const walled = openings.map((each) => each !== null);
  return edges.flatMap(({ from, to }, i) => {
    const holes = openings[i];
    return holes ? [archedWall(from, to, { base, height, openings: holes, thickness, mitres: mitresOf(outline, walled, i) })] : [];
  });
}
