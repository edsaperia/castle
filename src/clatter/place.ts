// Where things that can fall stand beside the ways of a heist: near enough to be touched by one who hurries, and never so
// near any way through the room that one who keeps to its middle has less than the round's free room. Each is found by
// trying the castle's own stone and furniture. Plans' places are the graph's: x and y in plan, which are the drawing's x and -z.
import type { Storeys } from '../castle/storeys';
import type { NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { BODY_RADIUS, EYE_HEIGHT } from '../player/measures';
import { createRng } from '../rng';
import type { Placed, Vec } from './clatter';
import { FALLS, type FallKind } from './kinds';
import { APART, MOST, PLACING, SEEN_FROM } from './measures';

/** A way that is walked, as places of the graph, and the round that it is walked in, from 1. */
export interface Way { readonly path: readonly number[]; readonly round: number }
export interface PlacingAsked {
  readonly ways: readonly Way[];
  /** What must stay easy to get to, and how near: things to be taken. */
  readonly keepOff: readonly Vec[];
  readonly starts: readonly Vec[];
  readonly seed: number;
}

/** What stands in which rooms, the likeliest twice. Nothing in a stair, on a wall-walk or under the sky. */
const IN: Partial<Record<string, readonly FallKind[]>> = {
  gateHall: ['armour', 'armour', 'vase'], corridor: ['vase', 'vase', 'armour', 'candlestick'], bridge: ['vase', 'candlestick'],
  chamber: ['vase', 'candlestick', 'candlestick', 'armour'], destinationRoom: ['armour', 'vase', 'candlestick'], topRoom: ['armour', 'candlestick'], crypt: ['candlestick'], storeRoom: ['vase'],
};
const kindsIn = ({ kind, purpose }: { kind: string; purpose?: string }): readonly FallKind[] | undefined => (purpose === 'kitchen' ? ['pans', 'pans', 'candlestick'] : purpose === 'store room' ? ['vase', 'pans'] : IN[kind]);

/** Tried so many ways round each place on the way, and so far on along it at a time. */
const ROUND = 16;
const STEP = 0.35;
/** A corner is cut from so far before it to so far after. */
const CUTS = 1.1;
/** The floor under it is flat to this. */
const FLAT = 0.01;

/** How far a place is from a line between two others, level. */
function offLine(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const [dx, dy] = [bx - ax, by - ay];
  const size = dx * dx + dy * dy;
  const k = size > 0 ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / size)) : 0;
  return Math.hypot(px - ax - dx * k, py - ay - dy * k);
}

/** It stops every few places tried, for a page that has pictures to draw. */
export function* placeFallible(graph: NavGraph, storeys: Storeys, level: Level, { ways, keepOff, starts, seed }: PlacingAsked): Generator<void, Placed[]> {
  const rng = createRng(seed ^ 0x7c1a);
  const rooms = new Map(storeys.plan.rooms.map((room) => [room.id, room]));
  const placed: Placed[] = [];
  const heightOf = (id: number) => (Number.isNaN(graph.height[id]) ? undefined : graph.height[id]);
  /** Every join of the graph, on the floor it is on, by where it is: any way that somebody may walk. */
  const joins = new Map<string, [number, number][]>();
  const boxOf = (x: number, y: number, height: number) => `${Math.round(height)} ${Math.floor(x / 3)} ${Math.floor(y / 3)}`;
  graph.next.forEach((next, a) => next.forEach((b) => {
    if (b < a) return;
    const height = heightOf(a) ?? heightOf(b);
    if (height === undefined) return;
    const boxes = new Set([0, 0.5, 1].map((k) => boxOf(graph.x[a] + (graph.x[b] - graph.x[a]) * k, graph.y[a] + (graph.y[b] - graph.y[a]) * k, height)));
    for (const key of boxes) joins.set(key, [...(joins.get(key) ?? []), [a, b]]);
  }));
  /** How near any way passes to a place. */
  const nearestWay = (x: number, y: number, height: number) => {
    let least = Infinity;
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const [a, b] of joins.get(boxOf(x + i * 3, y + j * 3, height)) ?? []) least = Math.min(least, offLine(x, y, graph.x[a], graph.y[a], graph.x[b], graph.y[b]));
    return least;
  };

  /** Whether a thing can stand there: on flat floor, touching nothing. */
  const stands = (x: number, y: number, floor: number, radius: number, height: number) => {
    if (level.nearest(x, -y, floor + 0.02, floor + height, radius + 0.03)) return false;
    return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => Math.abs((level.surfaceBelow(x + i * radius, -y + j * radius, floor + 0.05, floor - 0.1) ?? 9) - floor) < FLAT);
  };

  for (const { path, round } of [...ways].sort((a, b) => a.round - b.round)) {
    const { room: free, every } = PLACING[Math.min(PLACING.length, Math.max(1, round)) - 1];
    // How far along the way each place on it is.
    const along = [0];
    for (let i = 1; i < path.length; i++) along.push(along[i - 1] + Math.hypot(graph.x[path[i]] - graph.x[path[i - 1]], graph.y[path[i]] - graph.y[path[i - 1]]));
    const at = (s: number) => {
      let i = 1;
      while (i < path.length - 1 && along[i] < s) i++;
      const [a, b] = [path[i - 1], path[i]];
      const k = Math.min(1, Math.max(0, (s - along[i - 1]) / Math.max(1e-6, along[i] - along[i - 1])));
      return { x: graph.x[a] + (graph.x[b] - graph.x[a]) * k, y: graph.y[a] + (graph.y[b] - graph.y[a]) * k, height: heightOf(a) !== undefined && heightOf(a) === heightOf(b) ? heightOf(a) : undefined, room: graph.room[a] || graph.room[b] };
    };
    let next = every * (0.35 + 0.4 * rng());
    let tried = 0;
    for (let s = next; s < (along.at(-1) ?? 0) - 1 && placed.length < MOST; s += STEP) {
      if (++tried % 2 === 0) yield;
      const on = at(s);
      const room = rooms.get(on.room);
      const kinds = room && kindsIn(room);
      if (!kinds || on.height === undefined || room.openToSky) continue;
      const kind = kinds[Math.floor(rng() * kinds.length)];
      const { radius, height } = FALLS[kind];
      const off = free + BODY_RADIUS + radius;
      const before = at(Math.max(0, s - SEEN_FROM));
      // Where one who cuts the corner goes by: half way from a little before to a little after.
      const [from, to] = [at(Math.max(0, s - CUTS)), at(s + CUTS)];
      const spin = rng() * 2 * Math.PI;
      let best: { x: number; y: number; by: number } | undefined;
      for (let k = 0; k < ROUND; k++) {
        const angle = spin + (k / ROUND) * 2 * Math.PI;
        const [x, y] = [on.x + Math.cos(angle) * (off + 0.02), on.y + Math.sin(angle) * (off + 0.02)];
        const by = nearestWay(x, y, on.height);
        const cut = offLine(x, y, from.x, from.y, to.x, to.y);
        if (by < off - 1e-6 || (best && cut >= best.by)) continue;
        const isApart = (all: readonly Vec[], far: number) => all.every((one) => Math.abs(one.y - on.height!) > 1.5 || Math.hypot(one.x - x, one.z + y) > far + radius);
        if (!isApart(placed.map((one) => one.at), APART.others) || !isApart(keepOff, APART.things) || !isApart(starts, APART.starts)) continue;
        if (path.some((id) => graph.kind[id] === 'way' && Math.hypot(graph.x[id] - x, graph.y[id] - y) < APART.doorway + radius)) continue;
        if (!stands(x, y, on.height, radius, height)) continue;
        // Plain to see from a few steps before it: its upper half, from the eye.
        const eye = { x: before.x, y: (before.height ?? on.height) + EYE_HEIGHT, z: -before.y };
        const [dx, dy, dz] = [x - eye.x, on.height + height * 0.7 - eye.y, -y - eye.z];
        const far = Math.hypot(dx, dy, dz);
        if (level.cast?.(eye.x, eye.y, eye.z, dx / far, dy / far, dz / far, far - radius)) continue;
        best = { x, y, by: cut };
      }
      if (!best) continue;
      // Armour looks at whoever comes by.
      const face = Math.atan2(on.x - best.x, on.y - best.y);
      placed.push({ kind, at: { x: best.x, y: on.height, z: -best.y }, turn: kind === 'armour' ? -face : rng() * 6, room: on.room });
      s = next = s + every * (0.75 + 0.5 * rng());
    }
  }
  return placed;
}
export const allPlaced = (...asked: Parameters<typeof placeFallible>): Placed[] => { const placing = placeFallible(...asked); for (;;) { const { done, value } = placing.next(); if (done) return value; } };
