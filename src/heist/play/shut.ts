// Where something shut that is pushed at stands against the heist's way (castle/shutPush.ts, shutWords.ts).
import { shutWaysIn, type ShutWay } from '../../castle/shutWays';
import { placeAt, type NavGraph } from '../../guards/navigation';
import type { Level } from '../../player/level';
import type { DoorInPlay } from '../live';

/** How long it stays said, in seconds. */
export const SHUT_SAID = 2.5;

/**
 * Whether a shut way is on the route that whoever is played is on now: its place, or a place either side of it, is one the
 * route goes through.
 */
export function isOnRoute(graph: NavGraph, path: readonly number[], { at: [x, y, z], out: [ox, oy], thick }: ShutWay): boolean {
  const floor = Math.round(z / 2) + 1;
  const off = thick / 2 + 0.5;
  return [0, off, -off].some((k) => path.includes(placeAt(graph, floor, x + ox * k, y + oy * k)));
}

/** Whether what was pushed at is shut still, and not one of the links' doors that swings open. */
export const isShutStill = ({ castle, doors }: { readonly castle: { readonly level: Level } | undefined; readonly doors: readonly DoorInPlay[] }, way: ShutWay): boolean =>
  castle !== undefined && (way.isNoWay || shutWaysIn(castle.level).includes(way)) && !doors.some(({ door, share }) => (door as ShutWay) === way && share > 0);
