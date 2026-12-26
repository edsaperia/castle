// Stone balustrades for walkways at height (docs/WALKWAYS.md): turned balusters under a carved rail, and the posts between
// bays. Each stands on height 0 with its middle at x = 0 and z = 0.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { metres } from '../scale';
import { box, Parts, turned } from './parts';

const HEIGHT = metres(1);
const RAIL = { wide: metres(0.2), high: metres(0.12) };
const PLINTH = { wide: metres(0.17), high: metres(0.09) };
const APART = metres(0.31);
/** A baluster from the bottom up, as shares of its height: a foot, a belly low down, a thin neck, and a head. */
const PROFILE = [[0.052, 0], [0.052, 0.09], [0.026, 0.14], [0.056, 0.36], [0.022, 0.78], [0.045, 0.92], [0.045, 1]] as const;
const SIDES = 6;

export const POST = { wide: metres(0.26), tall: metres(1.14) };

/** One bay, `width` long. Its end towards +x stands `rise` higher than the other, as up a stair. */
export function balustrade(library: MaterialLibrary, width: number, rise = 0): THREE.Group {
  const parts = new Parts(library);
  const [foot, head] = [PLINTH.high, HEIGHT - RAIL.high];
  const count = Math.max(1, Math.round(width / APART));
  const lean = new THREE.Matrix4().makeShear(rise / width, 0, 0, 0, 0, 0);
  parts.add('Carved stone', box(width, RAIL.high, RAIL.wide, 0, HEIGHT - RAIL.high / 2), lean);
  parts.add('Carved stone', box(width, PLINTH.high, PLINTH.wide, 0, PLINTH.high / 2), lean);
  for (let k = 0; k < count; k++) {
    const x = ((k + 0.5) / count - 0.5) * width;
    // Balusters stand upright, each on its own part of the slope.
    parts.add('Carved stone', turned(PROFILE.map(([r, share]) => [r, foot - 0.01 + share * (head - foot + 0.02)]), x, (x * rise) / width, 0, SIDES));
  }
  return parts.build('Balustrade');
}

/** A square post with a cap and a ball on it, where a balustrade ends or turns. */
export function balusterPost(library: MaterialLibrary): THREE.Group {
  const parts = new Parts(library);
  const { wide, tall } = POST;
  parts.add('Carved stone', box(wide * 1.2, metres(0.12), wide * 1.2, 0, metres(0.06)));
  parts.add('Carved stone', box(wide, tall, wide, 0, tall / 2));
  parts.add('Carved stone', box(wide * 1.3, metres(0.09), wide * 1.3, 0, tall));
  const ball = metres(0.11);
  parts.add('Carved stone', turned([[0.02, 0], [ball * 0.75, ball * 0.4], [ball, ball], [ball * 0.7, ball * 1.7], [0, ball * 2]], 0, tall + metres(0.04), 0, 8));
  return parts.build('Baluster post');
}
