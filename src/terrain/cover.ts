import { drain, gatherFlow } from './drainage';
import type { Heightfield } from './heightfield';
import { smoothstep, type Noise } from './noise';

/** How much higher the snow starts for each 1 of rise over run: cliffs shed their snow and show rock. */
export const SNOW_RISE = 10;

/** How deep the snow is at each point, 0 (none) to 1. It starts at the snow line, and only above it. */
export function layOutSnow({ size, spacing, heights }: Heightfield, slope: Float32Array, snowLine: number, noise: Noise): Float32Array {
  const snow = new Float32Array(heights.length);
  for (let i = 0; i < snow.length; i++) {
    if (heights[i] <= snowLine) continue;
    const ragged = 5 * Math.abs(noise((i % size) * spacing * 0.06, Math.floor(i / size) * spacing * 0.06));
    snow[i] = smoothstep(0, 5, heights[i] - snowLine - SNOW_RISE * slope[i] - ragged);
  }
  return snow;
}

/** The mean of the values within about `reach` points, by two passes of a running mean each way. */
export function blur(values: Float32Array, size: number, reach: number): Float32Array {
  let from = values.slice();
  let to = new Float32Array(values.length);
  const pass = (step: number, line: number) => {
    for (let l = 0; l < size; l++) {
      const at = (k: number) => l * line + Math.min(size - 1, Math.max(0, k)) * step;
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += from[at(k)];
      for (let k = 0; k < size; k++) {
        to[at(k)] = sum / (2 * reach + 1);
        sum += from[at(k + reach + 1)] - from[at(k - reach)];
      }
    }
    [from, to] = [to, from];
  };
  for (let round = 0; round < 2; round++) {
    pass(1, size);
    pass(size, 1);
  }
  return from;
}

/** How damp the ground is, 0 to 1: high beside water, in valleys and where much land drains through. */
export function findMoisture(field: Heightfield, isWater: (i: number) => boolean): Float32Array {
  const { size, spacing, heights } = field;
  const { order, outlet } = drain(field);
  const flow = gatherFlow(order, outlet);
  const water = Float32Array.from(heights, (_, i) => (isWater(i) ? 1 : 0));
  const near = blur(water, size, Math.round(9 / spacing));
  const around = blur(heights, size, Math.round(14 / spacing));
  const moisture = new Float32Array(heights.length);
  for (let i = 0; i < moisture.length; i++) {
    const hollow = (around[i] - heights[i]) / 7;
    const gathered = Math.log2(flow[i]) / 26;
    moisture[i] = Math.min(1, Math.max(0, 0.32 + near[i] * 1.6 + hollow * 0.5 + gathered));
  }
  return blur(moisture, size, 1);
}
