import type { Heightfield } from './heightfield';

/** The eight neighbours of a point, as steps in column and row. */
export const NEIGHBOURS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const;

/** The same as steps in the number of a point, for points that are not on the map's edge. */
export const neighbourSteps = (size: number) => Int32Array.from(NEIGHBOURS, ([column, row]) => row * size + column);

export interface Drainage {
  /**
   * For each point, the height that water standing there would rise to before it ran out: over the map's edge, or into
   * the sea if there is one. Under the sea, the sea's own level.
   */
  levels: Float32Array;
  /** Every point, each one after the point it drains through: from the outlets up. */
  order: Int32Array;
  /** The neighbour through which each point drains without ever going up; -1 on the outlets themselves. */
  outlet: Int32Array;
}

/**
 * Priority-flood (Barnes, Lehman and Mulla, 2014). It starts from the map's edge, where water runs away (or, with a sea, from the points of the edge that are under it), and always
 * goes on from the lowest point reached so far. So each point is reached over the lowest pass there is, and its
 * water level is the higher of its own ground and that pass.
 */
export function drain({ size, heights, seaLevel = -Infinity }: Heightfield): Drainage {
  const count = size * size;
  const levels = new Float32Array(count);
  const order = new Int32Array(count);
  const outlet = new Int32Array(count).fill(-1);
  const reached = new Uint8Array(count);

  // A binary heap of points, the lowest level on top.
  const heap = new Int32Array(count);
  const keys = new Float32Array(count);
  let heaped = 0;
  const push = (point: number, key: number) => {
    let at = heaped++;
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (keys[parent] <= key) break;
      heap[at] = heap[parent];
      keys[at] = keys[parent];
      at = parent;
    }
    heap[at] = point;
    keys[at] = key;
  };
  const pop = () => {
    const top = heap[0];
    const point = heap[--heaped];
    const key = keys[heaped];
    let at = 0;
    for (;;) {
      let child = at * 2 + 1;
      if (child >= heaped) break;
      if (child + 1 < heaped && keys[child + 1] < keys[child]) child++;
      if (keys[child] >= key) break;
      heap[at] = heap[child];
      keys[at] = keys[child];
      at = child;
    }
    heap[at] = point;
    keys[at] = key;
    return top;
  };

  const start = (point: number) => {
    if (reached[point]) return;
    reached[point] = 1;
    levels[point] = Math.max(heights[point], seaLevel);
    push(point, levels[point]);
  };
  const edge = Array.from({ length: size }, (_, i) => [i, count - 1 - i, i * size, i * size + size - 1]).flat();
  const underSea = edge.filter((point) => heights[point] < seaLevel);
  for (const point of underSea.length > 0 ? underSea : edge) start(point);

  // Points inside a hollow all share the level that got them there, so they skip the heap.
  const hollow = new Int32Array(count);
  let hollowFrom = 0;
  let hollowTo = 0;
  let done = 0;
  const visit = (next: number, point: number) => {
    if (reached[next]) return;
    reached[next] = 1;
    outlet[next] = point;
    if (heights[next] <= levels[point]) {
      levels[next] = levels[point];
      hollow[hollowTo++] = next;
    } else {
      levels[next] = heights[next];
      push(next, heights[next]);
    }
  };
  const steps = neighbourSteps(size);
  const last = size - 1;
  while (heaped > 0 || hollowFrom < hollowTo) {
    const point = hollowFrom < hollowTo ? hollow[hollowFrom++] : pop();
    order[done++] = point;
    const column = point % size;
    const row = (point - column) / size;
    if (column > 0 && row > 0 && column < last && row < last) {
      for (let n = 0; n < 8; n++) visit(point + steps[n], point);
      continue;
    }
    for (let n = 0; n < 8; n++) {
      const c = column + NEIGHBOURS[n][0];
      const r = row + NEIGHBOURS[n][1];
      if (c >= 0 && r >= 0 && c <= last && r <= last) visit(r * size + c, point);
    }
  }
  return { levels, order, outlet };
}

/**
 * How many points drain through each point, itself included, when all water follows `towards`. `flow` can say how much
 * each point gives, where that is not 1.
 */
export function gatherFlow(order: Int32Array, towards: Int32Array, flow = new Float32Array(order.length).fill(1)): Float32Array {
  for (let i = order.length - 1; i >= 0; i--) {
    const next = towards[order[i]];
    if (next >= 0) flow[next] += flow[order[i]];
  }
  return flow;
}
