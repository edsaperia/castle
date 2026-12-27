// Where there is water near a castle, for its sound (src/sounds/): places on it, thinned out, from the land's own water.
import * as THREE from 'three';
import { positionOf } from '../terrain/heightfield';
import type { Terrain } from '../terrain/terrain';

type Spot = { readonly x: number; readonly y: number; readonly z: number };
/** Water that runs, water that stands (a moat or a lake), and the sea: places on each, in the plan's drawing coordinates. */
export interface Waters { readonly river: readonly Spot[]; readonly still: readonly Spot[]; readonly sea: readonly Spot[] }

/** Water further than this from the castle's middle is not looked for: the sea is heard from further off than the rest. */
const REACH = { river: 70, still: 55, sea: 130 } as const;
/** One place is kept of each square of this size. */
const THINNED = { river: 2.5, still: 2.5, sea: 10 } as const;

export function watersIn({ field, lakes, lakeOf, riverDepth, murk }: Terrain, toPlan: THREE.Matrix4): Waters {
  const kept = { river: new Map<string, Spot>(), still: new Map<string, Spot>(), sea: new Map<string, Spot>() };
  const at = new THREE.Vector3();
  for (let i = 0; i < field.heights.length; i++) {
    const lake = lakes[lakeOf[i]];
    if (!lake && !riverDepth[i]) continue;
    // A moat is kept as a river is, but its water is murky, for it stands.
    const kind = lake ? (lake.isSea ? 'sea' : 'still') : murk?.[i] ? 'still' : 'river';
    at.set(positionOf(field, i % field.size), lake ? lake.level : field.heights[i] + riverDepth[i], -positionOf(field, Math.floor(i / field.size))).applyMatrix4(toPlan);
    if (Math.hypot(at.x, at.z) > REACH[kind]) continue;
    const key = `${Math.round(at.x / THINNED[kind])} ${Math.round(at.z / THINNED[kind])}`;
    if (!kept[kind].has(key)) kept[kind].set(key, { x: at.x, y: at.y, z: at.z });
  }
  return { river: [...kept.river.values()], still: [...kept.still.values()], sea: [...kept.sea.values()] };
}
