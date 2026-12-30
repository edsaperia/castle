// The church to stand in with a headset, as plain numbers: its walls and windows, and where a player can stand. In metres:
// x is east, z is south and y is up. A cross: the nave from the door at the north, transepts to west and east, and the altar at the
// south, where the sun is. Twelve metres wide everywhere, so that every bay of its vault is a square.
export const HALF = 6;
export const NAVE = -42;
export const CHANCEL = 18;
export const ARM = 18;
export const HEIGHT = 20;
/** A gallery round three sides of the nave, with a stair up to each end of it by the crossing. */
export const GALLERY = { height: 5, thick: 0.35, inner: 3.5, end: -36, stairTop: -16, stairFoot: -7 };
export const PIER = { every: 4, wide: 0.7, thick: 0.5 };
export const ALTAR = { scale: 1.5, width: 3.3, depth: 1.35 };
export const CANDELABRA = [-2.6, 2.6].map((x) => ({ x, z: 15.4 }));

/** Its bays, by their middles. */
export const BAYS: readonly (readonly [x: number, z: number])[] = [[0, -36], [0, -24], [0, -12], [0, 0], [0, 12], [-12, 0], [12, 0]];

export interface WindowPlace { kind: 'pointed' | 'great' | 'rose'; /** To the right, as seen from inside. */ along: number; sill: number; width: number; height: number }
export interface Wall { x: number; z: number; /** The way it faces, as a turn from +z. */ turn: number; width: number; windows: readonly WindowPlace[] }

const [NORTH, SOUTH, WEST, EAST] = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
const pointed = (along: number, sill: number, width: number, height: number): WindowPlace => ({ kind: 'pointed', along, sill, width, height });
const lancet = (along: number) => pointed(along, 1.2, 1.3, 2.9);
/** Over the gallery, and under it but where the stair is. The lower ones are away from the piers. */
const naveWindows = (stairAt: -1 | 1) => [-12, 0, 12].flatMap((along) => [pointed(along, 7, 3, 8), ...(along === 12 * stairAt ? [] : [lancet(along)])]);
const tall = pointed(0, 4, 2.6, 9);

export const WALLS: readonly Wall[] = [
  { x: 0, z: NAVE, turn: NORTH, width: 12, windows: [lancet(-3.6), lancet(3.6), { kind: 'rose', along: 0, sill: 8, width: 6.5, height: 6.5 }] },
  // Seen from inside, the right of a west wall is its north end, and the right of an east wall its south.
  { x: -HALF, z: -24, turn: WEST, width: 36, windows: naveWindows(-1) },
  { x: HALF, z: -24, turn: EAST, width: 36, windows: naveWindows(1) },
  { x: -12, z: -HALF, turn: NORTH, width: 12, windows: [tall] },
  { x: 12, z: -HALF, turn: NORTH, width: 12, windows: [tall] },
  { x: -12, z: HALF, turn: SOUTH, width: 12, windows: [tall] },
  { x: 12, z: HALF, turn: SOUTH, width: 12, windows: [tall] },
  { x: -ARM, z: 0, turn: WEST, width: 12, windows: [pointed(0, 3, 4.5, 11)] },
  { x: ARM, z: 0, turn: EAST, width: 12, windows: [pointed(0, 3, 4.5, 11)] },
  { x: -HALF, z: 12, turn: WEST, width: 12, windows: [tall] },
  { x: HALF, z: 12, turn: EAST, width: 12, windows: [tall] },
  { x: 0, z: CHANCEL, turn: SOUTH, width: 12, windows: [{ kind: 'great', along: 0, sill: 4.2, width: 6, height: 11.5 }] },
];

export interface Place { x: number; y: number; z: number }
const ELBOW_ROOM = 0.4;
/** The highest that a foot is lifted at once. */
const STEP = 0.6;

export const isInside = (x: number, z: number, room = 0): boolean =>
  (Math.abs(x) <= HALF - room && z >= NAVE + room && z <= CHANCEL - room) || (Math.abs(x) <= ARM - room && Math.abs(z) <= HALF - room);

const solids = [
  ...[0, 1, 2, 3, 4, 5].flatMap((k) => [-1, 1].map((side) => ({ x: side * GALLERY.inner, z: GALLERY.end + k * PIER.every, wide: PIER.thick, long: PIER.wide }))),
  { x: 0, z: CHANCEL - ALTAR.depth / 2, wide: ALTAR.width, long: ALTAR.depth },
  ...CANDELABRA.map(({ x, z }) => ({ x, z, wide: 0.3, long: 0.3 })),
];

export const stairHeight = (z: number): number =>
  GALLERY.height * Math.min(1, Math.max(0, (GALLERY.stairFoot - z) / (GALLERY.stairFoot - GALLERY.stairTop)));

/** The height of the floor, stair or gallery that somebody at height `y` stands on here; nothing where they cannot. */
export function standAt(x: number, z: number, y: number): number | undefined {
  if (!isInside(x, z, ELBOW_ROOM)) return undefined;
  const aside = Math.abs(x);
  const { inner, end, stairTop, stairFoot, height } = GALLERY;
  const isInStrip = aside >= inner + 0.3 && aside <= HALF;
  const heights: number[] = [];
  const isStair = z > stairTop - 0.3 && z < stairFoot && aside > inner - 0.3 && aside <= HALF;
  const isSolid = solids.some((solid) => Math.abs(x - solid.x) < solid.wide / 2 + 0.25 && Math.abs(z - solid.z) < solid.long / 2 + 0.25);
  if (!isStair && !isSolid) heights.push(0);
  if (isInStrip && z > stairTop && z < stairFoot) heights.push(stairHeight(z));
  if (z <= end - 0.3 || (isInStrip && z <= stairTop)) heights.push(height);
  return heights.find((at) => Math.abs(at - y) <= STEP);
}

/** Takes a step, or as much of it as there is room for, sliding along what is in the way. */
export function walkBy(from: Place, step: { x: number; z: number }): Place {
  for (const [x, z] of [[from.x + step.x, from.z + step.z], [from.x + step.x, from.z], [from.x, from.z + step.z]]) {
    const y = standAt(x, z, from.y);
    if (y !== undefined) return { x, y, z };
  }
  return from;
}
