// The two kinds of picture the castle first hung, kept for the pages that ask for them by name. Every subject, and the
// painter, are in `paintings/` (docs/PAINTINGS.md).
import { paintingPicture } from './paintings';
import type { Surface } from './surface';

const LONG_SIDE = 320;

/** Hills behind hills, mountains, water and trees, in a season. `shape` is its width over its height. */
export const landscapePicture = (seed: number, shape = 1.4): Surface => paintingPicture({ subject: 'Landscape', seed, frame: 'Gilt', size: 'Canvas' }, shape, LONG_SIDE);

/** Someone's bust against the dark, lit from one side. `shape` is its width over its height. */
export const portraitPicture = (seed: number, shape = 0.78): Surface => paintingPicture({ subject: 'Portrait', seed, frame: 'Gilt', size: 'Canvas' }, shape, LONG_SIDE);
