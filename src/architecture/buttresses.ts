// Buttresses. Both kinds stand outside the wall they hold up, so they reach over their cell's edge.
import type { Point } from '../grid/grid';
import { archStops } from './arches';
import { prism, pyramid, upright, type Part, type UprightPoint } from './parts';
import { leftOf } from './plan';

export const BUTTRESS_WIDTH = 0.26;
/** How far a plain buttress stands out from the wall at its foot, and above its set-off. */
export const BUTTRESS_REACH = 0.45;
const UPPER_REACH = 0.28;
/** The pier of a flying buttress, out from the aisle's outer wall. */
export const FLYING_PIER_REACH = 0.4;
const FLYER_WIDTH = 0.16;

const outFrom = (p: Point, out: Point, d: number): Point => [p[0] + out[0] * d, p[1] + out[1] * d];

/** A stepped buttress against the outside of a wall at p, standing out in the unit direction `out`. */
export function buttress(p: Point, out: Point, base: number, height: number): Part {
  const [setOff, top] = [base + height * 0.5, base + height * 0.9];
  const profile: UprightPoint[] = [
    [0, base], [BUTTRESS_REACH, base], [BUTTRESS_REACH, setOff], [UPPER_REACH, setOff + 0.2],
    [UPPER_REACH, top - 0.25], [0, top],
  ];
  const half = BUTTRESS_WIDTH / 2;
  return { tone: 'dressing', geometry: upright(p, outFrom(p, out, BUTTRESS_REACH), profile, { near: -half, far: half }) };
}

/**
 * A flying buttress from the wall at p, over an aisle `span` wide, down to a pier beyond the aisle. `eaves` is the
 * height of the aisle's outer wall, and `head` where the flyer meets the high wall.
 */
export function flyingButtress(p: Point, out: Point, span: number, base: number, eaves: number, head: number): Part[] {
  const foot = eaves + 0.12 * (head - eaves);
  // The underside is a quarter ellipse, upright at the pier and level at the wall.
  const under = archStops(12).map((k): UprightPoint => [span * (1 - k), foot + (head - 0.3 - foot) * Math.sqrt(1 - (1 - k) ** 2)]);
  const profile: UprightPoint[] = [...under, [0, head], [span, foot + (head - foot) * 0.5]];
  const pier = (from: number, to: number, half: number): Point[] => {
    const side = leftOf(out);
    const at = (d: number, s: number): Point => [p[0] + out[0] * d + side[0] * s, p[1] + out[1] * d + side[1] * s];
    return [at(from, -half), at(to, -half), at(to, half), at(from, half)];
  };
  const half = BUTTRESS_WIDTH / 2;
  const top = foot + (head - foot) * 0.62;
  const middle = outFrom(p, out, span + FLYING_PIER_REACH / 2);
  return [
    { tone: 'dressing', geometry: upright(p, outFrom(p, out, span), profile, { near: -FLYER_WIDTH / 2, far: FLYER_WIDTH / 2 }) },
    { tone: 'dressing', geometry: prism(pier(span, span + FLYING_PIER_REACH, half), base, top) },
    { tone: 'dressing', geometry: pyramid(pier(span + 0.05, span + FLYING_PIER_REACH - 0.05, half - 0.03), top, [...middle, top + 0.7]) },
  ];
}
