import type { Heightfield } from './heightfield';

/** The eight neighbours of a point, as steps in column and row. */
export const NEIGHBOURS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const;

export interface Drainage {
  /** For each point, the height that water standing there would rise to before it ran out over the map's edge. */
  levels: Float32Array;
  /** Every point, each one after the point it drains through: from the outlets up. */
  order: Int32Array;
  /** The neighbour through which each point drains without ever going up; -1 on the map's edge. */
  outlet: Int32Array;
}

/**
 * Priority-flood (Barnes, Lehman and Mulla, 2014). It starts from the map's edge, where water runs away, and always
 * goes on from the lowest point reached so far. So each point is reached over the lowest pass there is, and its
 * water level is the higher of its own ground and that pass.
 */
export function drain({ size, heights }: Heightfield): Drainage {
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
    levels[point] = heights[point];
    push(point, heights[point]);
  };
  for (let i = 0; i < size; i++) {
    start(i);
    start(count - 1 - i);
    start(i * size);
    start(i * size + size - 1);
  }

  // Points inside a hollow all share the level that got them there, so they skip the heap.
  const hollow = new Int32Array(count);
  let hollowFrom = 0;
  let hollowTo = 0;
  let done = 0;
  while (heaped > 0 || hollowFrom < hollowTo) {
    const point = hollowFrom < hollowTo ? hollow[hollowFrom++] : pop();
    order[done++] = point;
    const column = point % size;
    const row = (point - column) / size;
    for (let n = 0; n < 8; n++) {
      const c = column + NEIGHBOURS[n][0];
      const r = row + NEIGHBOURS[n][1];
      if (c < 0 || r < 0 || c >= size || r >= size) continue;
      const next = r * size + c;
      if (reached[next]) continue;
      reached[next] = 1;
      outlet[next] = point;
      if (heights[next] <= levels[point]) {
        levels[next] = levels[point];
        hollow[hollowTo++] = next;
      } else {
        levels[next] = heights[next];
        push(next, heights[next]);
      }
    }
  }
  return { levels, order, outlet };
}

/** How many points drain through each point, itself included, when all water follows `towards`. */
export function gatherFlow(order: Int32Array, towards: Int32Array): Float32Array {
  const flow = new Float32Array(order.length).fill(1);
  for (let i = order.length - 1; i >= 0; i--) {
    const next = towards[order[i]];
    if (next >= 0) flow[next] += flow[order[i]];
  }
  return flow;
}
