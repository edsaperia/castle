// Where Dog's tug can be: before a doorway with a portcullis down in it, which the guard has his back to, with floor enough
// in from it for the two of them and its chain, and somewhere to the side that all of it can be seen from.
import type { DressedCastle } from '../../castle/dressCastle';
import { fitPortcullis } from '../../doorFitting';
import type { Storeys } from '../../castle/storeys';
import type { Room } from '../../floorplan/floorPlan';
import type { Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import { FIELD_OF_VIEW } from '../../player/measures';
import type { View } from '../../player/walk';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { OnTheWay } from '../barge/place';
import { inFrom, throughDoorways, type Doorway } from '../doorway';
import { measuredFact } from '../roomFacts';
import { LANE, STANDS } from './measures';

export interface TugPlace extends Doorway { readonly camera: View }

/**
 * The camera is so far to the side at most, and no nearer than that; so high; and so far along from the middle of them, on
 * towards behind her, for the gate to be seen go up and not edge on. The two of them are so far apart in the picture, in radians, or it is worth less.
 */
const SEEN = { most: metres(6.4), least: metres(2.4), highs: [metres(1.35), metres(1.95)], along: [0, 0.8, 1.6, 2.4, 3.2, -0.8].map(metres), parted: 0.26 } as const;

/** The place for it in a room, for the way that goes on through it: measured once for each room and way, for every round asks for it. */
export const findTugPlace = (storeys: Storeys, level: Level, room: Room, way: OnTheWay = {}): Generator<void, TugPlace | undefined> =>
  measuredFact(storeys, level, room.id, `portcullis from ${way.from ?? ''} to ${way.to ?? ''}`, () => measurePlace(storeys, level, room, way));

const measurePlace = (storeys: Storeys, level: Level, room: Room, way: OnTheWay): Generator<void, TugPlace | undefined> =>
  throughDoorways(storeys, level, room, way, { lane: LANE, fits: (arch) => fitPortcullis(arch) !== undefined }, (doorway) => {
    // With the head of its arch in the picture, to see the chain go to it; or with less of it, where there is no room for that.
    const camera = seenFrom(level, doorway, metres(HEADS.most)) ?? seenFrom(level, doorway, metres(HEADS.least));
    return camera && { ...doorway, camera };
  });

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
function seenFrom(level: Level, place: Pick<TugPlace, 'at' | 'out' | 'arch'>, head: number): View | undefined {
  const { him, apart, shifts } = STANDS;
  const middle = him + apart / 2;
  const point = (far: number, up: number): Vec => { const { x, y, z } = inFrom(place, far); return { x, y: y + metres(up), z }; };
  /** What must be in sight, and what must be in the picture. */
  const track = Array.from({ length: 6 }, (_, i) => -shifts + (i / 5) * 2 * shifts);
  const marks = [...track.flatMap((by) => [point(him + by, 1.3), point(him + apart + by, 0.75), point(him + apart + by, 0.3)]), point(middle, 0.8)];
  const framed = [{ ...point(metres(0.1), 0), y: place.at.y + head }, point(metres(0.1), 0), point(him + apart + shifts + metres(0.45), 1.35), point(him + apart + shifts + metres(0.45), 0)];
  // All of the gate's width, for a pillar can stand before the half of it.
  const door = [-0.36, 0, 0.36].flatMap((aside) => [0.6, 1.1].map((up) => { const { x, y, z } = inFrom(place, metres(0.2), aside * place.arch.width); return { x, y: y + metres(up), z }; }));
  let best: { view: View; worth: number } | undefined;
  for (const side of [1, -1]) for (const along of SEEN.along) for (const high of SEEN.highs) for (let far = SEEN.most; far >= SEEN.least; far -= metres(0.4)) {
    const eye = inFrom(place, middle + along, far * side);
    const from = { x: eye.x, y: eye.y + high, z: eye.z };
    const view = viewFrom(level, from, point(middle, 0.85), framed);
    if (!view) continue;
    const isInSight = sightFrom(level, from);
    // How large they are, how much of the gate's face is seen, and each of them clear of the other; and up to three times as good with the grille in sight.
    const wayTo = (mark: Vec) => Math.atan2(mark.x - eye.x, mark.z - eye.z);
    const between = wayTo(point(him, 0)) - wayTo(point(him + apart, 0));
    const parted = Math.min(1, (Math.abs(Math.atan2(Math.sin(between), Math.cos(between))) * view.zoom) / SEEN.parted);
    const face = (middle + along) / Math.hypot(middle + along, far);
    const worth = (view.zoom / Math.hypot(along, far)) * (0.2 + face) * parted * (1 + (2 * door.filter(isInSight).length) / door.length);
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
