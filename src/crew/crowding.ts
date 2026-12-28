// Those of the crew who are not being played, when they stand near the camera: whoever plays Mouse had Fox filling the
// picture. The more of it one of them would take, the less of them is drawn. Plain numbers, with no browser.
import { metres } from '../scale';
import type { View } from '../player/walk';

/** Half as wide as one of them, ears and tail and all, and as tall. */
const [HALF, TALL] = [metres(0.35), metres(1.75)];
/** Taking this share of the picture they are drawn whole, some 2.5 m off, and at the second not at all, at a little over a metre. */
export const CROWDS = { whole: 0.055, gone: 0.1 } as const;
/** So near the camera they are not drawn, wherever they stand: a tail or an ear is in the picture still. */
const NEAREST = metres(0.6);
/** Standing between the camera and whoever is played, this near to the line between them, they are drawn no more than this. */
const BEFORE = { all: metres(0.35), none: metres(0.6), least: 0.12 } as const;
/** The share of what is left to change after a second. */
const EASES = Math.exp(-9);

/** The share of the picture that somebody with their feet at a place takes, `high` being half of its height in radians, and `wide` how much wider it is than high. */
export function shareTaken(seen: View, at: { x: number; y: number; z: number }, high: number, wide: number): number {
  const [dx, dy, dz] = [at.x - seen.x, at.y - seen.y, at.z - seen.z];
  const [right, level] = [Math.cos(seen.yaw) * dx - Math.sin(seen.yaw) * dz, -Math.sin(seen.yaw) * dx - Math.cos(seen.yaw) * dz];
  const [sin, cos] = [Math.sin(seen.pitch), Math.cos(seen.pitch)];
  /** Where a height over their feet is in the picture, from -1 to 1 for what is in it, and how far off along the look. */
  const seenAt = (over: number) => {
    const ahead = level * cos + (dy + over) * sin;
    return { up: ((dy + over) * cos - level * sin) / Math.max(ahead, 1e-3) / Math.tan(high), ahead };
  };
  const [foot, head, middle] = [seenAt(0), seenAt(TALL), seenAt(TALL / 2)];
  if (middle.ahead < -HALF) return 0;
  const across = Math.max(middle.ahead, metres(0.1)) * Math.tan(high) * wide;
  const within = (value: number) => Math.min(1, Math.max(-1, value));
  // Of one so near that the feet are behind the picture, all below is taken.
  const low = foot.ahead <= 1e-3 ? -1 : within(foot.up);
  return Math.max(0, within((right + HALF) / across) - within((right - HALF) / across)) * Math.max(0, within(head.up) - low) / 4;
}

/** How much of them there may be for whoever is played to be seen past them. */
function pastThem(seen: View, at: { x: number; z: number }, player: { x: number; z: number }): number {
  const [dx, dz] = [player.x - seen.x, player.z - seen.z];
  const far = Math.hypot(dx, dz);
  const along = ((at.x - seen.x) * dx + (at.z - seen.z) * dz) / Math.max(far, 1e-6);
  if (along <= 0 || along >= far) return 1;
  const off = Math.abs((at.x - seen.x) * dz - (at.z - seen.z) * dx) / far;
  return BEFORE.least + (1 - BEFORE.least) * Math.min(1, Math.max(0, (off - BEFORE.all) / (BEFORE.none - BEFORE.all)));
}

/** How much of them to draw now, from 1, whole, to 0; `before` is how much it was, `seconds` ago. One who does something there, and does not only wait, is there to be seen, and goes only where the camera all but touches them. */
export function drawnBeside(seen: View, at: { x: number; y: number; z: number }, high: number, wide: number, onlyWaits: boolean, player: { x: number; z: number }, before: number | undefined, seconds: number): number {
  const isAtCamera = Math.hypot(at.x - seen.x, at.z - seen.z) < NEAREST && Math.abs(at.y + TALL / 2 - seen.y) < TALL;
  const share = !onlyWaits ? 1 : Math.min(1, Math.max(0, (CROWDS.gone - shareTaken(seen, at, high, wide)) / (CROWDS.gone - CROWDS.whole)));
  const want = isAtCamera ? 0 : Math.min(share * share * (3 - 2 * share), onlyWaits ? pastThem(seen, at, player) : 1);
  return before === undefined ? want : want - (want - before) * EASES ** seconds;
}
