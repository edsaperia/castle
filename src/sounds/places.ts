// Where a sound is, as the player hears it: how loud, how far to one side, and whether through a wall. Plain numbers, in
// grid units, in the drawing's coordinates (y up).

export interface Spot { readonly x: number; readonly y: number; readonly z: number }
/** Where the player listens from, and which way they look: 0 is along -z, and it grows to the left. */
export interface Listener extends Spot { readonly yaw: number }

export interface Placed {
  /** A multiple of its loudness close by. */
  readonly gain: number;
  /** From -1, all to the left, to 1. */
  readonly side: number;
}

/** No sound is ever all in one ear. */
const MOST_SIDE = 0.8;

/** `near` is how far it is as loud as it gets, and past `far` it is not heard. */
export function placed(listener: Listener, at: Spot, near: number, far: number): Placed {
  const [dx, dy, dz] = [at.x - listener.x, at.y - listener.y, at.z - listener.z];
  const distance = Math.hypot(dx, dy, dz);
  if (distance >= far) return { gain: 0, side: 0 };
  const right = dx * Math.cos(listener.yaw) - dz * Math.sin(listener.yaw);
  // It dies as a sound does, and gently to nothing at the end of its reach.
  const gain = Math.min(1, near / Math.max(distance, 1e-6)) * Math.min(1, (4 * (far - distance)) / far);
  // Close by it is on both sides at once.
  return { gain, side: (MOST_SIDE * right) / Math.max(distance, near) };
}

/** A lamp that makes a sound, and the room it is in. */
export interface Source extends Spot { readonly room: string | null }

/** Up to `most` sources that are the loudest where the player is: first those of their own room, for a wall takes most of a sound. */
export function nearest<S extends Source>(sources: readonly S[], listener: Listener, room: string | undefined, far: number, most: number): S[] {
  const away = (one: S) => Math.hypot(one.x - listener.x, one.y - listener.y, one.z - listener.z) + (isThroughWall(one, room) ? far / 2 : 0);
  return sources.map((one) => ({ one, distance: away(one) })).filter(({ distance }) => distance < far)
    .sort((a, b) => a.distance - b.distance).slice(0, most).map(({ one }) => one);
}

/** The spot nearest to the listener. */
export function closest<S extends Spot>(spots: readonly S[], { x, y, z }: Spot): S | undefined {
  let [best, least] = [undefined as S | undefined, Infinity];
  for (const one of spots) {
    const far = (one.x - x) ** 2 + (one.y - y) ** 2 + (one.z - z) ** 2;
    if (far < least) [best, least] = [one, far];
  }
  return best;
}

export const isThroughWall = ({ room: own }: Pick<Source, 'room'>, room: string | undefined) => own !== (room ?? null);

/** Gives each of the wanted things a player, so that one that goes on being heard keeps its own. */
export function assign<S extends object>(now: readonly (S | undefined)[], wanted: readonly S[]): (S | undefined)[] {
  const next = now.map((own) => (own !== undefined && wanted.includes(own) ? own : undefined));
  for (const one of wanted) {
    if (next.includes(one)) continue;
    const free = next.indexOf(undefined);
    if (free >= 0) next[free] = one;
  }
  return next;
}
