// Where in a castle the puzzle box is: on a block of stone in any room, on a metre of clear floor with room for Mouse on
// one side of it. Plain data, in the drawing's coordinates.
import type { OpenCastle } from '../../castle/createCastle';
import { isIndoors } from '../../castle/storeys';
import type { View } from '../../player/walk';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { EYE, STANDS, TOP } from './measures';

interface Vec { readonly x: number; readonly y: number; readonly z: number }
export interface BoxPlace {
  readonly room: string;
  /** The floor under the middle of the box, and which way its lid's right and far side lie. */
  readonly at: Vec;
  readonly right: { readonly x: number; readonly z: number };
  readonly away: { readonly x: number; readonly z: number };
  readonly stand: Vec & { readonly yaw: number };
  /** Over the lid, and behind Mouse's shoulder. */
  readonly over: View;
  readonly behind: View;
}

const LEVEL = metres(0.04);
/** What has to be clear round the box and round Mouse. */
const CLEAR = { box: metres(0.42), mouse: metres(0.26), high: metres(1.7) } as const;
const BEHIND = { back: metres(1.7), high: metres(1.45), side: metres(0.35), clear: metres(0.3), least: metres(1.15) } as const;
const ROOMS_LOOKED_AT = 24;

/** The view from one place to another. */
const looking = (from: Vec, to: Vec): View => ({ ...from, yaw: Math.atan2(from.x - to.x, from.z - to.z), pitch: Math.atan2(to.y - from.y, Math.hypot(to.x - from.x, to.z - from.z)) });

export function boxPlaceIn({ dressed: { storeys }, level }: Pick<OpenCastle, 'dressed' | 'level'>, seed: number, inRoom?: string): BoxPlace | undefined {
  const rng = createRng((seed * 5557) ^ 0x3b1);
  const rooms = storeys.plan.rooms.filter((room) => (inRoom === undefined ? room.kind === 'chamber' || room.kind === 'destinationRoom' : room.id === inRoom) && isIndoors(room))
    .map((room) => ({ room, order: rng() })).sort((a, b) => a.order - b.order).slice(0, ROOMS_LOOKED_AT);
  for (const { room } of rooms) {
    const height = (room.floor - 1) * 2;
    const spots = room.cells.flatMap((id) => { const [x, y] = storeys.cells.get(id)!.centre; return [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]].map(([dx, dy]) => ({ x: x + dx, z: -y + dy, order: rng() })); }).sort((a, b) => a.order - b.order);
    for (const { x, z } of spots) {
      const y = level.surfaceBelow(x, z, height + metres(0.6), height - metres(0.6));
      if (y === undefined || level.nearest(x, z, y + metres(0.06), y + CLEAR.high, CLEAR.box)) continue;
      const turn = Math.floor(rng() * 4);
      for (let k = 0; k < 4; k++) {
        const angle = ((turn + k) * Math.PI) / 2;
        const away = { x: -Math.round(Math.sin(angle)), z: -Math.round(Math.cos(angle)) };
        const right = { x: -away.z, z: away.x };
        const stand = { x: x - away.x * STANDS, y, z: z - away.z * STANDS, yaw: angle };
        const floor = level.surfaceBelow(stand.x, stand.z, y + metres(0.4), y - metres(0.4));
        if (floor === undefined || Math.abs(floor - y) > LEVEL || level.nearest(stand.x, stand.z, y + metres(0.06), y + CLEAR.high, CLEAR.mouse)) continue;
        const at = { x, y, z };
        const [out, up] = [Math.sin(EYE.tip) * EYE.far - EYE.beyond, Math.cos(EYE.tip) * EYE.far];
        const over: View = { x: x - away.x * out, y: y + TOP + up, z: z - away.z * out, yaw: angle, pitch: EYE.tip - Math.PI / 2 };
        // Behind Mouse as far as the room lets it, and not where that is hardly at all.
        const head = { x: stand.x, y: y + BEHIND.high, z: stand.z };
        const wanted = { x: -away.x * BEHIND.back + right.x * BEHIND.side, z: -away.z * BEHIND.back + right.z * BEHIND.side };
        const long = Math.hypot(wanted.x, wanted.z);
        const free = Math.max(0, Math.min(long, (level.cast?.(head.x, head.y, head.z, wanted.x / long, 0, wanted.z / long, long + BEHIND.clear)?.distance ?? Infinity) - BEHIND.clear));
        if (free < BEHIND.least) continue;
        const behind = looking({ x: head.x + (wanted.x / long) * free, y: head.y, z: head.z + (wanted.z / long) * free }, { x, y: y + TOP, z });
        return { room: room.id, at, right, away, stand, over, behind };
      }
    }
  }
  return undefined;
}
