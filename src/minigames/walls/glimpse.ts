// What Mouse sees by a crack that she goes by inside the walls: one of the things that the heist is for, standing in the
// room beside her, still to be taken (docs/WALLS.md). It is seen and not taken. Plain data, in plan coordinates.
import type { Point } from '../../grid/grid';
import { HALF_WALL } from '../../castle/measures';
import type { Level } from '../../player/level';
import { metres } from '../../scale';
import type { Maze } from './maze';
import { beamsOn } from './inside';
import { BORE, GLIMPSE } from './measures';

/** A thing of the heist's: what the words call it, where its foot is in the drawing's coordinates, and the room it stands in. */
export interface Thing {
  readonly name: string;
  readonly room: string;
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
  /** Whether it is what the whole heist is about. */
  readonly isGreat?: boolean;
  /** Whether it is Mouse who takes it, at the end of this very way. */
  readonly isNext?: boolean;
}
export interface Glimpse {
  readonly thing: Thing;
  /** Between which nodes of the way, and how far along from the first. */
  readonly between: readonly [number, number];
  readonly s: number;
  /** The crack, on the side of the way inside, and the way from the room into the wall. */
  readonly at: Point;
  readonly into: Point;
}

/** The top of a thing, over its foot; and what stops the look this near it is what it stands on, over whose edge that is still seen. */
const TOP = metres(0.16);
const ITS_OWN = metres(0.45);

/** The best crack of a way to see any of its things by: near it, and square to it, with nothing before it. */
export function glimpseOf(maze: Pick<Maze, 'nodes' | 'way' | 'beside' | 'base' | 'seed'>, things: readonly Thing[], level: Pick<Level, 'cast'>): (Glimpse & { readonly worth: number }) | undefined {
  let best: (Glimpse & { worth: number }) | undefined;
  maze.way.slice(1).forEach((to, i) => {
    const from = maze.way[i];
    const [a, b] = [maze.nodes[from].at, maze.nodes[to].at];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const rooms = maze.beside.filter((one) => (one.from === from && one.to === to) || (one.from === to && one.to === from)).flatMap((one) => one.rooms);
    // Not under a beam.
    const beams = beamsOn(maze, from, to);
    for (const thing of things) for (const { room, out: [ox, oy] } of rooms) {
      if (room !== thing.room) continue;
      for (let s = GLIMPSE.end; s <= long - GLIMPSE.end; s += GLIMPSE.each) {
        if (beams.some((beam) => Math.abs(beam - s) < GLIMPSE.each)) continue;
        const [x, y] = [a[0] + ((b[0] - a[0]) * s) / long, a[1] + ((b[1] - a[1]) * s) / long];
        // From just out of the wall, at the height of her eyes.
        const eye = [x + ox * (HALF_WALL + metres(0.03)), y + oy * (HALF_WALL + metres(0.03)), maze.base + BORE.eye];
        const [dx, dy, dz] = [thing.at.x - eye[0], -thing.at.z - eye[1], thing.at.y + TOP - eye[2]];
        const flat = Math.hypot(dx, dy);
        const far = Math.hypot(flat, dz);
        const round = Math.acos(Math.min(1, (dx * ox + dy * oy) / flat));
        if (far > GLIMPSE.far || flat < GLIMPSE.nearest || round > GLIMPSE.round) continue;
        const worth = (thing.isGreat ? GLIMPSE.great : 0) + GLIMPSE.nearer * (1 - far / GLIMPSE.far) - round;
        if (best && worth <= best.worth) continue;
        if (level.cast?.(eye[0], eye[2], -eye[1], dx / far, dz / far, -dy / far, far - ITS_OWN)) continue;
        best = { worth, thing, between: [from, to], s, at: [x + ox * BORE.half, y + oy * BORE.half], into: [-ox, -oy] };
      }
    }
  });
  return best;
}
