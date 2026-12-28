// Drawn curtains, as the sun has them (docs/ASLEEP.md): two dark cloths just outside each window, with a line between them
// for the sun to fall in by.
import * as THREE from 'three';
import { frameOf } from './halfWall';
import { HALF_WALL } from './measures';
import type { DressedCastle } from './dressCastle';
import { metres } from '../scale';

/** Wider than the cloths hang apart, for the sun's map of the whole castle has no finer lines. */
export const SUN_LINE = metres(0.12);

export function curtainsInTheSun({ windows, storeys }: Pick<DressedCastle, 'windows' | 'storeys'>): THREE.BufferGeometry[] {
  return windows.filter(({ isCurtained }) => isCurtained).flatMap(({ cell, side: i, width, foot, top }) => {
    const side = storeys.cells.get(cell)!.sides[i];
    const { at, length } = frameOf(side.from, side.to, 0);
    // Outside the wall's face, to be before the glass wherever the sun is.
    const corner = (along: number, z: number) => { const [x, y] = at(length / 2 + along, -HALF_WALL - 0.03, 0); return [x, z, -y]; };
    const [near, far, low, high] = [SUN_LINE / 2, width / 2 + 0.12, foot - 0.12, top + 0.12];
    return [[near, far], [-far, -near]].map(([a, b]) => new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute([...corner(a, low), ...corner(b, low), ...corner(b, high), ...corner(a, high)], 3)).setIndex([0, 1, 2, 0, 2, 3]));
  });
}
