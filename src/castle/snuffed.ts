// Which of the castle's candles have been put out, and stay out until the castle begins anew. Whoever puts one out says
// where it burns; the drawing of the flames and the light on the stone ask of each whether it still does. Plain data.
export interface Snuffed {
  /** Counts up with each change, for those who need only know that there was one. */
  readonly version: number;
  /** Puts out what burns in a room within `reach` of a place in plan. */
  put(room: string, x: number, y: number, reach: number): void;
  /** Whether what burns at a place of a room has been put out. */
  has(room: string | null, x: number, y: number): boolean;
  /** How many have been put out in a room. */
  countIn(room: string): number;
  /** Lights them all again, or those of one room. */
  clear(room?: string): void;
}

export function createSnuffed(): Snuffed {
  const spots = new Map<string, { x: number; y: number; reach: number }[]>();
  let version = 0;
  return {
    get version() { return version; },
    put(room, x, y, reach) {
      spots.set(room, [...(spots.get(room) ?? []), { x, y, reach }]);
      version++;
    },
    has: (room, x, y) => room !== null && (spots.get(room) ?? []).some((one) => Math.hypot(one.x - x, one.y - y) < one.reach),
    countIn: (room) => spots.get(room)?.length ?? 0,
    clear(room) {
      if (room === undefined ? spots.size === 0 : !spots.has(room)) return;
      if (room === undefined) spots.clear(); else spots.delete(room);
      version++;
    },
  };
}
