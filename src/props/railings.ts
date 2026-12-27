// Tall iron railings for outside: a bay of them, by itself or in an arch, the posts between bays, and a bay of stone wall
// to go with them (docs/RAILINGS.md). Each stands on height 0 with its middle at x = 0 and z = 0.
import * as THREE from 'three';
import { fitRailings, heightIn, RAILINGS, type ArchedWay } from '../doorFitting';
import type { MaterialLibrary } from '../materials/library';
import { metres } from '../scale';
import { box, Parts } from './parts';

export interface RailingsOptions {
  /** Whether they stand on a low stone wall. In an arch the wall is the arch's own, and only the bars start higher. */
  hasBase?: boolean;
  /** An arch that they fill, up to its stone. Without one they stand free, with spears along the top. */
  way?: ArchedWay;
  /** How high they stand, where they stand free. */
  tall?: number;
}

const { height, bar, rail, spear, base, baseThick, post, postHeight } = RAILINGS;
/** How far bars and rails go into the stone round them. */
const LET_IN = metres(0.03);

/** A square bar set cornerwise, to catch the light. */
const upright = (x: number, from: number, to: number) => new THREE.BoxGeometry(bar, to - from, bar).rotateY(Math.PI / 4).translate(x, (from + to) / 2, 0);

export function railings(library: MaterialLibrary, width: number, { hasBase = false, way, tall = height }: RailingsOptions = {}): THREE.Group {
  const parts = new Parts(library);
  const [foot, bars] = [hasBase ? base : 0, fitRailings(width)];
  const low = foot + metres(0.12);
  const topRail = way ? way.springing : tall - spear - metres(0.1);
  if (hasBase && !way) {
    parts.add('Carved stone', box(width, base - metres(0.08), baseThick, 0, (base - metres(0.08)) / 2));
    parts.add('Carved stone', box(width, metres(0.08), baseThick + metres(0.08), 0, base - metres(0.04)));
  }
  for (let k = 0; k < bars; k++) {
    const x = ((k + 0.5) / bars - 0.5) * width;
    const top = way ? heightIn(way, x + way.width / 2) + LET_IN : tall - spear;
    parts.add('Wrought iron', upright(x, hasBase ? foot - LET_IN : metres(0.05), top));
    if (!way) parts.add('Wrought iron', new THREE.ConeGeometry(bar * 1.15, spear, 4, 1).translate(x, tall - spear / 2, 0));
  }
  for (const y of [low, low + metres(0.22), topRail]) parts.add('Wrought iron', box(width + LET_IN * 2, rail, rail * 0.5, 0, y));
  return parts.build('Railings');
}

/** A stone post at the end of a bay, with a pointed cap. */
export function railingPost(library: MaterialLibrary, { tall = postHeight }: { tall?: number } = {}): THREE.Group {
  const parts = new Parts(library);
  const cap = metres(0.32);
  parts.add('Carved stone', box(post * 1.25, metres(0.3), post * 1.25, 0, metres(0.15)));
  parts.add('Carved stone', box(post, tall - cap, post, 0, (tall - cap) / 2));
  parts.add('Carved stone', box(post * 1.3, metres(0.1), post * 1.3, 0, tall - cap));
  parts.add('Carved stone', new THREE.ConeGeometry((post * 1.2) / Math.SQRT2, cap, 4, 1).rotateY(Math.PI / 4).translate(0, tall - cap / 2, 0));
  return parts.build('Railing post');
}

/** A bay of stone wall as high as the railings beside it. */
export function stoneBay(library: MaterialLibrary, width: number): THREE.Group {
  const parts = new Parts(library);
  const cope = metres(0.16);
  const tall = height - metres(0.3);
  parts.add('Carved stone', box(width, tall - cope, baseThick, 0, (tall - cope) / 2));
  parts.add('Carved stone', box(width, cope, baseThick + metres(0.14), 0, tall - cope / 2));
  return parts.build('Stone bay');
}
