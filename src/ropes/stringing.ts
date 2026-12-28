// Where a rope can be pulled tight across a drop, from an edge that somebody stands at to the top of something beyond it: a
// battlement, a wall or a roof. Whoever goes along it later needs the air over it, and a floor to stand on at each end.
import type { Level } from '../player/level';
import { BODY_HEIGHT, STEP_HEIGHT } from '../player/measures';
import { fits } from '../play/body';
import { add, length, sub, vec, type Vec } from '../play/vec';
import { metres } from '../scale';
import { lieOf, type CastleRope, type RopeEnd } from './ropes';

export const ACROSS = {
  /** From one end to the other. */
  least: metres(4.5), most: metres(16),
  /** The far end may be so far over the near one, and so far under it, for each metre across. */
  up: 0.18, down: 0.7,
  /** It is this far down from most of it, or it is no way over anything. */
  drop: metres(3),
  /** Whoever goes along it has so much air to each side, but for so near each end. */
  clear: metres(0.42), ends: metres(0.9),
  /** One steps down from an end within so far, and no further down than this. */
  steps: metres(1.6), stepDown: metres(1.4),
} as const;

/** From one that is not left yet. */
export type Strung = Omit<CastleRope, 'id'>;
const hook = (at: Vec): RopeEnd => ({ at, by: 'hook' });

/** Whether nobody would meet anything as they go along it, or under their paws as they hang from it. */
export function isBare(level: Level, from: Vec, to: Vec): boolean {
  const way = sub(to, from);
  const long = length(way);
  const steps = Math.ceil(long / metres(0.4));
  for (let i = 0; i <= steps; i++) {
    const { x, y, z } = add(from, way, (ACROSS.ends + ((long - ACROSS.ends * 2) * i) / steps) / long);
    if (level.nearest(x, z, y - metres(0.3), y + BODY_HEIGHT, ACROSS.clear)) return false;
  }
  return true;
}

/** Off an end, going on the way one was going: the nearest floor. */
function standBeyond(level: Level, end: Vec, x: number, z: number): Vec | undefined {
  for (let far = metres(0.35); far <= ACROSS.steps; far += metres(0.15)) {
    const [ax, az] = [end.x + x * far, end.z + z * far];
    const y = level.surfaceBelow(ax, az, end.y + STEP_HEIGHT, end.y - ACROSS.stepDown);
    if (y !== undefined && fits(level, vec(ax, y, az))) return vec(ax, y, az);
  }
  return undefined;
}

/** A rope from `near`, by where one stands, straight across along a level way to the first thing whose top it can lie on. */
export function ropeAcross(level: Level, stand: Vec, near: Vec, way: Vec): Strung | undefined {
  let tries = 0;
  for (let far = ACROSS.least; far <= ACROSS.most && tries < 8; far += metres(0.3)) {
    const [x, z] = [near.x + way.x * far, near.z + way.z * far];
    const top = level.surfaceBelow(x, z, near.y + far * ACROSS.up, near.y - far * ACROSS.down);
    if (top === undefined) continue;
    const end = vec(x, top + metres(0.08), z);
    // Over a drop, for most of the way.
    let over = 0;
    for (let i = 1; i <= 7; i++) {
      const { x: ax, y, z: az } = add(near, sub(end, near), i / 8);
      if (level.surfaceBelow(ax, az, y - metres(0.1), y - ACROSS.drop) === undefined) over++;
    }
    if (over < 5) continue;
    const beyond = standBeyond(level, end, way.x, way.z);
    if (!beyond) continue;
    // What is in the way of this one is in the way of most beyond it.
    tries++;
    if (!isBare(level, near, end)) continue;
    const isDown = near.y >= end.y;
    return { ends: isDown ? [hook(near), hook(end)] : [hook(end), hook(near)], stands: isDown ? { top: stand, foot: beyond } : { top: beyond, foot: stand } };
  }
  return undefined;
}

/** What one who goes along it needs: from which end to which, how far down it is under the middle, and the floor they come to. `from` is where they stand. */
export interface Along { readonly from: Vec; readonly to: Vec; readonly drop: number; readonly lands: Vec }
export function alongRope(level: Pick<Level, 'surfaceBelow'>, rope: Strung, from: Vec): Along | undefined {
  if (!rope.stands || lieOf(rope) === 'hangs') return undefined;
  const { ends: [high, low], stands: { top, foot } } = rope;
  const isFromTop = length(sub(from, top)) <= length(sub(from, foot));
  const middle = add(high.at, sub(low.at, high.at), 0.5);
  const under = level.surfaceBelow(middle.x, middle.z, middle.y, middle.y - 200);
  return { from: (isFromTop ? high : low).at, to: (isFromTop ? low : high).at, drop: under === undefined ? 200 : middle.y - under, lands: isFromTop ? foot : top };
}
