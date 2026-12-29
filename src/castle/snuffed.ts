// Which of the castle's candles have been put out, and stay out until the castle begins anew, and which fires burn low. Whoever puts one out says
// where it burns; the drawing of the flames and the light on the stone ask of each whether it still does. Plain data.
import type { BurnsLow } from './shutUp';

export interface Snuffed {
  /** Counts up with each change, for those who need only know that there was one. */
  readonly version: number;
  /** Puts out what burns in a room within `reach` of a place in plan. */
  put(room: string, x: number, y: number, reach: number): void;
  /** Puts out all that burns in a room, its tables' candles too: all but a fire on a hearth. */
  putRoom(room: string): void;
  /** Whether what burns at a place of a room has been put out. */
  has(room: string | null, x: number, y: number): boolean;
  /** Lets what burns within `reach` of a place burn at a share of its height and light, until it is told otherwise: lighting the candles again is nothing to it. */
  burn(room: string, x: number, y: number, reach: number, share: number): void;
  /** How much of what burns at a place is left: 1, less for a fire that burns low, and 0 for what is out. */
  shareOf(room: string | null, x: number, y: number): number;
  /** How many have been put out in a room, one at a time. */
  countIn(room: string): number;
  /** Lights them all again, or those of one room. */
  clear(room?: string): void;
}

/** A fire takes up so much of its hearth, from the middle of its light, in grid units. */
const HEARTH = 0.5;

/** What is left of a fire's light when it has burnt down to embers: then it has no flame. */
export const EMBERS = 0.12;

/** What is left of a fire in a room where somebody sleeps. */
const BANKED = 0.3;

/**
 * `fires` are the castle's fires on hearths: they burn on when their room is put out. In the rooms `asleep` nothing burns
 * from the start, nor once all is lit again, and a fire is banked: somebody sleeps there (sleepers.ts). `low` is how much
 * of each burns from the start in a house that is shut up (shutUp.ts).
 */
export function createSnuffed(fires: readonly { readonly room: string | null; readonly light: readonly [number, number, number]; /** Not banked: somebody sleeps by it. */ readonly isNightLight?: true }[] = [], asleep: ReadonlySet<string> = new Set(), low: BurnsLow = () => 1): Snuffed {
  const dark = new Set<string>();
  const isFire = (room: string, x: number, y: number) => fires.some((one) => one.room === room && Math.hypot(one.light[0] - x, one.light[1] - y) < HEARTH);
  const spots = new Map<string, { x: number; y: number; reach: number }[]>();
  const lows = new Map<string, { x: number; y: number; reach: number; share: number }>();
  let version = 0;
  const has = (room: string | null, x: number, y: number) => room !== null && (low(room, x, y) === 0 || (dark.has(room) || asleep.has(room)) && !isFire(room, x, y) || (spots.get(room) ?? []).some((one) => Math.hypot(one.x - x, one.y - y) < one.reach));
  return {
    get version() { return version; },
    put(room, x, y, reach) {
      spots.set(room, [...(spots.get(room) ?? []), { x, y, reach }]);
      version++;
    },
    putRoom(room) {
      if (dark.has(room)) return;
      dark.add(room);
      version++;
    },
    has,
    burn(room, x, y, reach, share) {
      const key = `${room} ${x} ${y}`;
      if ((lows.get(key)?.share ?? 1) === share) return;
      if (share === 1) lows.delete(key); else lows.set(key, { x, y, reach, share });
      version++;
    },
    shareOf(room, x, y) {
      if (has(room, x, y)) return 0;
      for (const [key, one] of lows) if (key.startsWith(`${room} `) && Math.hypot(one.x - x, one.y - y) < one.reach) return one.share;
      if (fires.some((one) => one.isNightLight && one.room === room && Math.hypot(one.light[0] - x, one.light[1] - y) < HEARTH)) return 1;
      return room !== null && asleep.has(room) ? BANKED : low(room, x, y);
    },
    countIn: (room) => spots.get(room)?.length ?? 0,
    clear(room) {
      if (room === undefined ? spots.size + dark.size === 0 : !spots.has(room) && !dark.has(room)) return;
      for (const all of [spots, dark]) if (room === undefined) all.clear(); else all.delete(room);
      version++;
    },
  };
}
