import { positionOf, type Heightfield } from './heightfield';
import { layered, type Noise } from './noise';

/** A mass of rock with a level top, steep sides, and on one side a **tail**: a ridge that runs down to the land. */
export interface Outcrop {
  x: number;
  y: number;
  /** The height of its top. */
  top: number;
  /** How far its top reaches from its middle, before the noise makes its edge ragged. */
  radius: number;
  /** About the height of the land it stands on. */
  foot: number;
  /** The rise over run of its sides. */
  steepness: number;
  tail: {
    /** The way it runs: a direction of length 1. */
    towards: { x: number; y: number };
    /** Half its width along the top. */
    halfWidth: number;
    /** How far it falls for each unit it runs. */
    fall: number;
  };
}

/** The sides are cut into ledges this far apart in height. */
const LEDGE = 6;
/** How far the noise can bring the edge in, and how far it can push it out, about. */
export const NOTCH = 5;
export const SPUR = 20;
/** How steeply a spur falls from the top to its own edge. */
const SPUR_SLOPE = 0.3;
/** The lowest part of the side, as a share of its height, is loose rock that lies less steeply, by this much. */
const SCREE = 0.35;
const SCREE_SLOPE = 0.45;

/** Raises the ground to the outcrop wherever the outcrop is the higher. */
export function raiseOutcrop(field: Heightfield, { x: cx, y: cy, top, foot, radius, steepness, tail }: Outcrop, noise: Noise): void {
  const { size, heights } = field;
  for (let row = 0; row < size; row++) {
    const y = positionOf(field, row);
    for (let column = 0; column < size; column++) {
      const x = positionOf(field, column);
      const [dx, dy] = [x - cx, y - cy];
      const along = dx * tail.towards.x + dy * tail.towards.y;
      const aside = Math.abs(dy * tail.towards.x - dx * tail.towards.y);
      const fromTop = Math.hypot(dx, dy) - radius;
      const crest = along > 0 ? top - tail.fall * Math.max(0, along - radius) : -Infinity;
      const fromCrest = aside - tail.halfWidth;
      const i = row * size + column;
      // Even with the most ragged edge, the rock would not reach above the ground here.
      if (Math.max(top - steepness * SCREE_SLOPE * (fromTop - SPUR), crest - steepness * SCREE_SLOPE * (fromCrest - SPUR)) <= heights[i]) continue;
      // Broad spurs that stand out, and finer notches cut in.
      const out = Math.min(SPUR, Math.max(-NOTCH, 34 * layered(noise, x / 46, y / 46, 2) + 9 * layered(noise, x / 15 + 40, y / 15, 3)));
      const side = (beyond: number) => {
        const steep = Math.max(0, beyond - out) * steepness;
        const cliff = (top - foot) * (1 - SCREE);
        const shoulder = Math.max(0, Math.min(beyond, out)) * SPUR_SLOPE;
        const drop = shoulder + (steep < cliff ? steep : cliff + (steep - cliff) * SCREE_SLOPE);
        // Half a plain slope and half a stair, for ledges that show without looking cut.
        const step = drop / LEDGE;
        const part = step - Math.floor(step);
        return (drop + (Math.floor(step) + Math.min(1, part * 2.5)) * LEDGE) / 2;
      };
      heights[i] = Math.max(heights[i], top - side(fromTop), crest - side(fromCrest));
    }
  }
}
