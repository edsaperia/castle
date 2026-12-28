// A doorway that one of the crew's games is played before, on their way through a castle: Dog's tug on a portcullis's chain,
// and her ram at what shuts one.
import { wayThrough } from '../castle/measures';
import { isIndoors, type Storeys } from '../castle/storeys';
import type { ArchedWay } from '../doorFitting';
import type { Room } from '../floorplan/floorPlan';
import type { Vec } from '../play/vec';
import type { Level } from '../player/level';
import { metres } from '../scale';
import type { OnTheWay } from './barge/place';

export interface Doorway {
  readonly room: string;
  /** The middle of the doorway's foot, the way out through it, level and of length 1, and how wide it is. */
  readonly at: Vec;
  readonly out: { readonly x: number; readonly z: number };
  readonly wide: number;
  /** The way that a portcullis or a door in it fills. */
  readonly arch: ArchedWay;
  /** The room beyond it. */
  readonly beyond?: string;
  /** One can go on so far beyond it. */
  readonly through: number;
}
/** What is asked of one: so much clear floor in from it, and what else its way has to be. */
export interface DoorwayAsked { readonly lane: number; fits(arch: ArchedWay, kind: 'arcade' | 'doorway'): boolean }
/** Whether the floor is level and clear, so far in from it and to one side. */
export type IsClear = (far: number, aside?: number) => boolean;

const LEVEL = metres(0.08);

/** So far in from a doorway, and so far to one side. */
export const inFrom = ({ at, out }: Pick<Doorway, 'at' | 'out'>, far: number, aside = 0): Vec => ({ x: at.x - out.x * far - out.z * aside, y: at.y, z: at.z - out.z * far + out.x * aside });

/** The first doorway that the way through a room goes on by, or might, that is as asked and that `take` makes something of. It stops as it looks. */
export function* throughDoorways<Found>(storeys: Storeys, level: Level, room: Room, { from, to }: OnTheWay, { lane, fits }: DoorwayAsked, take: (doorway: Doorway, isClear: IsClear) => Found | undefined): Generator<void, Found | undefined> {
  if (!isIndoors(room) || !level.cast || room.kind === 'stairTower' || room.kind === 'straightStair') return undefined;
  const own = new Set(room.cells);
  const cellsOf = (id: string | undefined) => (id === undefined ? undefined : new Set(storeys.plan.rooms.find((one) => one.id === id)?.cells));
  const [back, on] = [cellsOf(from), cellsOf(to)];
  const leads = (between: readonly string[], cells: Set<string> | undefined) => cells !== undefined && between.some((cell) => cells.has(cell) && !own.has(cell));
  for (const way of storeys.plan.openings) {
    if (way.floor !== room.floor || way.kind === 'open' || !way.between.some((cell) => own.has(cell)) || way.between.every((cell) => own.has(cell))) continue;
    if (to !== undefined ? !leads(way.between, on) : leads(way.between, back)) continue;
    const kind = way.kind === 'arcade' ? 'arcade' : 'doorway';
    const { width, springing, top } = wayThrough(kind, Math.hypot(way.edge[1][0] - way.edge[0][0], way.edge[1][1] - way.edge[0][1]));
    const arch = { width, springing, top };
    if (!fits(arch, kind)) continue;
    yield;
    const [[px, py], [qx, qy]] = way.edge;
    const long = Math.hypot(qx - px, qy - py);
    const mid = { x: (px + qx) / 2, z: -(py + qy) / 2 };
    let out = { x: (qy - py) / long, z: (qx - px) / long };
    const [cx, cy] = storeys.cells.get(way.between.find((cell) => own.has(cell))!)!.centre;
    if ((mid.x - cx) * out.x + (mid.z + cy) * out.z < 0) out = { x: -out.x, z: -out.z };
    const height = (room.floor - 1) * 2;
    const y = level.surfaceBelow(mid.x - out.x, mid.z - out.z, height + metres(0.6), height - metres(1.2));
    if (y === undefined) continue;
    const place = { at: { x: mid.x, y, z: mid.z }, out };
    const isClear = (far: number, aside = 0) => {
      const { x, z } = inFrom(place, far, aside);
      const under = level.surfaceBelow(x, z, y + metres(0.5), y - metres(0.5));
      return under !== undefined && Math.abs(under - y) < LEVEL && !level.nearest(x, z, y + metres(0.1), y + metres(1.2), metres(0.36));
    };
    let isLane = true;
    for (let far = 0; far <= lane && isLane; far += metres(0.3)) isLane = isClear(far);
    if (!isLane) continue;
    let through = 0;
    while (through < metres(2.6) && isClear(-through - metres(0.3))) through += metres(0.3);
    if (through < metres(0.9)) continue;
    yield;
    const beyond = storeys.plan.rooms.find((one) => one !== room && one.floor === room.floor && way.between.some((cell) => !own.has(cell) && one.cells.includes(cell)));
    const found = take({ room: room.id, ...place, wide: width, arch, through, ...(beyond && { beyond: beyond.id }) }, isClear);
    if (found !== undefined) return found;
  }
  return undefined;
}
