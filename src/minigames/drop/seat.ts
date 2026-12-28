// Where the drop is seen from: one place to a side of the way round, high enough to see all of it, that keeps still but for
// leaning after the bat, so that a player learns where everybody is. Plain data.
import type { DressedCastle } from '../../castle/dressCastle';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { Drop as Laid, Vec } from './lay';
import { onOval } from './space';

export interface Seat extends Vec { readonly yaw: number; readonly pitch: number }

type Drop = Omit<Laid, 'seat'>;

/** The picture reaches so far to each side of its middle, and up and down, as tangents, on a phone held sideways; with a margin inside that. */
const REACH = { wide: 1.12, high: 0.52 } as const;
/** Tried so many ways round the middle, so far out from the way's edge, and so high over the bat. */
const ROUND = 32;
const OUT = [-1.5, -0.5, 0.5, 1.5, 3, 4.5, 6].map(metres);
const OVER = [0.6, 1.4, 2.4, 3.6, 5, 7, 9].map(metres);
const CLEAR = metres(0.45);
/** The words are along the top of the picture: what matters is under them. */
const UNDER_WORDS = 0.6;
/** The stick and the button are in the lower corners: nobody who stands below may be under a thumb. */
const underThumb = (across: number, up: number) => Math.abs(across) > 0.55 && up < -0.15;
/** So far down is best: the floor is seen for what it is, and the bat not only from above. */
const LOOKS_DOWN = -0.62;
/** The way round is looked at in so many places. */
const LOOKED = 16;

/** How a place falls in the picture from a seat: across and up from the middle, as shares of the way to its edge, and how far off. */
export function inPicture({ x, y, z, yaw, pitch }: Seat, at: Vec): { across: number; up: number; ahead: number } {
  const [dx, dy, dz] = [at.x - x, at.y - y, at.z - z];
  const level = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
  const across = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const ahead = level * Math.cos(pitch) + dy * Math.sin(pitch);
  return { across: across / Math.max(1e-6, ahead) / REACH.wide, up: (dy * Math.cos(pitch) - level * Math.sin(pitch)) / Math.max(1e-6, ahead) / REACH.high, ahead };
}

/** A chandelier hides what is behind it, for so far round. */
const CHANDELIER = metres(1.3);
/** How far a place is from the line between two others. */
function offLine(at: Vec, from: Vec, to: Vec): number {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const k = Math.min(1, Math.max(0, ((at.x - from.x) * dx + (at.y - from.y) * dy + (at.z - from.z) * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(from.x + dx * k - at.x, from.y + dy * k - at.y, from.z + dz * k - at.z);
}
const seen = (level: Level, from: Vec, to: Vec): boolean => {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const far = Math.hypot(dx, dy, dz);
  return !level.cast?.(from.x, from.y, from.z, dx / far, dy / far, dz / far, far - 0.1);
};

/** A banner that hangs in the room, which nothing bumps into, but which hides what is behind it: the middle of its top, half its width as a way along it, and how far it hangs down. */
export interface Hung { readonly x: number; readonly y: number; readonly z: number; readonly half: readonly [x: number, z: number]; readonly high: number }
export const hungIn = ({ cloths }: Pick<DressedCastle, 'cloths'>, room: string | null): Hung[] => cloths.hung.filter((one) => one.room === room).map(({ at: [x, y, up], facing, width, height, cords }) => (
  { x, y: up, z: -y, half: [-Math.sin(facing) * width * 0.5, -Math.cos(facing) * width * 0.5], high: cords + height }));
/** Whether a banner is between two places. */
export function isBehind({ x, y, z, half: [hx, hz], high }: Hung, from: Vec, to: Vec): boolean {
  // Along the line, where it goes through the banner's own upright plane.
  const [nx, nz] = [hz, -hx];
  const [a, b] = [(from.x - x) * nx + (from.z - z) * nz, (to.x - x) * nx + (to.z - z) * nz];
  if (a * b >= 0) return false;
  const k = a / (a - b);
  const [px, py, pz] = [from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, from.z + (to.z - from.z) * k];
  return Math.abs((px - x) * hx + (pz - z) * hz) < hx * hx + hz * hz && py < y && py > y - high;
}

/** What has to be seen: the bat all round, and everybody who stands below, with where the guards walk to. */
function sights({ oval, friend, guards }: Drop): { bat: Vec[]; below: Vec[] } {
  const bat = Array.from({ length: LOOKED }, (_, i) => ({ ...onOval(oval, (i / LOOKED) * oval.length), y: oval.y }));
  // Their feet, where the ring and the mark are: whoever has those in sight has the rest.
  const up = metres(0.1);
  return { bat, below: [...(friend ? [friend] : []), ...guards.flatMap(({ from, to }) => [from, to])].map(({ x, y, z }) => ({ x, y: y + up, z })) };
}

/** The best seat there is: whence everybody below is seen, most of the bat's way, and all of it as large as can be; or none, where somebody would be out of sight. It stops every few milliseconds, for a page that has pictures to draw. */
export function* seatsFor(drop: Drop, level: Level, hung: readonly Hung[] = [], lamps: readonly Vec[] = []): Generator<void, Seat | undefined> {
  const { oval } = drop;
  const { bat, below } = sights(drop);
  const middle = { x: oval.x, y: oval.floor + (oval.y - oval.floor) * 0.42, z: oval.z };
  let best: { seat: Seat; score: number } | undefined;
  const isIn = (seat: Seat, one: Vec, isBelow: boolean) => {
    const { across, up, ahead } = inPicture(seat, one);
    return ahead > metres(1.6) && Math.abs(across) < (isBelow ? 0.88 : 1) && up > (isBelow ? -0.8 : -1) && up < UNDER_WORDS && !(isBelow && underThumb(across, up)) && seen(level, seat, one) && !hung.some((cloth) => isBehind(cloth, seat, one));
  };
  for (let k = 0; k < ROUND; k++) {
    const angle = (k / ROUND) * 2 * Math.PI;
    const [cx, cz] = [Math.cos(angle), Math.sin(angle)];
    // How far the way's edge is from its middle, that way.
    const along = angle - oval.along;
    const edge = 1 / Math.hypot(Math.cos(along) / oval.half[0], Math.sin(along) / oval.half[1]);
    yield;
    for (const out of OUT) for (const over of OVER) {
      const far = Math.max(metres(1), edge + out);
      const at = { x: oval.x + cx * far, y: oval.y + over, z: oval.z + cz * far };
      if (level.nearest(at.x, at.z, at.y - CLEAR, at.y + CLEAR, CLEAR)) continue;
      const [dx, dy, dz] = [middle.x - at.x, middle.y - at.y, middle.z - at.z];
      const seat = { ...at, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
      if (seat.pitch < -1.12) continue;
      if (!below.every((one) => isIn(seat, one, true))) continue;
      const share = bat.filter((one) => isIn(seat, one, false)).length / LOOKED;
      const score = 3 * share - 0.22 * Math.hypot(dx, dy, dz) - 0.6 * Math.abs(seat.pitch - LOOKS_DOWN) - 2.5 * below.filter((one) => lamps.some((lamp) => offLine(lamp, seat, one) < CHANDELIER)).length / below.length;
      if (!best || score > best.score + 1e-9) best = { seat, score };
    }
  }
  return best?.seat;
}

/** How far the look follows the bat from the middle of its way, as shares: the most that keeps everybody in the picture. */
const LOOKS = [0.32, 0.26, 0.2, 0.14, 0.07, 0];
/** Well in the picture: under the words, and not at its edges. */
const isWellIn = ({ across, up, ahead }: ReturnType<typeof inPicture>) => ahead > 0 && Math.abs(across) < 0.88 && up > -0.8 && up < UNDER_WORDS;

/** The seat as it leans after the bat: a little that way, but never so far that any of `keeps` is lost, whom what is held is for, nor the mark if it can be helped. */
export function leaning(seat: Seat, { oval }: Drop, at: Vec, keeps: readonly Vec[] = [], mark?: Vec): View {
  const [x, z] = [at.x - oval.x, at.z - oval.z];
  const looking = (looks: number): View => {
    const [lx, ly, lz] = [oval.x + x * looks - seat.x, oval.floor + (oval.y - oval.floor) * 0.42 - seat.y, oval.z + z * looks - seat.z];
    return { x: seat.x, y: seat.y, z: seat.z, yaw: Math.atan2(-lx, -lz), pitch: Math.atan2(ly, Math.hypot(lx, lz)) };
  };
  const most = (all: readonly Vec[]) => LOOKS.find((looks) => all.every((one) => isWellIn(inPicture(looking(looks), one))));
  return looking((mark && most([...keeps, mark])) ?? most(keeps) ?? 0);
}
