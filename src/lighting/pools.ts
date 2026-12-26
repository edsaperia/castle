import { along, cross, dot, minus, placeInShaft, pointInShaft, type PlaceInShaft, type Point, type Shaft, type WindowPane } from './shaft';

/** A flat side of a room that light can land on: a convex outline, anticlockwise as seen from the room. */
export interface Side { outline: readonly Point[]; /** The way it faces, into the room. Length 1. */ facing: Point }

/** The patch of window light on one side of a room. */
export interface Pool {
  side: Side;
  /** Its corners, in order round it, each with the place in the shaft that lights it. */
  corners: (PlaceInShaft & { point: Point })[];
  /** How squarely the light falls: 1 straight on, near 0 when it only grazes. */
  squareness: number;
}

export function sideOf(outline: readonly Point[]): Side {
  const normal = cross(minus(outline[1], outline[0]), minus(outline[2], outline[1]));
  const length = Math.sqrt(dot(normal, normal));
  return { outline, facing: { x: normal.x / length, y: normal.y / length, z: normal.z / length } };
}

/**
 * The floor and then the walls of a room with a convex plan, given anticlockwise from above; one wall for each edge.
 * No light from the sky ever lands on a ceiling.
 */
export function roomSides(plan: readonly { x: number; y: number }[], floor: number, ceiling: number): Side[] {
  const walls = plan.map((a, i) => {
    const b = plan[(i + 1) % plan.length];
    return sideOf([{ ...b, z: floor }, { ...a, z: floor }, { ...a, z: ceiling }, { ...b, z: ceiling }]);
  });
  return [sideOf(plan.map((p) => ({ ...p, z: floor }))), ...walls];
}

/** The part of a convex outline on the inner side of a flat cut, `depthOf` being how far inside a point is. */
function cutOutline(outline: readonly Point[], depthOf: (point: Point) => number): Point[] {
  return outline.flatMap((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const [from, to] = [depthOf(a), depthOf(b)];
    const kept = from >= 0 ? [a] : [];
    return from * to < 0 ? [...kept, along(a, minus(b, a), from / (from - to))] : kept;
  });
}

/** Where a shaft lands. The sides must be those of one convex room, so that none stands in another's light. */
export function poolsOf(pane: WindowPane, shaft: Shaft, sides: readonly Side[]): Pool[] {
  const { left, right, bottom, top } = shaft.open;
  // Clockwise as seen from the room, and so anticlockwise where the light lands, as the sides are.
  const glass = [[left, bottom], [left, top], [right, top], [right, bottom]].map(([across, up]) => pointInShaft(pane, shaft, { across, up, along: 0 }));
  return sides.flatMap((side) => {
    const squareness = -dot(shaft.travel, side.facing);
    if (squareness <= 1e-6) return [];
    let outline = glass.map((corner) => along(corner, shaft.travel, dot(minus(corner, side.outline[0]), side.facing) / squareness));
    side.outline.forEach((a, i) => {
      const edge = minus(side.outline[(i + 1) % side.outline.length], a);
      const inside = cross(side.facing, edge);
      outline = cutOutline(outline, (point) => dot(minus(point, a), inside));
    });
    if (outline.length < 3) return [];
    return [{ side, squareness, corners: outline.map((point) => ({ point, ...placeInShaft(pane, shaft, point) })) }];
  });
}

/** How far a shaft goes before the last of it has landed; `reach` if it lands nowhere. */
export const shaftLength = (pools: readonly Pool[], reach: number): number =>
  pools.length ? Math.max(...pools.flatMap(({ corners }) => corners.map((corner) => corner.along))) : reach;
