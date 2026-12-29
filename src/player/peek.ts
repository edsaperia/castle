// Peeking (#612): an eye, held, and the camera leans round a corner or out over a rail, so that one sees who is there without
// being seen; let go, and one is back. It is only the picture that goes: whoever peeks stands where they stood, as hidden as
// before, and it costs nothing but the time. Offered only where leaning shows somebody whom one does not see from there.
// Plain numbers over the level.
import { PEEK_KEY, type Deed } from '../deeds/deed';
import { metres } from '../scale';
import { ease, turnTo } from '../sums';
import type { FollowView } from './followCamera';
import type { Level } from './level';

export const PEEK = {
  /** So far to a side the head leans, the most first, for that sees the most of what is round there, that many ways round; and so far off anything it keeps. */
  leans: [metres(1.05), metres(0.75), metres(0.45)], round: 16, clearance: metres(0.14),
  /** Whoever is seen is within so far; and at least so far off, or there is nothing to lean for. */
  far: metres(16), near: metres(1.5),
  /** Not behind one's back: the cosine from the way one faces, of whoever is seen, and of the way that one leans. */
  ahead: -0.1, aside: -0.3,
  /** It is looked for so often, by one who has stood for so long; and what was found stays so long after, so that no button flickers. In seconds. */
  looks: 0.25, stands: 0.25, stays: 2,
  /** Standing: slower than this, in grid units a second. And a step further than this away, it is another place. */
  still: metres(0.2), step: metres(0.3),
  /** Leaning, one sees so much of somebody to a side of their middle, at the least. */
  well: metres(0.45),
  /** And better so much to each side, for he walks on. */
  wide: metres(1.3),
  /** The button is so far under their eyes, at the edge that they lean round: held, the thumb is not on whoever is looked at. */
  under: metres(0.8),
  /** Seconds to lean out, and back. */
  eases: 0.28,
} as const;

export interface Place { readonly x: number; readonly y: number; readonly z: number }

/** Whether nothing of the castle is between two places. */
function isClear(level: Pick<Level, 'cast'>, a: Place, b: Place): boolean {
  const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const far = Math.hypot(dx, dy, dz);
  return far < 1e-6 || level.cast?.(a.x, a.y, a.z, dx / far, dy / far, dz / far, far) === undefined;
}

/** Whether somebody is well to be seen from a place, and not only an ear past a jamb: their middle, and to either side or both. A sleeper has his bed's wall on one of them. */
function isSeenWell(level: Pick<Level, 'cast'>, eye: Place, at: Place, aside: number = PEEK.well): boolean {
  const flat = Math.max(1e-6, Math.hypot(at.x - eye.x, at.z - eye.z));
  const [ax, az] = [(-(at.z - eye.z) / flat) * aside, ((at.x - eye.x) / flat) * aside];
  return isClear(level, eye, at) && [-1, 1].some((side) => isClear(level, eye, { x: at.x + ax * side, y: at.y, z: at.z + az * side }));
}

/** Where to lean from `head`, which faces `yaw`, to see one of `seen` who is not to be seen from there nor from `camera`: the nearest of them. */
export function leanTo(level: Pick<Level, 'cast' | 'nearest'>, head: Place, yaw: number, seen: readonly Place[], camera?: Place, leans: readonly number[] = PEEK.leans): { eye: Place; sees: Place } | undefined {
  const [ax, az] = [-Math.sin(yaw), -Math.cos(yaw)];
  const away = (at: Place) => Math.hypot(at.x - head.x, at.y - head.y, at.z - head.z);
  const hidden = seen.filter((at) => {
    const far = away(at);
    const flat = Math.hypot(at.x - head.x, at.z - head.z);
    return far < PEEK.far && far > PEEK.near && ((at.x - head.x) * ax + (at.z - head.z) * az) / Math.max(1e-6, flat) > PEEK.ahead
      && !isClear(level, head, at) && !(camera && isClear(level, camera, at));
  }).sort((a, b) => away(a) - away(b));
  if (!hidden.length) return undefined;
  for (const lean of leans) {
    const eyes = Array.from({ length: PEEK.round }, (_, k): Place => { const way = yaw + (k / PEEK.round) * Math.PI * 2; return { x: head.x - Math.sin(way) * lean, y: head.y, z: head.z - Math.cos(way) * lean }; })
      .filter((eye) => ((eye.x - head.x) * ax + (eye.z - head.z) * az) / lean > PEEK.aside && !level.nearest(eye.x, eye.z, eye.y - PEEK.clearance, eye.y + PEEK.clearance, PEEK.clearance) && isClear(level, head, eye));
    for (const at of hidden) {
      const eye = eyes.find((one) => isSeenWell(level, one, at, PEEK.wide)) ?? eyes.find((one) => isSeenWell(level, one, at));
      if (eye) return { eye, sees: at };
    }
  }
  return undefined;
}

export interface PeekNow {
  /** Where their eyes are, which way they face, and how fast they go. */
  readonly head: Place;
  readonly yaw: number;
  readonly speed: number;
  /** Who there is to be seen, each where their middle is. */
  readonly seen: readonly Place[];
}

/** Of one player in one castle: what there is to peek at, the button, and the picture. */
export function createPeek(level: Pick<Level, 'cast' | 'nearest'>) {
  let found: { eye: Place; sees: Place; from: Place; left: number } | undefined;
  let [looked, stood, share, ring] = [0, 0, 0, 0];
  let isHeld = false;
  let camera: Place | undefined;
  /** What the picture is turned to, which goes with whoever is seen. */
  let turned: { yaw: number; pitch: number } | undefined;
  let last: (Place & { yaw: number; pitch: number }) | undefined;
  let wasOut = false;
  const deed = (): Deed | undefined => (found ? { id: 'peek', at: { ...found.eye, y: found.eye.y - PEEK.under }, word: 'Peek', shape: { kind: 'eye' }, gesture: { kind: 'hold' }, key: PEEK_KEY } : undefined);

  return {
    /** Whether they are leaning out, or on their way back. */
    get isOut() { return share > 0; },
    get isHeld() { return isHeld; },
    /** A picture later: the button, where there is somebody to be seen by leaning. */
    look({ head, yaw, speed, seen }: PeekNow, seconds: number): Deed | undefined {
      stood = speed < PEEK.still ? stood + seconds : 0;
      if (found && Math.hypot(head.x - found.from.x, head.y - found.from.y, head.z - found.from.z) > PEEK.step) found = undefined;
      looked -= seconds;
      if (isHeld && found) {
        // Leaning, one looks after whoever it is for as long as they are to be seen, and then after the next.
        const { eye, sees } = found;
        const now = seen.filter((at) => isClear(level, eye, at)).sort((a, b) => Math.hypot(a.x - sees.x, a.z - sees.z) - Math.hypot(b.x - sees.x, b.z - sees.z))[0];
        if (now) found = { ...found, sees: now };
        // He has gone on behind the corner: they lean after him, as far as one can.
        else if (looked <= 0) {
          looked = PEEK.looks;
          const next = leanTo(level, head, yaw, seen);
          if (next) found = { ...found, ...next };
        }
      } else if (looked <= 0 && stood >= PEEK.stands) {
        // One lean at a time, for the three of them at once are felt in a phone's picture; the one that does is looked at again.
        looked = PEEK.looks / PEEK.leans.length;
        const stands = found && { eye: found.eye, sees: seen.find((at) => !isClear(level, head, at) && !(camera && isClear(level, camera, at)) && isSeenWell(level, found!.eye, at)) };
        // Once it is there it stays where it is, for as long as it serves: from one side of a doorway to the other it was gone from under the thumb.
        if (stands) found = stands.sees ? { ...found!, sees: stands.sees, left: PEEK.stays } : found;
        else {
          const next = leanTo(level, head, yaw, seen, camera, [PEEK.leans[ring]]);
          if (next) found = { ...next, from: head, left: PEEK.stays };
          else ring = (ring + 1) % PEEK.leans.length;
        }
      }
      if (found && !isHeld && (found.left -= seconds) <= 0) found = undefined;
      return deed();
    },
    /** What the thumb does. */
    hold(is: boolean) { isHeld = is && found !== undefined; },
    /** The picture: `own` as it is without, or leaning out. */
    view<Own extends Omit<FollowView, 'distance' | 'isFirstPerson'> & Partial<FollowView>>(own: Own, seconds: number): Own {
      share = Math.min(1, Math.max(0, share + (isHeld && found ? seconds : -seconds) / PEEK.eases));
      if (share === 0) {
        camera = { x: own.x, y: own.y, z: own.z };
        [turned, wasOut] = [undefined, false];
        return own;
      }
      if (found) {
        const { eye, sees } = found;
        const [dx, dy, dz] = [sees.x - eye.x, sees.y - eye.y, sees.z - eye.z];
        const to = { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
        // It turns after them smoothly, and not from one to another at once.
        const k = 1 - Math.exp(-8 * seconds);
        turned = turned ? { yaw: turned.yaw + turnTo(turned.yaw, to.yaw) * k, pitch: turned.pitch + (to.pitch - turned.pitch) * k } : to;
        last = last && wasOut ? { x: last.x + (eye.x - last.x) * k, y: last.y + (eye.y - last.y) * k, z: last.z + (eye.z - last.z) * k, ...turned } : { ...eye, ...turned };
        wasOut = true;
      }
      if (!last) return own;
      const k = ease(share);
      const mix = (a: number, b: number) => a + (b - a) * k;
      return { ...own, x: mix(own.x, last.x), y: mix(own.y, last.y), z: mix(own.z, last.z), yaw: own.yaw + turnTo(own.yaw, last.yaw) * k, pitch: mix(own.pitch, last.pitch), body: (own.body ?? 1) * Math.max(0, 1 - 2 * k), ...(k > 0.5 && { distance: 0 }) };
    },
    /** Back at once, as when somebody else is played. */
    stop() { [found, isHeld, share, turned, camera] = [undefined, false, 0, undefined, undefined]; },
  };
}
export type Peek = ReturnType<typeof createPeek>;
