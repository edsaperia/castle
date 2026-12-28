// The crooked hook the keys hang on: a bent wire as a line of points, flat, x to the right and y up from its middle. It
// goes from dip to dip, over a bend between each two, from his belt to its open end.
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { ACROSS, PAW } from './measures';

export interface Flat { readonly x: number; readonly y: number }
export interface Wire {
  readonly points: readonly Flat[];
  /** How far along each point is. */
  readonly along: readonly number[];
  readonly long: number;
  /** How far along each dip is, the first being where the ring begins. */
  readonly dips: readonly number[];
}

const STEP = metres(0.004);
/** Between two points of the hook, by way of a smooth line through all. */
const curve = (a: Flat, b: Flat, c: Flat, d: Flat, t: number): Flat => {
  const one = (p: number, q: number, r: number, s: number) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
  return { x: one(a.x, b.x, c.x, d.x), y: one(a.y, b.y, c.y, d.y) };
};

export function bentWire(round: Round, seed: number): Wire {
  const own = PAW[round];
  const rng = createRng((seed * 3301 + round * 97) ^ 0x2f1d);
  const legs = own.dips + 1;
  const wide = (ACROSS.to - ACROSS.from) / legs;
  const knots: Flat[] = [{ x: ACROSS.from - metres(0.06), y: metres(0.05) }];
  for (let i = 0; i < legs; i++) {
    const x = ACROSS.from + wide * i;
    const y = (rng() - 0.5) * metres(0.08);
    knots.push({ x, y });
    // Up, and leaning over to either side, so that the way round it goes back a little.
    const lean = own.leans * wide * (rng() < 0.5 ? -1 : 1) * (0.7 + 0.3 * rng());
    const rise = own.rises[0] + (own.rises[1] - own.rises[0]) * rng();
    knots.push({ x: x + wide * 0.5 + lean, y: y + rise });
  }
  // The open end, down from the last bend.
  const last = knots.at(-1)!;
  knots.push({ x: ACROSS.to, y: last.y - metres(0.07) }, { x: ACROSS.to + metres(0.05), y: last.y - metres(0.15) });
  const points: Flat[] = [];
  const at: number[] = [];
  for (let i = 0; i < knots.length - 1; i++) {
    const [a, b, c, d] = [knots[Math.max(0, i - 1)], knots[i], knots[i + 1], knots[Math.min(knots.length - 1, i + 2)]];
    at.push(points.length);
    const steps = Math.max(8, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) / STEP));
    for (let k = 0; k < steps; k++) points.push(curve(a, b, c, d, k / steps));
  }
  points.push(knots.at(-1)!);
  const along = [0];
  for (let i = 1; i < points.length; i++) along.push(along[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  // Each dip is the lowest place round about its knot.
  const dips = Array.from({ length: legs }, (_, i) => {
    let best = at[1 + 2 * i];
    for (let step = 1; step < 60; step++) for (const k of [at[1 + 2 * i] - step, at[1 + 2 * i] + step]) if (points[k] && points[k].y < points[best].y && Math.abs(points[k].x - knots[1 + 2 * i].x) < wide * 0.3) best = k;
    return along[best];
  });
  return { points, along, long: along.at(-1)!, dips };
}

/** The place so far along a wire, and the way it goes there. */
export function onWire({ points, along, long }: Wire, far: number): Flat & { readonly way: Flat } {
  const to = Math.min(long, Math.max(0, far));
  let [low, high] = [0, points.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (along[middle] <= to) low = middle;
    else high = middle;
  }
  const [a, b] = [points[low], points[high]];
  const step = along[high] - along[low] || 1;
  const k = (to - along[low]) / step;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, way: { x: (b.x - a.x) / step, y: (b.y - a.y) / step } };
}

/** The nearest place on a wire to a point, looking only so far to each side of where it was. */
export function nearestOn(wire: Wire, at: Flat, was: number, reach: number): { far: number; off: number } {
  let best = { far: was, off: Infinity };
  wire.points.forEach((point, i) => {
    if (Math.abs(wire.along[i] - was) > reach) return;
    const off = Math.hypot(point.x - at.x, point.y - at.y);
    if (off < best.off) best = { far: wire.along[i], off };
  });
  return best;
}
