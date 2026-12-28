// The house's beast in stone (#213): a square plaque in a spiral stair's niche, the beast raised on it, cut from the same
// picture as on its banners. It stands on its foot and out from the wall along z, as anything hung does.
import type * as THREE from 'three';
import type { HouseName } from '../houses';
import { beastFigureOf } from '../materials/flags';
import type { MaterialLibrary } from '../materials/library';
import { metres } from '../scale';
import { box, Parts } from './parts';

/** How thick the plaque is, how far the beast stands out of it, and how many rows it is cut in. */
export const STONE_BEAST = { thick: metres(0.05), raised: metres(0.035), rows: 24 } as const;

/** As wide and as high as `size`. */
export function stoneBeast(library: MaterialLibrary, house: HouseName, size: number): THREE.Group {
  const parts = new Parts(library).add('Carved stone', box(size, size, STONE_BEAST.thick, 0, size / 2, STONE_BEAST.thick / 2));
  const figure = beastFigureOf(house);
  const { rows, raised } = STONE_BEAST;
  const cell = (size * 0.86) / rows;
  // Each row's runs of the beast, as one block each.
  for (let row = 0; row < rows; row++) {
    const y = 1 - ((row + 0.5) / rows) * 2;
    let start: number | undefined;
    for (let column = 0; column <= rows; column++) {
      const isIn = column < rows && figure(((column + 0.5) / rows) * 2 - 1, y);
      if (isIn && start === undefined) start = column;
      if (!isIn && start !== undefined) {
        const [from, to] = [start, column].map((k) => (k - rows / 2) * cell);
        parts.add('Carved stone', box(to - from, cell, raised, (from + to) / 2, size / 2 + y * (size * 0.43), STONE_BEAST.thick + raised / 2));
        start = undefined;
      }
    }
  }
  return parts.build('Stone beast');
}
