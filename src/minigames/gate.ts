// A grille across a doorway of the room that something is worked in, which goes up once it is done: where it is, and where
// it is seen to go up from. Plain data, in the drawing's coordinates.
import type { OpenCastle } from '../castle/createCastle';
import type { ShutWay } from '../castle/shutWays';
import type { ArchedWay } from '../doorFitting';
import { wayThrough } from '../castle/measures';
import { castIn } from '../play/bolts';
import type { View } from '../player/walk';
import { metres } from '../scale';
import type { BenchPlace } from './bench';

export interface Gate {
  /** The room beyond it. */
  readonly into: string;
  /** The middle of the doorway's foot, and the way across it, as a turn about the upright. */
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
  readonly yaw: number;
  readonly way: ArchedWay;
  /** From in the room, straight before it. */
  readonly seen: View;
  /** Nobody goes through while it is down. */
  readonly shuts: ShutWay;
}

/** It is looked at from so high, and from no nearer and no further than this; and never from closer to a wall. */
const SEEN = { high: metres(1.5), least: metres(2.2), most: metres(4.2), clear: metres(0.35) } as const;
/** A doorway with a door shut in it would hide its grille: it has to be open so far to either side. */
const THROUGH = metres(1.4);
/** Not a doorway that the bench or Mouse stands in. */
const APART = metres(1.5);

/** The grille in the doorway of the bench's room into `into`, or into any other if none is named; nothing if there is none, or it could not be seen. */
export function gateIn({ dressed: { storeys }, level }: Pick<OpenCastle, 'dressed' | 'level'>, place: BenchPlace, into?: string): Gate | undefined {
  if (!level.cast) return undefined;
  const cast = castIn(level);
  const roomAt = (floor: number, cell: string) => { const filling = storeys.at(floor, cell); return typeof filling === 'object' ? filling : undefined; };
  for (const { floor, kind, between, edge: [[px, py], [qx, qy]] } of storeys.plan.openings) {
    const rooms = between.map((cell) => roomAt(floor, cell)?.id);
    const other = rooms.find((room) => room !== place.room);
    if (kind !== 'doorway' || !rooms.includes(place.room) || !other || (into !== undefined && other !== into)) continue;
    const at = { x: (px + qx) / 2, y: place.at.y, z: -(py + qy) / 2 };
    const long = Math.hypot(qx - px, qy - py);
    const across = { x: (qx - px) / long, z: -(qy - py) / long };
    // Out of it, into the room that the bench is in.
    const own = storeys.cells.get(between[rooms.indexOf(place.room)])!.centre;
    const side = Math.sign((own[0] - at.x) * -across.z + (-own[1] - at.z) * across.x);
    const out = { x: -across.z * side, y: 0, z: across.x * side };
    const foot = level.surfaceBelow(at.x, at.z, at.y + metres(0.4), at.y - metres(0.4));
    if (foot === undefined || Math.abs(foot - at.y) > metres(0.06)) continue;
    if ([place.at, place.stand].some((one) => Math.hypot(one.x - at.x, one.z - at.z) < APART)) continue;
    const eyeAt = (far: number) => ({ x: at.x + out.x * far, y: at.y + SEEN.high, z: at.z + out.z * far });
    // Open right through it, and on into the room to where it is seen from.
    const beyond = { ...eyeAt(-THROUGH), y: at.y + metres(0.8) };
    const free = cast(beyond, out, THROUGH + SEEN.most + SEEN.clear)?.distance ?? Infinity;
    const high = cast(eyeAt(0), out, SEEN.most + SEEN.clear)?.distance ?? Infinity;
    const far = Math.min(SEEN.most, free - THROUGH - SEEN.clear, high - SEEN.clear);
    if (far < SEEN.least) continue;
    const eye = eyeAt(far);
    const way = wayThrough('doorway', long);
    return {
      into: other, at, way,
      yaw: Math.atan2(-across.z, across.x),
      seen: { ...eye, yaw: Math.atan2(out.x, out.z), pitch: Math.atan2(at.y + metres(0.95) - eye.y, far) },
      shuts: { at: [at.x, -at.z, at.y], out: [out.x, -out.z], half: way.width / 2, high: way.top, thick: metres(0.08), wants: 'works', stuff: 'iron' },
    };
  }
  return undefined;
}
