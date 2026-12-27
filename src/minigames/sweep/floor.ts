// The floor of the sweep as plain numbers: `far` along the way from the start, `side` to the right of its middle. Lanterns
// swing on long chains, and each throws a pool of light that goes to and fro. And a way through it, searched for moment by
// moment, so that there always is one.
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { DASH, FOX, LARGEST, NARROW, REST, ROWS, SWEEP } from './measures';

export interface On { readonly far: number; readonly side: number }
export interface Light extends On {
  /** How far it swings to each side of there, across the way or along it. */
  readonly swings: number;
  readonly isAlong: boolean;
  readonly every: number;
  readonly phase: number;
  readonly pool: number;
}
export interface Lanes { readonly round: Round; readonly half: number; readonly long: number; readonly lights: readonly Light[]; /** The middles of the dark strips between rows, from the start to the end. */ readonly strips: readonly number[] }

/** Where the middle of a pool is. */
export function poolAt({ far, side, swings, isAlong, every, phase }: Light, time: number): On {
  const by = swings * Math.sin((time / every + phase) * 2 * Math.PI);
  return isAlong ? { far: far + by, side } : { far, side: side + by };
}
/** How far a place is out of the nearest light: under 0 it is in it. */
export const darkness = (lights: readonly Light[], { far, side }: On, time: number, size = 1): number =>
  Math.min(Infinity, ...lights.map((light) => {
    const at = poolAt(light, time);
    return Math.hypot(at.far - far, at.side - side) - light.pool * size - FOX * 0.5;
  }));

export const lengthFor = (round: Round): number => ROWS.first + ROWS.apart * (SWEEP[round].rows - 1) + ROWS.after;

export function lanesFor(round: Round, seed: number, half: number): Lanes | undefined {
  const own = SWEEP[round];
  const long = lengthFor(round);
  const pool = Math.min(LARGEST, own.pool * half);
  // On a narrow floor two lights against each other, or a large one along the way, would leave nowhere to be.
  const isNarrow = half < NARROW;
  for (let turn = 0; turn < 5; turn++) {
    const rng = createRng((seed * 4391 + round * 61 + turn * 7907) ^ 0x4d2b);
    const every = () => own.every[0] + (own.every[1] - own.every[0]) * rng();
    const lights: Light[] = [];
    const rows = Array.from({ length: own.rows }, (_, i) => ROWS.first + ROWS.apart * i);
    rows.forEach((far, i) => {
      const base: Light = { far, side: 0, swings: half - metres(0.2), isAlong: false, every: every(), phase: rng(), pool };
      lights.push(base);
      // The second of a pair comes against the first, and is smaller, so that there is a gap between them as they part.
      if (!isNarrow && i >= own.rows - own.pairs) lights.push({ ...base, phase: base.phase + 0.5, pool: base.pool * 0.7 });
    });
    if (own.along && rows.length > 1) {
      const middle = (rows[0] + rows[rows.length - 1]) / 2;
      const side = (rng() < 0.5 ? -1 : 1) * half * 0.45;
      lights.push({ far: middle, side, swings: (rows[rows.length - 1] - rows[0]) / 2 + metres(0.6), isAlong: true, every: every() * 1.9, phase: rng(), pool: pool * (isNarrow ? 0.6 : 0.8) });
    }
    const strips = [0, ...rows.slice(1).map((far) => far - ROWS.apart / 2), long];
    const lanes: Lanes = { round, half, long, lights, strips };
    // From whatever moment it is begun.
    if ([0, 2.3, 5.1].every((from) => wayThrough(lanes, from) !== undefined)) return lanes;
  }
  return undefined;
}

export interface Step extends On { readonly leaves: number; readonly lands: number }
const MOMENT = 0.1;
const LONGEST = 14;
const SIDES = [-1, -0.5, 0, 0.5, 1];
/** A way through that stays dark by a paw's breadth all along: dashes from strip to strip, each at its moment. */
export function wayThrough({ lights, strips, half }: Lanes, from: number, start: On = { far: 0, side: 0 }, spare = metres(0.08)): Step[] | undefined {
  const wide = half - FOX;
  const spots: On[] = [start, ...strips.flatMap((far) => (far > start.far + metres(0.3) ? SIDES.map((k) => ({ far, side: k * wide })) : []))];
  const last = strips[strips.length - 1];
  const isDark = (at: On, time: number) => darkness(lights, at, time) > spare;
  interface Node { spot: number; at: number; before: Node | undefined; leaves: number }
  let front: Node[] = [{ spot: 0, at: from, before: undefined, leaves: from }];
  const seen = new Set<string>();
  for (let tick = 0; tick * MOMENT < LONGEST && front.length; tick++) {
    const now = from + tick * MOMENT;
    const next: Node[] = [];
    for (const node of front) {
      // Not landed yet.
      if (node.at > now + 1e-6) { next.push(node); continue; }
      if (!isDark(spots[node.spot], now)) continue;
      if (spots[node.spot].far >= last - 1e-6) {
        const steps: Step[] = [];
        for (let one: Node | undefined = node; one?.before; one = one.before) steps.unshift({ ...spots[one.spot], leaves: one.leaves, lands: one.at });
        return steps;
      }
      const key = `${node.spot} ${tick}`;
      if (seen.has(key)) continue;
      seen.add(key);
      next.push(node);
      const here = spots[node.spot];
      spots.forEach((there, i) => {
        const long = Math.hypot(there.far - here.far, there.side - here.side);
        if (there.far < here.far - 1e-6 || long < DASH.least || long > DASH.most) return;
        const takes = long / DASH.pace;
        for (let k = 1; k <= 6; k++) {
          const t = k / 6;
          if (!isDark({ far: here.far + (there.far - here.far) * t, side: here.side + (there.side - here.side) * t }, now + takes * t)) return;
        }
        next.push({ spot: i, at: Math.ceil((now + takes + REST - from) / MOMENT) * MOMENT + from, before: node, leaves: now });
      });
    }
    front = next;
  }
  return undefined;
}
