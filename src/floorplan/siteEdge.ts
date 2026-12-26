import { heightAt } from '../terrain/heightfield';
import { CHANNEL_ANGLE } from './channel';
import { fromChannel } from '../terrain/site';
import type { Terrain } from '../terrain/terrain';

const DIRECTIONS = 72;
/** Ground this much lower or higher than the site is past its edge. */
const DROP = 2;
/** No further than this is looked. */
const FURTHEST = 60;

/**
 * How far a terrain's castle site reaches before the ground falls away, in directions evenly spaced anticlockwise, for
 * the `edge` of `createFloorPlan`. `turn` is the angle on the terrain that the plan's x axis will point in: with a river
 * or a gorge, unless it is said, the one that lays the plan's channel along the land's.
 */
export function siteEdge({ field, site }: Pick<Terrain, 'field' | 'site'>, turn = site.channel ? site.channel.angle - CHANNEL_ANGLE : 0): number[] {
  return Array.from({ length: DIRECTIONS }, (_, i) => {
    const angle = turn + (i / DIRECTIONS) * 2 * Math.PI;
    let reach = 0;
    while (reach < FURTHEST) {
      const [x, y] = [site.x + (reach + 1) * Math.cos(angle), site.y + (reach + 1) * Math.sin(angle)];
      // A river or a gorge through the site is crossed, and is no edge of it.
      const isCrossed = site.channel !== undefined && fromChannel(site, x, y) < site.channel.halfWidth + 1.5;
      if (!isCrossed && Math.abs(heightAt(field, x, y) - site.height) > DROP) break;
      reach++;
    }
    return reach;
  });
}
