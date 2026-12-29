// Where a place in the castle is in the picture, as `castleView.ts` draws it. Plain sums, with no drawing library.
import { FIELD_OF_VIEW } from '../player/measures';
import type { View } from '../player/walk';
import type { OnPage, Place } from './deed';

/** The picture that a place is looked for in: from where it is seen, how much nearer than usual it looks (`zoom`, over the view's own), and its size on the page. */
export interface Picture { readonly view: View; readonly zoom?: number; readonly wide: number; readonly high: number }

/** Nearer than this before the eye, or behind it, a place is nowhere in the picture. */
const NEAREST = 0.05;

/** In pixels of the page, though it may be past the picture's edge; undefined for one behind the eye. */
export function inPicture({ view, zoom = 1, wide, high }: Picture, { x, y, z }: Place): OnPage | undefined {
  const [dx, dy, dz] = [x - view.x, y - view.y, z - view.z];
  const [sin, cos] = [Math.sin(view.yaw), Math.cos(view.yaw)];
  const [up, level] = [Math.sin(view.pitch), Math.cos(view.pitch)];
  /** Along the level way that the eye faces, and to its right. */
  const [ahead, right] = [-dx * sin - dz * cos, dx * cos - dz * sin];
  const deep = ahead * level + dy * up;
  if (deep < NEAREST) return undefined;
  const nearer = zoom * (view.zoom ?? 1);
  const half = high / 2;
  const scale = (half / Math.tan((FIELD_OF_VIEW * Math.PI) / 360)) * (view.isWide ? nearer : Math.max(1, nearer));
  return { x: wide / 2 + (right / deep) * scale, y: half - ((dy * level - ahead * up) / deep) * scale };
}
