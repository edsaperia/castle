import type { Rng } from '../rng';
import { positionOf, type Heightfield } from './heightfield';
import { createNoise, layered, smoothstep } from './noise';

/** The sea's surface. The land's own low ground lies about 15 above it. */
export const SEA_LEVEL = 0;
/** How deep the open sea gets. */
const SEA_DEPTH = 16;
/** How far towards the sea from the map's middle the castle's headland is. */
const SITE_OUT = 40;

/** Where a map's sea is. */
export interface Coast {
  /** The way out to sea: a direction of length 1. */
  seaward: { x: number; y: number };
  /** Where the castle's headland stands. */
  site: { x: number; y: number };
  /** Roughly how far a place lies out to sea from the shore, on the map or beyond it; negative on land. */
  offshore(x: number, y: number): number;
  /** The land's height with the sea let in: the land falls to the shore, here gently and there steeply. */
  letSeaIn(height: number, x: number, y: number): number;
}

/** Picks which way the sea lies, and draws a wandering shore that passes just behind the headland's middle. */
export function layOutCoast(rng: Rng): Coast {
  const angle = rng() * Math.PI * 2;
  const seaward = { x: Math.cos(angle), y: Math.sin(angle) };
  const aside = (rng() - 0.5) * 40;
  const site = { x: seaward.x * SITE_OUT - seaward.y * aside, y: seaward.y * SITE_OUT + seaward.x * aside };
  const [wander, cliffs] = [createNoise(rng), createNoise(rng)];
  const bays = (x: number, y: number) => 80 * layered(wander, x / 130, y / 130, 4);
  const baysAtSite = bays(site.x, site.y);
  const offshore = (x: number, y: number) =>
    (x - site.x) * seaward.x + (y - site.y) * seaward.y + bays(x, y) - baysAtSite + 6;
  return {
    seaward,
    site,
    offshore,
    letSeaIn(height, x, y) {
      const out = offshore(x, y);
      // How far inland the land begins to fall: from a cliff's few steps to a long, gentle shore.
      const fall = 8 + 60 * smoothstep(-0.25, 0.3, cliffs(x / 75, y / 75));
      return SEA_LEVEL + (height - SEA_LEVEL) * (1 - smoothstep(-fall, 4, out)) - SEA_DEPTH * smoothstep(-2, 60, out);
    },
  };
}

/** Waves wear the ground level near the sea's height: gentle shores become beaches, with shallows before them. */
export function layBeaches({ heights }: Heightfield): void {
  for (let i = 0; i < heights.length; i++) {
    const above = heights[i] - SEA_LEVEL;
    heights[i] = SEA_LEVEL + (above * Math.abs(above)) / (Math.abs(above) + 2);
  }
}

/** How much of a basin may be dug at a place: none near the sea or the map's edge, where its water would run out. */
export function basinRoom(field: Heightfield, coast: Coast, x: number, y: number): number {
  const fromEdge = positionOf(field, field.size - 1) - Math.max(Math.abs(x), Math.abs(y));
  return smoothstep(5, 30, fromEdge) * smoothstep(10, 35, -coast.offshore(x, y));
}

/** How much the land is raised at a place, so that its outermost strip tilts inwards and holds no water against the edge. */
export function edgeRise(field: Heightfield, coast: Coast, x: number, y: number): number {
  const fromEdge = positionOf(field, field.size - 1) - Math.max(Math.abs(x), Math.abs(y));
  return 7 * Math.max(0, 1 - fromEdge / 20) * smoothstep(0, 40, -coast.offshore(x, y));
}
