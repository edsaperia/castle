// Where one who takes a bow is seen from: a place round them with nothing between, as near as can be to where the eye is.
import { castIn } from '../play/bolts';
import { roomBehind } from './cameras';
import type { Level } from '../player/level';
import { metres } from '../scale';

interface Place { readonly x: number; readonly y: number; readonly z: number }
/** Seen from so far, at the height of the chest, with so much clear to each side of the one who bows. */
const [FAR, CHEST, WIDE, OFF_STONE] = [metres(2.8), metres(0.8), metres(0.35), metres(0.25)];

/** `isCut` is where there is stone on the eye's way there. */
export function bowSeat(level: Pick<Level, 'cast'>, ends: Place, eye: Place): Place & { readonly isCut: boolean } {
  const now = Math.atan2(eye.x - ends.x, eye.z - ends.z);
  const y = ends.y + CHEST;
  const all = Array.from({ length: 24 }, (_, i) => {
    const way = now + (i * Math.PI) / 12;
    const [dx, dz] = [Math.sin(way), Math.cos(way)];
    // As far as there is room for all of them: at their middle and to each side.
    const far = Math.min(...[-WIDE, 0, WIDE].map((side) => roomBehind(castIn(level), { x: ends.x + dz * side, y, z: ends.z - dx * side }, { x: dx, y: 0, z: dz }, FAR, OFF_STONE)));
    const off = Math.abs(Math.atan2(Math.sin(way - now), Math.cos(way - now)));
    return { x: ends.x + dx * far, y: y + metres(0.15), z: ends.z + dz * far, worth: far / FAR - off * 0.12 };
  });
  const { worth: _, ...best } = all.reduce((a, b) => (b.worth > a.worth ? b : a));
  const [dx, dy, dz] = [best.x - eye.x, best.y - eye.y, best.z - eye.z];
  const far = Math.hypot(dx, dy, dz);
  return { ...best, isCut: far > 0.01 && (level.cast?.(eye.x, eye.y, eye.z, dx / far, dy / far, dz / far, far)?.distance ?? Infinity) < far };
}
