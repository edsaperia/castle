// The undersides of what is carried over open space, cell by cell: vaults and corbels, and the faces over their edges.
import type { Point } from '../grid/grid';
import type { Building } from './feature';
import { faceOver, heightOver, undersideOf, type Facet } from './greatVaults';
import { FLOOR, HALF_WALL } from './measures';
import { isBuilt, isRoom, pointKey, type PlanCell } from './storeys';

type Under = Pick<Building, 'storeys' | 'undersideAt' | 'outsideAt' | 'takeWall'>;

type Overlap = (corner: string, from: Point, to: Point, end: 1 | -1) => number;
const knownCorners = new WeakMap<readonly Facet[], Overlap>();

/**
 * How much further a face over the edge of a vault goes at a corner, for each unit it stands out from the edge, so that
 * it meets the next one. In a corner that goes in it is below 0. The edge runs with the vault on its left; `end` is 1 for the end of a side.
 */
function cornersOf({ storeys, undersideAt }: Under, facets: readonly Facet[], floor: number): Overlap {
  const known = knownCorners.get(facets);
  if (known) return known;
  const [starts, ends] = [new Map<string, number>(), new Map<string, number>()];
  for (const { id, sides } of storeys.cells.values()) {
    if (undersideAt(floor, id) !== facets) continue;
    for (const { from, to, beyond } of sides) {
      // Where a wall stands beside the vault there is no face, and the last one ends at it.
      if (undersideAt(floor, beyond) === facets || isBuilt(storeys.at(floor, beyond))) continue;
      const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
      starts.set(pointKey(from), angle);
      ends.set(pointKey(to), angle);
    }
  }
  const found = (corner: string, from: Point, to: Point, end: 1 | -1) => {
    const other = (end > 0 ? starts : ends).get(corner);
    if (other === undefined) return 0;
    const own = Math.atan2(to[1] - from[1], to[0] - from[0]);
    const turn = Math.atan2(Math.sin((other - own) * end), Math.cos((other - own) * end));
    return Math.abs(turn) < 2.5 ? Math.tan(turn / 2) : 0;
  };
  knownCorners.set(facets, found);
  return found;
}

/** A cell's share of a vault or a corbel over it, and the face over its open sides. */
export function buildUnderside(castle: Under, { id, centre, cell, sides }: PlanCell, floor: number, facets: readonly Facet[]) {
  const { storeys } = castle;
  const maker = castle.outsideAt(centre);
  undersideOf(maker, facets, centre, cell.outline);
  const corners = cornersOf(castle, facets, floor);
  for (const { from, to, beyond } of sides) {
    // Nothing hangs on the walls beside it, from where its arches spring.
    castle.takeWall({ from, to, low: Math.min(heightOver(facets, from), heightOver(facets, to)), high: floor * FLOOR });
    if (castle.undersideAt(floor, beyond) === facets) continue;
    // Under the outer half of the wall over it. A walk or a room that goes on beside it has an underside of its own.
    const over = storeys.at(floor + 1, beyond);
    const out = isBuilt(storeys.at(floor + 1, id)) && over !== 'solid' && !(isRoom(over) && over.floor === floor + 1) ? HALF_WALL : 0;
    // Over a gorge this is under the ground floor.
    for (let on = floor; on >= Math.min(1, floor) && !isBuilt(storeys.at(on, id)); on--) {
      // Under the ground floor, the banks are earth.
      if (isBuilt(storeys.at(on, beyond)) || on < 1 && !storeys.isOverChannel(beyond) && storeys.isInside(beyond)) continue;
      faceOver(maker, facets, from, to, on <= 1 ? -Infinity : (on - 1) * FLOOR, on * FLOOR, out, [corners(pointKey(from), from, to, -1), corners(pointKey(to), from, to, 1)].map((share) => share * out) as [number, number]);
    }
  }
}
