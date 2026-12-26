import { drain, NEIGHBOURS } from './drainage';
import type { Heightfield } from './heightfield';

export interface Lake {
  /** The height of its surface, which is the height of the lowest ground around it. */
  level: number;
  /** How many of the heightfield's points are under it. */
  points: number;
  /** Set on the sea, which is kept among the lakes, once: it is flat water too, but it reaches the map's edge. */
  isSea?: true;
}

export interface Lakes {
  lakes: Lake[];
  /** The index in `lakes` of the lake over each point; -1 on dry ground. */
  lakeOf: Int32Array;
}

/**
 * Fills every closed hollow to the level where it would spill. A hollow of fewer than `smallest` points is filled
 * with soil instead, in the heightfield itself, so that no hollow is left dry; so is a hollow inland that reaches the
 * edge of a map with a sea, as there is no telling where its water would stop.
 */
export function findLakes(field: Heightfield, { smallest }: { smallest: number }): Lakes {
  const { size, heights, seaLevel = -Infinity } = field;
  const { levels } = drain(field);
  const lakes: Lake[] = [];
  const lakeOf = new Int32Array(size * size).fill(-1);
  const isUnder = (i: number) => heights[i] < levels[i];

  for (let first = 0; first < heights.length; first++) {
    if (lakeOf[first] >= 0 || !isUnder(first)) continue;
    const isSea = levels[first] <= seaLevel;
    // The sea can come in at several places, and is one sea all the same.
    const seaAt = isSea ? lakes.findIndex((lake) => lake.isSea) : -1;
    const at = seaAt >= 0 ? seaAt : lakes.length;
    let reachesEdge = false;
    const members = [first];
    lakeOf[first] = at;
    for (let m = 0; m < members.length; m++) {
      const column = members[m] % size;
      const row = (members[m] - column) / size;
      // Neighbouring water is always at one level.
      for (const [dc, dr] of NEIGHBOURS) {
        const [c, r] = [column + dc, row + dr];
        if (c < 0 || r < 0 || c >= size || r >= size) {
          reachesEdge = true;
          continue;
        }
        const next = r * size + c;
        if (lakeOf[next] >= 0 || !isUnder(next)) continue;
        lakeOf[next] = at;
        members.push(next);
      }
    }
    if (seaAt >= 0) {
      lakes[seaAt].points += members.length;
    } else if (isSea) {
      lakes.push({ level: seaLevel, points: members.length, isSea: true });
    } else if (members.length >= smallest && !reachesEdge) {
      lakes.push({ level: levels[first], points: members.length });
    } else {
      for (const member of members) {
        lakeOf[member] = -1;
        heights[member] = levels[member];
      }
    }
  }
  return { lakes, lakeOf };
}
