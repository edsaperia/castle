// The way of whoever comes to look at the wheel: from a door of the gate hall that leads on indoors, cell by cell round the
// wheel, to a place before its open side.
import { isIndoors, isRoom, type Storeys } from '../../castle/storeys';
import type { Vec } from '../../clatter/clatter';
import type { Level } from '../../player/level';
import { metres } from '../../scale';

/** His body, which nothing on the way touches; and he has so far to come at least and at most. */
const BODY = metres(0.28);
const FAR = { least: metres(2.5), most: metres(14) } as const;
/** He is first seen so far beyond the door. */
const BEYOND = metres(0.7);

/** Whether he can walk straight from the one place to the other. */
function isClear(level: Level, a: Vec, b: Vec): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / metres(0.25)));
  for (let i = 0; i <= steps; i++) {
    const [x, z] = [a.x + ((b.x - a.x) * i) / steps, a.z + ((b.z - a.z) * i) / steps];
    if (level.nearest(x, z, a.y + metres(0.3), a.y + metres(1.5), BODY)) return false;
  }
  return true;
}

/** The shortest one to one of `ends`, as places to walk to one after another; nothing where there is no way in that is clear. */
export function wayToLook({ plan, cells, at: roomAt }: Pick<Storeys, 'plan' | 'cells' | 'at'>, level: Level, hall: string, ends: readonly Vec[]): Vec[] | undefined {
  const own = plan.rooms.find(({ id }) => id === hall);
  if (!own) return undefined;
  const { y } = ends[0];
  const middle = (cell: string): Vec => { const [x, north] = cells.get(cell)!.centre; return { x, y, z: -north }; };
  const mine = new Set(own.cells);
  // Out from where he looks from, to the nearest doors.
  type Reached = { cell: string; way: Vec[]; far: number };
  const open: Reached[] = ends.flatMap((end) => [...mine].filter((cell) => isClear(level, middle(cell), end)).map((cell) => ({ cell, way: [middle(cell), end], far: Math.hypot(middle(cell).x - end.x, middle(cell).z - end.z) })));
  const done = new Set<string>();
  while (open.length) {
    open.sort((a, b) => a.far - b.far);
    const { cell, way, far } = open.shift()!;
    if (done.has(cell) || far > FAR.most) continue;
    done.add(cell);
    for (const { floor, kind, between, edge: [[ax, ay], [bx, by]] } of plan.openings) {
      if (floor !== own.floor || kind === 'open' || !between.includes(cell)) continue;
      const other = between.find((one) => !mine.has(one));
      const room = other === undefined ? undefined : roomAt(floor, other);
      if (!isRoom(room) || !isIndoors(room) || room.id === hall) continue;
      const door = { x: (ax + bx) / 2, y, z: -(ay + by) / 2 };
      const [dx, dz] = [door.x - way[0].x, door.z - way[0].z];
      const long = Math.hypot(dx, dz);
      const from = { x: door.x + (dx / long) * BEYOND, y, z: door.z + (dz / long) * BEYOND };
      if (far + long + BEYOND >= FAR.least && isClear(level, way[0], from)) return [from, ...way];
    }
    for (const { beyond } of cells.get(cell)!.sides) if (beyond && mine.has(beyond) && !done.has(beyond) && isClear(level, middle(beyond), way[0])) {
      const next = middle(beyond);
      open.push({ cell: beyond, way: [next, ...way], far: far + Math.hypot(next.x - way[0].x, next.z - way[0].z) });
    }
  }
  return undefined;
}
