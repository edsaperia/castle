import { drain } from './drainage';
import { positionOf, type Heightfield } from './heightfield';
import { smoothstep } from './noise';

/** The flat ground the castle will stand on: a disc. */
export interface CastleSite {
  x: number;
  y: number;
  radius: number;
  /** The mean height of its ground. */
  height: number;
  /** Its highest ground less its lowest. */
  relief: number;
}

export const SITE_RADIUS = 24;
/** The site's middle is never further than this from the map's. */
const FURTHEST = 60;
/** How far the levelled ground takes to run out into the land around. */
const APRON = 26;
/** What is left of the land's own bumps on the site. */
const BUMPS = 0.06;
const TALLEST_BUMP = 0.45;

/** Calls `visit` with every point within `radius` of a place, or one in each `step` × `step`, and its distance from there. */
function forDisc(field: Heightfield, x: number, y: number, radius: number, visit: (i: number, distance: number) => void, step = 1) {
  const { size, spacing } = field;
  const first = (v: number) => Math.max(0, Math.ceil((v - radius) / spacing + (size - 1) / 2));
  const last = (v: number) => Math.min(size - 1, Math.floor((v + radius) / spacing + (size - 1) / 2));
  for (let row = first(y); row <= last(y); row += step) {
    for (let column = first(x); column <= last(x); column += step) {
      const distance = Math.hypot(positionOf(field, column) - x, positionOf(field, row) - y);
      if (distance <= radius) visit(row * size + column, distance);
    }
  }
}

/** Finds the best place near the middle, levels it, and says where it is and how flat it came out. */
export function makeCastleSite(field: Heightfield): CastleSite {
  const { heights } = field;
  const { levels } = drain(field);

  // The best place stands above the land around it, is fairly level already, and is near the middle.
  let best = { x: 0, y: 0, score: -Infinity };
  for (let y = -FURTHEST; y <= FURTHEST; y += 6) {
    for (let x = -FURTHEST; x <= FURTHEST; x += 6) {
      const away = Math.hypot(x, y);
      if (away > FURTHEST) continue;
      let [sum, squares, count, aroundSum, aroundCount] = [0, 0, 0, 0, 0];
      forDisc(field, x, y, SITE_RADIUS * 2.2, (i, distance) => {
        const height = levels[i];
        if (distance <= SITE_RADIUS) {
          sum += height;
          squares += height * height;
          count++;
        } else {
          aroundSum += height;
          aroundCount++;
        }
      }, 3);
      const mean = sum / count;
      const roughness = Math.sqrt(Math.max(0, squares / count - mean * mean));
      const score = (mean - aroundSum / aroundCount) * 1.2 - roughness - away * 0.05;
      if (score > best.score) best = { x, y, score };
    }
  }

  const { x, y } = best;
  let [sum, count, highestWater] = [0, 0, -Infinity];
  forDisc(field, x, y, SITE_RADIUS, (i) => {
    sum += heights[i];
    count++;
    if (levels[i] > heights[i]) highestWater = Math.max(highestWater, levels[i]);
  });
  const mean = sum / count;
  // A little above the land's own height, and always above any water that stood here. Raising ground no higher than
  // this can't make water stand higher than this, so the site stays dry.
  const target = Math.max(mean + 3, highestWater + 2);
  forDisc(field, x, y, SITE_RADIUS + APRON, (i, distance) => {
    const bump = Math.min(TALLEST_BUMP, Math.max(-TALLEST_BUMP, (heights[i] - mean) * BUMPS));
    const own = smoothstep(SITE_RADIUS + 1, SITE_RADIUS + APRON, distance);
    heights[i] = (target + bump) * (1 - own) + heights[i] * own;
  });
  // The bumps can leave shallow hollows, which would hold puddles: fill them with soil.
  const { levels: levelled } = drain(field);
  forDisc(field, x, y, SITE_RADIUS + 2, (i) => { heights[i] = levelled[i]; });
  return { x, y, radius: SITE_RADIUS, ...measureSite(field, x, y) };
}

/** The mean height and the relief of the site's ground as it is now. */
export function measureSite(field: Heightfield, x: number, y: number): { height: number; relief: number } {
  let [sum, count, lowest, highest] = [0, 0, Infinity, -Infinity];
  forDisc(field, x, y, SITE_RADIUS, (i) => {
    const height = field.heights[i];
    sum += height;
    count++;
    lowest = Math.min(lowest, height);
    highest = Math.max(highest, height);
  });
  return { height: sum / count, relief: highest - lowest };
}
