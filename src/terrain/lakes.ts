import { drain, NEIGHBOURS } from './drainage';
import type { Heightfield } from './heightfield';

export interface Lake {
  /** The height of its surface, which is the height of the lowest ground around it. */
  level: number;
  /** How many of the heightfield's points are under it. */
  points: number;
}

export interface Lakes {
  lakes: Lake[];
  /** The index in `lakes` of the lake over each point; -1 on dry ground. */
  lakeOf: Int32Array;
}

/**
 * Fills every closed hollow to the level where it would spill. A hollow of fewer than `smallest` points is filled
 * with soil instead, in the heightfield itself, so that no hollow is left dry.
 */
export function findLakes(field: Heightfield, { smallest }: { smallest: number }): Lakes {
  const { size, heights } = field;
  const { levels } = drain(field);
  const lakes: Lake[] = [];
  const lakeOf = new Int32Array(size * size).fill(-1);
  const isUnder = (i: number) => heights[i] < levels[i];

  for (let first = 0; first < heights.length; first++) {
    if (lakeOf[first] >= 0 || !isUnder(first)) continue;
    const members = [first];
    lakeOf[first] = lakes.length;
    for (let m = 0; m < members.length; m++) {
      const column = members[m] % size;
      const row = (members[m] - column) / size;
      // Water never stands on the edge, so all eight neighbours exist. Neighbouring water is always at one level.
      for (const [dc, dr] of NEIGHBOURS) {
        const next = (row + dr) * size + column + dc;
        if (lakeOf[next] >= 0 || !isUnder(next)) continue;
        lakeOf[next] = lakes.length;
        members.push(next);
      }
    }
    if (members.length >= smallest) {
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
