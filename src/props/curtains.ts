// Curtains drawn across a window by day, for whoever sleeps behind them (docs/ASLEEP.md): two heavy cloths on a rail, that
// do not quite meet, so that a line of daylight comes in between.
import type * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import type { Ware } from '../castle/means';
import { box, inWare, Joinery } from './furnitureWork';

/** Metres: how far apart they hang in the middle, and how far before the wall. */
export const CURTAINS = { gap: 0.05, before: 0.09 } as const;

/** Drawn curtains, in metres: the wall is behind them at z = 0, and their foot is on height 0. */
export function drawnCurtains(library: MaterialLibrary, { width, height }: { width: number; height: number }, ware?: Ware): THREE.Group {
  return inWare(ware, () => hung(width, height)).finish('Drawn curtains', library, false);
}

function hung(width: number, height: number): Joinery {
  const work = new Joinery();
  const { gap, before } = CURTAINS;
  const each = (width - gap) / 2;
  const folds = Math.max(3, Math.round(each / 0.16));
  for (const side of [-1, 1]) work.curtain('red velvet', { width: each, foot: 0, top: height - 0.05, x: side * (gap + each) / 2, z: before, folds, deep: 0.035 });
  work.solid('walnut', box(width + 0.16, 0.045, 0.045, 0, height - 0.02, before));
  for (const side of [-1, 1]) work.solid('walnut', box(0.04, 0.07, before + 0.02, side * (width / 2 + 0.04), height - 0.02, before / 2));
  return work;
}
