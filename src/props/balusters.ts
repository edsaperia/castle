// A turned stone baluster (docs/WALKWAYS.md). There are many hundreds in a castle, all alike, so each has few faces, and
// fewer still from afar. It stands on height 0 with its middle at x = 0 and z = 0. The rail over it is the castle's own stone.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { Parts, turned } from './parts';

/** The name of the simpler shape that stands in for a prop from afar. */
export const FROM_AFAR = 'From afar';

/** From the bottom up, how far out it goes and at what share of its height: a foot, a belly low down, a thin neck and a head. */
const PROFILE = [[0.046, 0], [0.026, 0.12], [0.056, 0.36], [0.022, 0.78], [0.046, 1]] as const;
const [SIDES, SIDES_AFAR] = [6, 3];

export function baluster(library: MaterialLibrary, tall: number): THREE.Group {
  const shape = (profile: readonly (readonly [number, number])[], sides: number) => turned(profile.map(([r, share]) => [r, share * tall]), 0, 0, 0, sides);
  const prop = new Parts(library).add('Carved stone', shape(PROFILE, SIDES)).build('Baluster');
  const [afar] = new Parts(library).add('Carved stone', shape([PROFILE[0], [0.05, 0.4], PROFILE[4]], SIDES_AFAR)).build('Baluster').children;
  afar.name = FROM_AFAR;
  return prop.add(afar);
}
