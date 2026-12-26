import { heightAt } from './heightfield';
import type { Terrain } from './terrain';

/** Where the first view is taken from: a place on the map and a height. */
export interface Viewpoint {
  x: number;
  y: number;
  height: number;
}

const DIRECTIONS = 24;

/**
 * Finds a place to look at the castle site from: `distance` away, `above` over the site, with nothing in the way,
 * along the channel if the site has one, and preferring high land behind the site, water in front of it, and the sun (which lies towards `sun`) at the
 * viewer's back or side.
 */
export function chooseViewpoint({ field, site, lakeOf }: Terrain, distance: number, above: number, sun: { x: number; y: number }): Viewpoint {
  const { size, spacing } = field;
  const edge = ((size - 1) / 2) * spacing;
  let best = { x: site.x, y: site.y - distance, height: site.height + above, score: -Infinity };
  for (let d = 0; d < DIRECTIONS; d++) {
    const angle = (d / DIRECTIONS) * Math.PI * 2;
    const [ax, ay] = [Math.cos(angle), Math.sin(angle)];
    const height = site.height + above;
    let [clearance, water, behind] = [Infinity, 0, 0];
    for (let t = site.radius; t <= distance; t += 4) {
      const [x, y] = [site.x + ax * t, site.y + ay * t];
      if (Math.abs(x) > edge || Math.abs(y) > edge) break;
      clearance = Math.min(clearance, site.height + (above * t) / distance - heightAt(field, x, y));
      const point = Math.round(y / spacing + (size - 1) / 2) * size + Math.round(x / spacing + (size - 1) / 2);
      if (lakeOf[point] >= 0) water++;
    }
    for (let t = site.radius * 1.5; t <= edge; t += 6) {
      const [x, y] = [site.x - ax * t, site.y - ay * t];
      if (Math.abs(x) > edge || Math.abs(y) > edge) break;
      behind = Math.max(behind, heightAt(field, x, y) - site.height);
    }
    let score = Math.min(0, clearance - 3) * 10 + behind + water * 1.2 + 35 * (ax * sun.x + ay * sun.y);
    // A river or a gorge is best seen along its length.
    if (site.channel) score += 120 * Math.abs(Math.cos(angle - site.channel.angle));
    if (score > best.score) best = { x: site.x + ax * distance, y: site.y + ay * distance, height, score };
  }
  return { x: best.x, y: best.y, height: best.height };
}
