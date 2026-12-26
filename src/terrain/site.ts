import type { Channel } from './channel';
import { SEA_LEVEL, type Coast } from './coast';
import { drain } from './drainage';
import { heightAt, positionOf, valueAt, type Heightfield } from './heightfield';
import { smoothstep, type Noise } from './noise';
import { NOTCH, raiseOutcrop, SPUR, type Outcrop } from './outcrop';

/** The flat ground the castle will stand on: a disc. */
export interface CastleSite {
  x: number;
  y: number;
  radius: number;
  /** The mean height of its ground, but for its channel. */
  height: number;
  /** Its highest ground less its lowest, but for its channel. */
  relief: number;
  /** Only on a `river` or `gorge` site: what runs through its middle. */
  channel?: Channel;
}

export const SITE_RADIUS = 24;
/** The site's middle is never further than this from the map's. */
export const FURTHEST = 60;
/** How far the levelled ground takes to run out into the land around: far on open land, and hardly at all on a rock. */
const APRON = 26;
const ROCK_APRON = 4;
/** How far from its middle the top of a rock with a site on it may reach. */
export const ROCK_REACH = SITE_RADIUS + ROCK_APRON + NOTCH + SPUR;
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

export interface Place { x: number; y: number }

/**
 * Finds the best place near the middle: for a site in a valley, one that stands above the land around it and is fairly
 * level already; for a crag, one in low land, so that the crag stands out.
 */
function choosePlace(field: Heightfield, levels: Float32Array, forCrag: boolean): Place & { around: number } {
  let best = { x: 0, y: 0, around: 0, score: -Infinity };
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
      const around = aroundSum / aroundCount;
      const score = (forCrag ? -around : (mean - around) * 1.2 - roughness) - away * 0.05;
      if (score > best.score) best = { x, y, around, score };
    }
  }
  return best;
}

/** Finds the best place near the middle, levels it, and says where it is and how flat it came out. */
export function makeValleySite(field: Heightfield): CastleSite {
  const { levels } = drain(field);
  const { heights } = field;
  const { x, y } = choosePlace(field, levels, false);
  let [sum, count, highestWater] = [0, 0, -Infinity];
  forDisc(field, x, y, SITE_RADIUS, (i) => {
    sum += heights[i];
    count++;
    if (levels[i] > heights[i]) highestWater = Math.max(highestWater, levels[i]);
  });
  const mean = sum / count;
  // A little above the land's own height, and always above any water that stood here. Raising ground no higher than
  // this can't make water stand higher than this, so the site stays dry.
  return levelSite(field, { x, y }, mean, Math.max(mean + 3, highestWater + 2), APRON);
}

/** How high a crag stands over the land around it. */
const CRAG_HEIGHT = 24;

/** How far a crag's tail falls for each unit it runs. */
const CRAG_FALL = 0.34;

/** Raises a crag in the low land near the middle, with a level top, and a tail for a way up. */
export function makeCragSite(field: Heightfield, noise: Noise): CastleSite {
  const { levels } = drain(field);
  const { x, y, around } = choosePlace(field, levels, true);
  const top = around + CRAG_HEIGHT;
  return makeRockSite(field, noise, {
    x, y, top, foot: around, steepness: 2.6,
    tail: { towards: chooseTail(field, levels, { x, y }, top), halfWidth: 9, fall: CRAG_FALL },
  });
}

/** Of 32 ways out from a crag, the one whose tail would come down on the gentlest, driest ground, and soonest. */
function chooseTail(field: Heightfield, levels: Float32Array, { x, y }: Place, top: number): Place {
  let best = { x: 1, y: 0, score: Infinity };
  for (let way = 0; way < 32; way++) {
    const angle = (way / 32) * Math.PI * 2;
    const [ax, ay] = [Math.cos(angle), Math.sin(angle)];
    const groundAt = (t: number) => heightAt(field, x + ax * t, y + ay * t);
    let landing = ROCK_REACH;
    while (landing < 140 && top - CRAG_FALL * (landing - SITE_RADIUS) > groundAt(landing)) landing += 4;
    let [steepest, water] = [0, 0];
    for (let t = landing - 8; t < landing + 50; t += 4) {
      steepest = Math.max(steepest, Math.abs(groundAt(t + 4) - groundAt(t)) / 4);
      water = Math.max(water, valueAt(field, levels, x + ax * t, y + ay * t) - groundAt(t));
    }
    const score = steepest + Math.min(1, water) + landing / 150;
    if (score < best.score) best = { x: ax, y: ay, score };
  }
  return { x: best.x, y: best.y };
}

/** How high the castle's headland stands over the sea. */
const HEADLAND_HEIGHT = 18;

/** Raises a headland on the shore, with cliffs on three sides and its tail leading back to the land. */
export function makeCoastSite(field: Heightfield, { site: { x, y }, seaward }: Coast, noise: Noise): CastleSite {
  return makeRockSite(field, noise, {
    x, y, top: SEA_LEVEL + HEADLAND_HEIGHT, foot: SEA_LEVEL, steepness: 2.6,
    tail: { towards: { x: -seaward.x, y: -seaward.y }, halfWidth: 20, fall: 0.06 },
  });
}

function makeRockSite(field: Heightfield, noise: Noise, rock: Omit<Outcrop, 'radius'>): CastleSite {
  raiseOutcrop(field, { ...rock, radius: SITE_RADIUS + ROCK_APRON + NOTCH }, noise);
  return levelSite(field, rock, rock.top, rock.top, ROCK_APRON);
}

/** Levels a disc to `target`, but for a little of its own bumps above and below `mean`. */
export function levelSite(field: Heightfield, { x, y }: Place, mean: number, target: number, apron: number): CastleSite {
  const { heights } = field;
  forDisc(field, x, y, SITE_RADIUS + apron, (i, distance) => {
    const bump = Math.min(TALLEST_BUMP, Math.max(-TALLEST_BUMP, (heights[i] - mean) * BUMPS));
    const own = smoothstep(SITE_RADIUS + 1, SITE_RADIUS + apron, distance);
    heights[i] = (target + bump) * (1 - own) + heights[i] * own;
  });
  // The bumps can leave shallow hollows, which would hold puddles: fill them with soil.
  const { levels: levelled } = drain(field);
  forDisc(field, x, y, SITE_RADIUS + 2, (i) => { heights[i] = levelled[i]; });
  return { x, y, radius: SITE_RADIUS, ...measureSite(field, x, y) };
}

/** The mean height and the relief of the site's ground as it is now, outside its channel. */
export function measureSite(field: Heightfield, x: number, y: number, channel?: Channel): { height: number; relief: number } {
  let [sum, count, lowest, highest] = [0, 0, Infinity, -Infinity];
  forDisc(field, x, y, SITE_RADIUS, (i) => {
    // The edges of a channel run a little way into the ground beside it.
    if (channel && fromChannel({ x, y, channel }, positionOf(field, i % field.size), positionOf(field, Math.floor(i / field.size))) < channel.halfWidth + field.spacing) return;
    const height = field.heights[i];
    sum += height;
    count++;
    lowest = Math.min(lowest, height);
    highest = Math.max(highest, height);
  });
  return { height: sum / count, relief: highest - lowest };
}

/** How far a place is from the middle line of a site's channel; Infinity where there is none. */
export function fromChannel({ x, y, channel }: Pick<CastleSite, 'x' | 'y' | 'channel'>, px: number, py: number): number {
  return channel ? Math.abs((py - y) * Math.cos(channel.angle) - (px - x) * Math.sin(channel.angle)) : Infinity;
}
