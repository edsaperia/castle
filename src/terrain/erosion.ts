import type { Rng } from '../rng';
import { drain, gatherFlow, neighbourSteps } from './drainage';
import type { Heightfield } from './heightfield';

/**
 * For each point, a lower neighbour for its water to run to: among the lower ones, by chance, the steeper the
 * likelier. The chance keeps valleys from running dead straight along the eight directions of the points.
 * In a hollow, the way out.
 */
function chooseWaysDown(size: number, levels: Float32Array, outlet: Int32Array, rng: Rng): Int32Array {
  const ways = outlet.slice();
  const steps = neighbourSteps(size);
  for (let row = 1; row < size - 1; row++) {
    for (let column = 1; column < size - 1; column++) {
      const i = row * size + column;
      let best = 0;
      for (let n = 0; n < 8; n++) {
        const next = i + steps[n];
        const drop = (levels[i] - levels[next]) * (n < 4 ? 1 : Math.SQRT1_2);
        if (drop <= 0) continue;
        const score = drop * (0.6 + 0.8 * rng());
        if (score > best) {
          best = score;
          ways[i] = next;
        }
      }
    }
  }
  return ways;
}

/** The share of a hollow's depth that fills with soil in each round. */
const SETTLING = 0.45;

/**
 * Running water (the stream power law): each point is cut down towards the one its water runs to, faster the more
 * water comes through. A few rounds turn noise into branching valleys between ridges. Each round takes one sweep
 * from the outlets up, which stays steady at any strength (Braun and Willett, 2013). What the water cuts away settles
 * in the hollows on its way, which is what gives the valleys their floors.
 */
export function erodeByWater(field: Heightfield, rounds: number, strength: number, rng: Rng): void {
  const { size, spacing, heights, seaLevel = -Infinity } = field;
  for (let round = 0; round < rounds; round++) {
    const { levels, order, outlet } = drain(field);
    const ways = chooseWaysDown(size, levels, outlet, rng);
    // Sorted from low to high, every point comes after the one its water runs to.
    const flow = gatherFlow(order, ways);
    for (const i of order) {
      const next = ways[i];
      // Rivers neither fill the sea nor cut its floor.
      if (levels[i] <= seaLevel) continue;
      if (heights[i] < levels[i]) heights[i] += (levels[i] - heights[i]) * SETTLING;
      if (next < 0) continue;
      const base = Math.max(heights[next], seaLevel);
      if (base >= heights[i]) continue;
      const cut = (strength * Math.sqrt(flow[i])) / spacing;
      heights[i] = (heights[i] + cut * base) / (1 + cut);
    }
  }
}

/** Crumbling (thermal erosion): ground steeper than `steepest`, in rise over run, slides down to its lowest neighbour. */
export function crumble(field: Heightfield, rounds: number, steepest: number): void {
  const { size, spacing, heights } = field;
  const steps = neighbourSteps(size);
  for (let round = 0; round < rounds; round++) {
    for (let row = 1; row < size - 1; row++) {
      for (let column = 1; column < size - 1; column++) {
        const i = row * size + column;
        let most = 0;
        let to = -1;
        for (let n = 0; n < 8; n++) {
          const next = i + steps[n];
          const excess = heights[i] - heights[next] - steepest * spacing * (n < 4 ? 1 : Math.SQRT2);
          if (excess > most) {
            most = excess;
            to = next;
          }
        }
        if (to < 0) continue;
        heights[i] -= most * 0.4;
        heights[to] += most * 0.4;
      }
    }
  }
}

/** Erosion leaves the map's outermost points standing: brings each down to the ground just inside it. */
export function trimEdges({ size, heights }: Heightfield): void {
  const last = size - 1;
  const inside = (v: number) => Math.min(last - 1, Math.max(1, v));
  for (let k = 0; k < size; k++) {
    for (const [column, row] of [[k, 0], [k, last], [0, k], [last, k]]) {
      const i = row * size + column;
      heights[i] = Math.min(heights[i], heights[inside(row) * size + inside(column)]);
    }
  }
}
