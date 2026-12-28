// Where one who goes along a level way (`way.ts`) is seen from: behind them, from where they, from top to toe, and what comes
// next are in sight, and no wall or open door is between. In the drawing's coordinates; along the way in metres.
import { castIn } from '../play/bolts';
import { roomBehind } from './cameras';
import type { Level } from '../player/level';
import type { View } from '../player/walk';
import { metres } from '../scale';
import { turnTo } from '../sums';
import { bowSeat } from './bowSeat';
import { along, type LevelWay } from './way';

interface Place { readonly x: number; readonly y: number; readonly z: number }
/** So high over the floor, so far to one side, and a place chosen anew for each so far along. */
const [HIGH, BESIDE, EACH] = [2.05, 0.75, 0.5];
const OFF_STONE = metres(0.25);

/** Gives the place for anyone so far along. Each is looked for once, as it is come to. `next` is what else is to be seen from there. */
export function createSeats(way: LevelWay, level: Pick<Level, 'cast'>, next: (s: number) => { readonly s: number; readonly y: number }): (s: number) => Place {
  const place = (at: number, y: number): Place => { const { x, z } = along(way, Math.min(way.length, at)); return { x, y: way.floor + metres(y), z }; };
  /** A place a little way off another, as far as there is no stone. */
  function off(from: Place, dx: number, dz: number, far: number): Place {
    const free = roomBehind(castIn(level), from, { x: dx, y: 0, z: dz }, far, OFF_STONE);
    return { x: from.x + dx * free, y: from.y, z: from.z + dz * free };
  }
  function sees(from: Place, to: Place) {
    const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
    const far = Math.max(1e-3, Math.hypot(dx, dy, dz));
    return (level.cast?.(from.x, from.y, from.z, dx / far, dy / far, dz / far, far)?.distance ?? Infinity) >= far - metres(0.1);
  }
  const seats = new Map<number, Place>();
  function seat(k: number): Place {
    const known = seats.get(k);
    if (known) return known;
    const s = Math.min(way.length, k * EACH);
    const { ceiling } = along(way, s);
    const after = next(s);
    const wants = [[place(s, 1.7), 3], [place(s, 0.9), 2], [place(s, Math.min(2.6, ceiling - 0.4)), 2], [place(s + 0.8, 1.8), 1], [place(after.s, after.y), 1.5]] as const;
    let best: { at: Place; worth: number } | undefined;
    for (const back of [3.5, 2.8, 2.2, 1.7]) for (const side of [BESIDE, 0, -BESIDE]) {
      const on = along(way, Math.max(0, s - back));
      let at: Place = { x: on.x, y: way.floor + metres(Math.min(HIGH + (ceiling > 4.5 ? 0.7 : 0), on.ceiling - 0.4)), z: on.z };
      // Before the way begins, straight back from there; and a little to one side, to see how far off things are.
      if (s < back) at = off(at, Math.sin(on.yaw), Math.cos(on.yaw), metres(back - s));
      if (side) at = off(at, Math.cos(on.yaw) * Math.sign(side), -Math.sin(on.yaw) * Math.sign(side), metres(Math.abs(side)));
      const far = Math.hypot(at.x - wants[0][0].x, at.z - wants[0][0].z);
      // Too near, there is nothing in the picture but them.
      const worth = wants.reduce((sum, [to, much]) => sum + (sees(at, to) ? much : 0), 0) + Math.min(3.5, far * 2) * 0.5 - (far < metres(1.4) ? 3 : 0) + (side > 0 ? 0.1 : 0);
      if (!best || worth > best.worth) best = { at, worth };
    }
    seats.set(k, best!.at);
    return best!.at;
  }
  return (s) => {
    const k = Math.max(0, Math.floor(s / EACH));
    const [a, b, part] = [seat(k), seat(k + 1), Math.min(1, Math.max(0, s / EACH - k))];
    return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, z: a.z + (b.z - a.z) * part };
  };
}

/**
 * The eye that chases one along a way (the echo's and the swing's): it goes towards the seat for where they are, and once
 * they are down to bow, to the seat it is seen from, by a cut where stone is between.
 */
export function createChase(level: Pick<Level, 'cast'>, ends: Place) {
  let eye: View | undefined;
  let box: (Place & { readonly isCut: boolean }) | undefined;
  return {
    /** Where it is now, once it has been anywhere. */
    get eye(): View | undefined { return eye; },
    /** Where the eye is to be now: towards `seat()`, so fast, or towards the bow's seat once `isDown`. */
    from(seconds: number, isDown: boolean, seat: () => Place, follows: number): Place {
      if (isDown && eye && !box) {
        box = bowSeat(level, ends, eye);
        // With stone on the way there, it is a cut.
        if (box.isCut) eye = { ...eye, x: box.x, y: box.y, z: box.z, yaw: Math.atan2(box.x - ends.x, box.z - ends.z) };
      }
      const at = box ?? seat();
      const smooth = 1 - Math.exp(-follows * seconds);
      return eye ? { x: eye.x + (at.x - eye.x) * smooth, y: eye.y + (at.y - eye.y) * smooth, z: eye.z + (at.z - eye.z) * smooth } : at;
    },
    /** The eye there, turned towards where it would look, quickly but not at once. */
    turn(seconds: number, from: Place, yaw: number, pitch: number): View {
      const turns = 1 - Math.exp(-8 * seconds);
      return (eye = eye ? { ...from, yaw: eye.yaw + turnTo(eye.yaw, yaw) * turns, pitch: eye.pitch + (pitch - eye.pitch) * turns } : { ...from, yaw, pitch });
    },
  };
}
