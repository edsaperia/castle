// Where Dog's tug can be: before a doorway with a portcullis down in it, which the guard has his back to, with floor enough
// in from it for the two of them and its chain, and somewhere to the side that all of it can be seen from.
import type { DressedCastle } from '../../castle/dressCastle';
import { wayThrough } from '../../castle/measures';
import { fitPortcullis, type ArchedWay } from '../../doorFitting';
import { isIndoors, type Storeys } from '../../castle/storeys';
import type { Room } from '../../floorplan/floorPlan';
import type { Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import { FIELD_OF_VIEW } from '../../player/measures';
import type { View } from '../../player/walk';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { OnTheWay } from '../barge/place';
import { measuredFact } from '../roomFacts';
import { LANE, STANDS } from './measures';

export interface TugPlace {
  readonly room: string;
  /** The middle of the doorway's foot, the way out through it, level and of length 1, and how wide it is. */
  readonly at: Vec;
  readonly out: { readonly x: number; readonly z: number };
  readonly wide: number;
  /** The way that the portcullis fills. */
  readonly arch: ArchedWay;
  /** The room beyond it. */
  readonly beyond?: string;
  readonly camera: View;
  /** She goes on so far beyond it. */
  readonly through: number;
}

const LEVEL = metres(0.08);
/** The camera is so far to the side at most, and no nearer than that; so high; and so far along from the middle of them. */
const SEEN = { most: metres(6.4), least: metres(2.4), highs: [metres(1.35), metres(1.95)], along: [0, 0.8, -0.8, 1.6, -1.6].map(metres) } as const;

export const inFrom = ({ at, out }: Pick<TugPlace, 'at' | 'out'>, far: number, aside = 0): Vec => ({ x: at.x - out.x * far - out.z * aside, y: at.y, z: at.z - out.z * far + out.x * aside });

/** The place for it in a room, for the way that goes on through it: measured once for each room and way, for every round asks for it. */
export const findTugPlace = (storeys: Storeys, level: Level, room: Room, way: OnTheWay = {}): Generator<void, TugPlace | undefined> =>
  measuredFact(storeys, level, room.id, `portcullis from ${way.from ?? ''} to ${way.to ?? ''}`, () => measurePlace(storeys, level, room, way));

function* measurePlace(storeys: Storeys, level: Level, room: Room, { from, to }: OnTheWay): Generator<void, TugPlace | undefined> {
  if (!isIndoors(room) || !level.cast || room.kind === 'stairTower' || room.kind === 'straightStair') return undefined;
  const own = new Set(room.cells);
  const cellsOf = (id: string | undefined) => (id === undefined ? undefined : new Set(storeys.plan.rooms.find((one) => one.id === id)?.cells));
  const [back, on] = [cellsOf(from), cellsOf(to)];
  const leads = (between: readonly string[], cells: Set<string> | undefined) => cells !== undefined && between.some((cell) => cells.has(cell) && !own.has(cell));
  for (const way of storeys.plan.openings) {
    if (way.floor !== room.floor || way.kind === 'open' || !way.between.some((cell) => own.has(cell)) || way.between.every((cell) => own.has(cell))) continue;
    if (to !== undefined ? !leads(way.between, on) : leads(way.between, back)) continue;
    const { width, springing, top } = wayThrough(way.kind === 'arcade' ? 'arcade' : 'doorway', Math.hypot(way.edge[1][0] - way.edge[0][0], way.edge[1][1] - way.edge[0][1]));
    const arch = { width, springing, top };
    if (!fitPortcullis(arch)) continue;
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
    const isClear = (far: number) => {
      const { x, z } = inFrom(place, far);
      const under = level.surfaceBelow(x, z, y + metres(0.5), y - metres(0.5));
      return under !== undefined && Math.abs(under - y) < LEVEL && !level.nearest(x, z, y + metres(0.1), y + metres(1.2), metres(0.36));
    };
    let isLane = true;
    for (let far = 0; far <= LANE && isLane; far += metres(0.3)) isLane = isClear(far);
    if (!isLane) continue;
    let through = 0;
    while (through < metres(2.6) && isClear(-through - metres(0.3))) through += metres(0.3);
    if (through < metres(0.9)) continue;
    yield;
    // With the head of its arch in the picture, to see the chain go to it; or with less of it, where there is no room for that.
    const camera = seenFrom(level, place, metres(HEADS.most)) ?? seenFrom(level, place, metres(HEADS.least));
    const beyond = storeys.plan.rooms.find((one) => one !== room && one.floor === room.floor && way.between.some((cell) => !own.has(cell) && one.cells.includes(cell)));
    if (camera) return { room: room.id, ...place, wide: width, arch, camera, through, ...(beyond && { beyond: beyond.id }) };
  }
  return undefined;
}

/** Where on the picture everything may be, in halves of its height from its middle: clear of the words above and of the two thumbs' corners. */
const FRAME = { side: 1.45, top: 0.62, foot: 0.8 } as const;
/** So high on its doorway, in metres, is to be in the picture. */
const HEADS = { most: 3, least: 2.3 } as const;
/** It sees no wider than this, and no narrower. */
const ZOOMS = { least: 0.6, most: 1.25 } as const;

/** From a place, looking at the middle of all that is to be in the picture, and as wide as takes it in: nothing where the camera has no room, or it would be too small. */
export function viewFrom(level: Level, from: Vec, mid: Vec, framed: readonly Vec[]): (View & { readonly zoom: number }) | undefined {
  if (level.nearest(from.x, from.z, from.y - 0.1, from.y + 0.1, metres(0.25))) return undefined;
  const tall = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
  const ways = framed.map(({ x, z }) => Math.atan2(-(x - from.x), -(z - from.z)));
  const turns = ways.map((way) => Math.atan2(Math.sin(way - ways[0]), Math.cos(way - ways[0])));
  const yaw = ways[0] + (Math.min(...turns) + Math.max(...turns)) / 2;
  const pitch = Math.atan2(mid.y - from.y, Math.hypot(mid.x - from.x, mid.z - from.z));
  const [sin, cos, ps, pc] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  let zoom: number = ZOOMS.most;
  for (const { x, y, z } of framed) {
    const [dx, dy, dz] = [x - from.x, y - from.y, z - from.z];
    const flat = -dx * sin - dz * cos;
    const ahead = flat * pc + dy * ps;
    if (ahead < 0.1) return undefined;
    const [across, up] = [(dx * cos - dz * sin) / ahead / tall, (dy * pc - flat * ps) / ahead / tall];
    zoom = Math.min(zoom, FRAME.side / Math.max(1e-6, Math.abs(across)), up > 0 ? FRAME.top / up : FRAME.foot / Math.max(1e-6, -up));
  }
  return zoom < ZOOMS.least ? undefined : { ...from, yaw, pitch, zoom };
}
/** Whether a place can be seen from another. */
export const sightFrom = (level: Level, from: Vec) => (mark: Vec): boolean => {
  const [dx, dy, dz] = [mark.x - from.x, mark.y - from.y, mark.z - from.z];
  const long = Math.hypot(dx, dy, dz);
  return !level.cast!(from.x, from.y, from.z, dx / long, dy / long, dz / long, long - metres(0.2));
};

/**
 * From one side or the other, wherever both of them from one end of it to the other, are in sight and in the
 * picture, and as large as they can be; and the grille in sight too, if there is anywhere it is.
 */
function seenFrom(level: Level, place: Pick<TugPlace, 'at' | 'out'>, head: number): View | undefined {
  const { him, apart, shifts } = STANDS;
  const middle = him + apart / 2;
  const point = (far: number, up: number): Vec => { const { x, y, z } = inFrom(place, far); return { x, y: y + metres(up), z }; };
  /** What must be in sight, and what must be in the picture. */
  const track = Array.from({ length: 6 }, (_, i) => -shifts + (i / 5) * 2 * shifts);
  const marks = [...track.flatMap((by) => [point(him + by, 1.3), point(him + apart + by, 0.75), point(him + apart + by, 0.3)]), point(middle, 0.8)];
  const framed = [{ ...point(metres(0.1), 0), y: place.at.y + head }, point(metres(0.1), 0), point(him + apart + shifts + metres(0.45), 1.35), point(him + apart + shifts + metres(0.45), 0)];
  const door = [point(metres(0.2), 0.6), point(metres(0.2), 1.1)];
  let best: { view: View; worth: number } | undefined;
  for (const side of [1, -1]) for (const along of SEEN.along) for (const high of SEEN.highs) for (let far = SEEN.most; far >= SEEN.least; far -= metres(0.4)) {
    const eye = inFrom(place, middle + along, far * side);
    const from = { x: eye.x, y: eye.y + high, z: eye.z };
    const view = viewFrom(level, from, point(middle, 0.85), framed);
    if (!view) continue;
    const isInSight = sightFrom(level, from);
    // How large they are, square on rather than along the chain, and twice as good with the grille in sight.
    const worth = (view.zoom / far) * (1 - Math.abs(along) / metres(4)) * (door.every(isInSight) ? 2 : 1);
    if (best && worth <= best.worth) continue;
    if (marks.every(isInSight)) best = { worth, view };
  }
  return best?.view;
}

/** One anywhere in a castle, for a seed: in `inRoom` if one is named. */
export function* anyTugPlace({ storeys }: Pick<DressedCastle, 'storeys'>, level: Level, seed: number, inRoom?: string): Generator<void, TugPlace | undefined> {
  const rng = createRng((seed * 5903) ^ 0x44d);
  const rooms = storeys.plan.rooms.filter(({ id, cells }) => (inRoom === undefined ? cells.length >= 3 : id === inRoom)).map((room) => ({ room, order: rng() })).sort((a, b) => a.order - b.order);
  for (const { room } of rooms) {
    const place = yield* findTugPlace(storeys, level, room);
    if (place) return place;
  }
  return undefined;
}
