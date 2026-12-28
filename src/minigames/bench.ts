// Where in a castle something can stand that Mouse works on from above, such as a puzzle box: in any room, on clear floor
// with room for Mouse on one side of it. Plain data, in the drawing's coordinates.
import { castIn } from '../play/bolts';
import { roomBehind } from './cameras';
import type { OpenCastle } from '../castle/createCastle';
import { isIndoors } from '../castle/storeys';
import type { Level } from '../player/level';
import type { View } from '../player/walk';
import { createRng } from '../rng';
import { metres } from '../scale';
import { underFinger } from './crane';
import { pieceOf, piecesOf } from './roomFacts';

interface Vec { readonly x: number; readonly y: number; readonly z: number }
/** What is to stand there: what has to be clear round its middle, how high its top is, how far back Mouse stands, and the eye over it: so far off what it looks at, tipped so far from straight down, and looking so far beyond the middle. */
export interface Bench { readonly clear: number; readonly top: number; readonly stands: number; readonly eye: { readonly far: number; readonly tip: number; readonly beyond: number } }
export interface BenchPlace {
  readonly room: string;
  /** The floor under its middle, and which way its right and its far side lie. */
  readonly at: Vec;
  readonly right: { readonly x: number; readonly z: number };
  readonly away: { readonly x: number; readonly z: number };
  readonly stand: Vec & { readonly yaw: number };
  /** Over its top, and behind Mouse's shoulder. */
  readonly over: View;
  readonly behind: View;
}

const LEVEL = metres(0.04);
/** What has to be clear round Mouse. */
const CLEAR = { mouse: metres(0.26), high: metres(1.7) } as const;
const BEHIND = { back: metres(1.7), high: metres(1.45), side: metres(0.35), clear: metres(0.3), least: metres(1.15) } as const;
const ROOMS_LOOKED_AT = 24;

/** The view from one place to another. */
const looking = (from: Vec, to: Vec): View => ({ ...from, yaw: Math.atan2(from.x - to.x, from.z - to.z), pitch: Math.atan2(to.y - from.y, Math.hypot(to.x - from.x, to.z - from.z)) });

/** The place of one on the floor at `at`, worked on by whoever looks the way `yaw` is; nothing where they could not stand, or not be seen there. `kept` may have what was measured of the room behind them. */
export function benchAt(level: Level, { top, stands, eye }: Bench, room: string, at: Vec, yaw: number, kept: (measured: () => number | undefined) => number | undefined = (measured) => measured()): BenchPlace | undefined {
  const { x, y, z } = at;
  const away = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const right = { x: -away.z, z: away.x };
  const stand = { x: x - away.x * stands, y, z: z - away.z * stands, yaw };
  const head = { x: stand.x, y: y + BEHIND.high, z: stand.z };
  const wanted = { x: -away.x * BEHIND.back + right.x * BEHIND.side, z: -away.z * BEHIND.back + right.z * BEHIND.side };
  const long = Math.hypot(wanted.x, wanted.z);
  // How far back there is room behind Mouse, where Mouse can stand there at all; and not where that is hardly any.
  const free = kept(() => {
    const floor = level.surfaceBelow(stand.x, stand.z, y + metres(0.4), y - metres(0.4));
    if (floor === undefined || Math.abs(floor - y) > LEVEL || level.nearest(stand.x, stand.z, y + metres(0.06), y + CLEAR.high, CLEAR.mouse)) return undefined;
    return roomBehind(castIn(level), head, { x: wanted.x / long, y: 0, z: wanted.z / long }, long, BEHIND.clear);
  });
  if (free === undefined || free < BEHIND.least) return undefined;
  const [out, up] = [Math.sin(eye.tip) * eye.far - eye.beyond, Math.cos(eye.tip) * eye.far];
  const over: View = { x: x - away.x * out, y: y + top + up, z: z - away.z * out, yaw, pitch: eye.tip - Math.PI / 2 };
  const behind = looking({ x: head.x + (wanted.x / long) * free, y: head.y, z: head.z + (wanted.z / long) * free }, { x, y: y + top, z });
  return { room, at, right, away, stand, over, behind };
}

export function benchPlaceIn({ dressed: { storeys }, level }: Pick<OpenCastle, 'dressed' | 'level'>, { clear, top, stands, eye }: Bench, seed: number, inRoom?: string): BenchPlace | undefined {
  const rng = createRng((seed * 5557) ^ 0x3b1);
  const rooms = storeys.plan.rooms.filter((room) => (inRoom === undefined ? room.kind === 'chamber' || room.kind === 'destinationRoom' : room.id === inRoom) && isIndoors(room))
    .map((room) => ({ room, order: rng() })).sort((a, b) => a.order - b.order).slice(0, ROOMS_LOOKED_AT);
  for (const { room } of rooms) {
    const height = (room.floor - 1) * 2;
    // What is measured of the room's floor is the same whatever stands there and whoever asks: it is kept, a spot at a time.
    const [floors, clears, behinds] = [piecesOf<number | undefined>(storeys, level, room.id, 'floor at a spot'), piecesOf<boolean>(storeys, level, room.id, 'clear round a spot'), piecesOf<number | undefined>(storeys, level, room.id, 'room behind one who stands')];
    const spots = room.cells.flatMap((id) => { const [x, y] = storeys.cells.get(id)!.centre; return [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]].map(([dx, dy]) => ({ x: x + dx, z: -y + dy, order: rng() })); }).sort((a, b) => a.order - b.order);
    for (const { x, z } of spots) {
      const y = pieceOf(floors, `${x} ${z}`, () => level.surfaceBelow(x, z, height + metres(0.6), height - metres(0.6)));
      if (y === undefined || !pieceOf(clears, `${x} ${z} ${clear}`, () => !level.nearest(x, z, y + metres(0.06), y + CLEAR.high, clear))) continue;
      const turn = Math.floor(rng() * 4);
      for (let k = 0; k < 4; k++) {
        const quarter = (turn + k) % 4;
        const found = benchAt(level, { clear, top, stands, eye }, room.id, { x, y, z }, (quarter * Math.PI) / 2, (measured) => pieceOf(behinds, `${x} ${z} ${quarter} ${stands}`, measured));
        if (found) return found;
      }
    }
  }
  return undefined;
}

/** The place on its top under one on the picture, from its middle: to the right, and away from Mouse. */
export function onBench({ at, right, away, over }: BenchPlace, { top }: Bench, on: { x: number; y: number }): { x: number; y: number } | undefined {
  const under = underFinger(over, on, at.y + top);
  if (!under) return undefined;
  const [dx, dz] = [under.x - at.x, under.z - at.z];
  return { x: dx * right.x + dz * right.z, y: dx * away.x + dz * away.z };
}
