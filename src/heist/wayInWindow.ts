// The window that Bat comes in at, whichever way he comes: down out of the sky (batFlight.ts) or over the roofs with his
// rope (batRope.ts). For the window link (links.ts), which has one of the others open it from inside before he comes.
import type { DressedCastle } from '../castle/dressCastle';
import type { BatFlight } from './batFlight';
import { isByRope, type BatRope } from './batRope';

/** The middle of its opening and the level way out of it, in the drawing's coordinates; its width, sill and head; its room; and where one stands inside it. */
export interface WayInWindow {
  at: { x: number; y: number; z: number };
  out: readonly [x: number, z: number];
  width: number;
  foot: number;
  top: number;
  room: string;
  inside: { x: number; y: number; z: number };
}

/** The window of Bat's way in, if it is by one: not a bridge let down, and not where there is no way in for him at all. */
export function wayInWindow(way: BatFlight | BatRope | undefined, dressed: Pick<DressedCastle, 'windows' | 'storeys'>): WayInWindow | undefined {
  if (!way) return undefined;
  if (!isByRope(way)) {
    const { x, y, z, out, width, foot, top, room, inside } = way.glide.course.window;
    return { at: { x, y, z }, out, width, foot, top, room, inside: { x: inside.x, y: inside.y, z: inside.z } };
  }
  const { over } = way;
  if (over.isBridge) return undefined;
  // The castle's own window there: the nearest to where he comes to before it, on its floor.
  let best: { window: DressedCastle['windows'][number]; at: { x: number; y: number; z: number }; far: number } | undefined;
  for (const window of dressed.windows) {
    const { from, to } = dressed.storeys.cells.get(window.cell)!.sides[window.side];
    const at = { x: (from[0] + to[0]) / 2, y: (window.foot + window.top) / 2, z: -(from[1] + to[1]) / 2 };
    const far = Math.hypot(at.x - over.window.x, at.z - over.window.z, at.y - over.window.y);
    if (!best || far < best.far) best = { window, at, far };
  }
  if (!best || best.far > 3) return undefined;
  const { window, at } = best;
  return { at, out: [over.window.out.x, over.window.out.z], width: window.width, foot: window.foot, top: window.top, room: window.room, inside: { x: over.inside.x, y: over.inside.y, z: over.inside.z } };
}
