// Which of the castle's candles have been put out, and stay out until the castle begins anew. Whoever puts one out says
// where it burns; the drawing of the flames and the light on the stone ask of each whether it still does. Plain data.
export interface Snuffed {
  /** Counts up with each change, for those who need only know that there was one. */
  readonly version: number;
  /** Puts out what burns in a room within `reach` of a place in plan. */
  put(room: string, x: number, y: number, reach: number): void;
  /** Puts out all that burns in a room, its tables' candles too: all but a fire on a hearth. */
  putRoom(room: string): void;
  /** Whether what burns at a place of a room has been put out. */
  has(room: string | null, x: number, y: number): boolean;
  /** How many have been put out in a room, one at a time. */
  countIn(room: string): number;
  /** Lights them all again, or those of one room. */
  clear(room?: string): void;
}

/** A fire takes up so much of its hearth, from the middle of its light, in grid units. */
const HEARTH = 0.5;

/** `fires` are the castle's fires on hearths: they burn on when their room is put out. */
export function createSnuffed(fires: readonly { readonly room: string | null; readonly light: readonly [number, number, number] }[] = []): Snuffed {
  const dark = new Set<string>();
  const isFire = (room: string, x: number, y: number) => fires.some((one) => one.room === room && Math.hypot(one.light[0] - x, one.light[1] - y) < HEARTH);
  const spots = new Map<string, { x: number; y: number; reach: number }[]>();
  let version = 0;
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
    has: (room, x, y) => room !== null && (dark.has(room) && !isFire(room, x, y) || (spots.get(room) ?? []).some((one) => Math.hypot(one.x - x, one.y - y) < one.reach)),
    countIn: (room) => spots.get(room)?.length ?? 0,
    clear(room) {
      if (room === undefined ? spots.size + dark.size === 0 : !spots.has(room) && !dark.has(room)) return;
      for (const all of [spots, dark]) if (room === undefined) all.clear(); else all.delete(room);
      version++;
    },
  };
}
