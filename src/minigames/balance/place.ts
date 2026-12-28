// Where Fox can balance in any castle: beams over tall halls, from wall to wall a storey up, and ledges outside, along a wall
// from one window to another. Each is a line in the drawing's coordinates, as a passage of the kind `balanced` is to be
// (docs/WAYS.md). The stone is asked for all of it.
import { isRoom, type Storeys } from '../../castle/storeys';
import type { CastleWindow, DressedCastle } from '../../castle/dressCastle';
import type { Lamp } from '../../castle/lamps';
import type { CastleLedge, LedgeEnd } from '../../castle/ledges';
import { FLOOR, HALF_WALL } from '../../castle/measures';
import { fits } from '../../play/body';
import { castIn } from '../../play/bolts';
import { length, sub, type Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import type { NavGraph } from '../../guards/navigation';
import { createRng } from '../../rng';
import { alongRope, ropeAcross, type Strung } from '../../ropes/stringing';
import { lieOf, type CastleRope } from '../../ropes/ropes';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { hungIn, type Hung } from '../drop/seat';
import { CAMERA, LEDGE } from './measures';

export interface Stretch {
  readonly kind: 'beam' | 'ledge' | 'rope';
  readonly room: string;
  readonly from: Vec;
  readonly to: Vec;
  /** For a ledge, the level way out of its wall, of length 1. */
  readonly out?: { readonly x: number; readonly z: number };
  /** How far it is down from it. */
  readonly drop: number;
  /** It is the castle's own, in stone: nothing of it is drawn for the game but what one goes to. */
  readonly isBuilt?: true;
  /** The castle's rope that it is, by its number; or one that is to be there by then, which it is looked for by. */
  readonly rope?: number;
  readonly strung?: Strung;
  /** The floor that Fox comes down on at its far end. */
  readonly lands: Vec;
}
export interface Course { readonly round: Round; readonly seed: number; readonly room: string; readonly stretches: readonly Stretch[] }

const LONG = { least: metres(4.5), most: metres(14) } as const;
/** A beam is this high over its hall's floor, or as near under it as there is room. */
const HIGH = [4.1, 3.7, 3.4].map(metres);
const HEAD = metres(1.75);
const HALF = metres(0.42);

const CHANDELIER = metres(1.5);
/** Banners that hang so near to a way, at its height, are before the picture or in Fox's face; and flat on the wall along a ledge, Fox only has to go by. */
const BANNER = { beam: metres(0.8), ledge: metres(0.24) } as const;
const isByBanner = (hung: readonly Hung[], from: Vec, to: Vec, near: number): boolean => hung.some(({ x, y, z, half: [hx, hz], high }) => y > from.y && y - high < from.y + metres(2)
  && [-1, 0, 1].some((k) => offLine(x + hx * k, z + hz * k, from, to) < near));
function offLine(x: number, z: number, from: Vec, to: Vec): number {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const k = Math.min(1, Math.max(0, ((x - from.x) * dx + (z - from.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(from.x + dx * k - x, from.z + dz * k - z);
}

/** Whether a body can go all along a line, with its paws at its height and nothing in its way to either side or over it. */
function isBare(level: Level, from: Vec, to: Vec, half: number): boolean {
  const long = length(sub(to, from));
  const steps = Math.ceil(long / metres(0.4));
  for (let i = 0; i <= steps; i++) {
    const k = (metres(0.55) + ((long - metres(1.1)) * i) / steps) / long;
    if (level.nearest(from.x + (to.x - from.x) * k, from.z + (to.z - from.z) * k, from.y - metres(0.3), from.y + HEAD, half)) return false;
  }
  return true;
}

export function* beamsIn(storeys: Storeys, level: Level, lamps: readonly Lamp[], hung: readonly Hung[], inRoom?: string): Generator<void, Stretch[]> {
  const cast = castIn(level);
  const beams: Stretch[] = [];
  for (const room of storeys.plan.rooms) {
    if (!isRoom(room) || room.openToSky || room.floorsHigh < 2 || ['stairTower', 'stairwell', 'straightStair'].includes(room.kind) || (inRoom !== undefined && room.id !== inRoom)) continue;
    let best: { beam: Stretch; worth: number } | undefined;
    for (const id of room.cells) {
      yield;
      const [cx, cy] = storeys.cells.get(id)!.centre;
      const floor = level.surfaceBelow(cx, -cy, (room.floor - 1) * 2 + metres(0.6), (room.floor - 1) * 2 - metres(2.4));
      if (floor === undefined) continue;
      for (const high of HIGH) for (let turn = 0; turn < 8; turn++) {
        const way = { x: Math.cos((turn * Math.PI) / 8), y: 0, z: Math.sin((turn * Math.PI) / 8) };
        const at: Vec = { x: cx, y: floor + high, z: -cy };
        const [there, back] = [cast(at, way, LONG.most), cast(at, { x: -way.x, y: 0, z: -way.z }, LONG.most)];
        if (!there || !back) continue;
        const long = there.distance + back.distance;
        // Square to the wall at each end, or nearly.
        if (long < LONG.least || long > LONG.most || [there, back].some(({ nx, nz }) => Math.abs(nx * way.x + nz * way.z) < 0.9)) continue;
        const from = { x: at.x - way.x * back.distance, y: at.y, z: at.z - way.z * back.distance };
        const to = { x: at.x + way.x * there.distance, y: at.y, z: at.z + way.z * there.distance };
        if (!isBare(level, from, to, HALF)) continue;
        // Clear of the chandeliers, that hang before the picture otherwise.
        if (lamps.some(({ kind, at: [lx, ly] }) => kind === 'Chandelier' && offLine(lx, -ly, from, to) < CHANDELIER) || isByBanner(hung, from, to, BANNER.beam)) continue;
        const [ex, ez] = [to.x - way.x * metres(1), to.z - way.z * metres(1)];
        const under = level.surfaceBelow(ex, ez, at.y, floor - metres(1.2));
        if (under === undefined || !fits(level, { x: ex, y: under, z: ez })) continue;
        const worth = -Math.abs(long - metres(9.5));
        if (!best || worth > best.worth) best = { beam: { kind: 'beam', room: room.id, from, to, drop: high, lands: { x: ex, y: under, z: ez } }, worth };
      }
    }
    if (best) beams.push(best.beam);
  }
  return beams;
}

/** Along a wall outside, from the foot of one window to the foot of another on the same floor. */
export function* ledgesOn(storeys: Storeys, level: Level, windows: readonly CastleWindow[], hung: readonly Hung[], inRoom?: string): Generator<void, Stretch[]> {
  const cast = castIn(level);
  const placed = windows.filter(({ floor, storeys: tall }) => floor >= 2 && tall === 1).map((window) => {
    const cell = storeys.cells.get(window.cell)!;
    const { from: a, to: b } = cell.sides[window.side];
    const middle = { x: (a[0] + b[0]) / 2, z: -(a[1] + b[1]) / 2 };
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let out = { x: (b[1] - a[1]) / size, z: (b[0] - a[0]) / size };
    const [cx, cy] = cell.centre;
    if (out.x * (middle.x - cx) + out.z * (middle.z + cy) < 0) out = { x: -out.x, z: -out.z };
    return { ...window, middle, out };
  });
  const ledges: Stretch[] = [];
  for (const [i, one] of placed.entries()) {
    if (i % 4 === 3) yield;
    if (inRoom !== undefined && one.room !== inRoom) continue;
    let best: { ledge: Stretch; worth: number } | undefined;
    for (const other of placed) {
      if (other === one || other.floor !== one.floor || Math.abs(other.foot - one.foot) > 0.02 || one.out.x * other.out.x + one.out.z * other.out.z < 0.999) continue;
      const [dx, dz] = [other.middle.x - one.middle.x, other.middle.z - one.middle.z];
      const long = Math.hypot(dx, dz);
      if (long < LONG.least || long > LONG.most || Math.abs(dx * one.out.x + dz * one.out.z) > 0.03) continue;
      // From the wall's own face there, wherever that is.
      const over = one.foot + metres(0.5);
      const face = cast({ x: one.middle.x + dx * 0.5 + one.out.x * 1.5, y: over, z: one.middle.z + dz * 0.5 + one.out.z * 1.5 }, { x: -one.out.x, y: 0, z: -one.out.z }, 2.5);
      if (!face || face.nx * one.out.x + face.nz * one.out.z < 0.98) continue;
      const off = 1.5 - face.distance + LEDGE.off;
      const [from, to] = [one, other].map(({ middle }): Vec => ({ x: middle.x + one.out.x * off, y: one.foot, z: middle.z + one.out.z * off }));
      if (!isBare(level, from, to, LEDGE.clear) || isByBanner(hung, from, to, BANNER.ledge)) continue;
      // Open air before it, for the picture and the drop.
      const half = { x: (from.x + to.x) / 2, y: over, z: (from.z + to.z) / 2 };
      if ([from, half, to].some((at) => cast({ ...at, y: over }, { x: one.out.x, y: 0, z: one.out.z }, metres(3.2)))) continue;
      const down = cast({ x: half.x + one.out.x * 0.4, y: over, z: half.z + one.out.z * 0.4 }, { x: 0, y: -1, z: 0 }, 60)?.distance ?? 60;
      if (down < metres(3.5)) continue;
      // In at the far window, on to its room's floor.
      const [ix, iz] = [other.middle.x - other.out.x * metres(1.2), other.middle.z - other.out.z * metres(1.2)];
      const inside = level.surfaceBelow(ix, iz, other.foot + metres(0.3), other.foot - metres(3));
      if (inside === undefined || !fits(level, { x: ix, y: inside, z: iz })) continue;
      const worth = -Math.abs(long - metres(8)) + Math.min(6, down) * 0.4;
      if (!best || worth > best.worth) best = { ledge: { kind: 'ledge', room: one.room, from, to, out: one.out, drop: down, lands: { x: ix, y: inside, z: iz } }, worth };
    }
    if (best) ledges.push(best.ledge);
  }
  return ledges;
}

/** A rope that somebody has pulled tight across a drop (`src/ropes/stringing.ts`), from the end nearest to where one stands. */
export function alongStrung(rope: CastleRope, level: Pick<Level, 'surfaceBelow'>, from: Vec): Stretch | undefined {
  const line = lieOf(rope) === 'level' ? alongRope(level, rope, from) : undefined;
  return line && { kind: 'rope', room: '', isBuilt: true, rope: rope.id, ...line };
}

/** A rope that a heist's plan has somebody leave before, over a gap so deep. */
export const alongPromised = (strung: Strung, room: string, drop: number): Stretch => ({ kind: 'rope', room, isBuilt: true, strung, from: strung.ends[0].at, to: strung.ends[1].at, drop, lands: strung.stands!.foot });

const LOOKS = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
/** So far at most from a place on a wall-walk to its edge, and that far a battlement stands over it. */
const EDGE = { reach: metres(2.8), high: metres(1.5), drop: metres(3) } as const;

/** Where a rope could be pulled level across a drop, from the walks on the walls and the tops of towers: the longest first. */
export function* ropesIn(graph: NavGraph, level: Level): Generator<void, Strung[]> {
  const found: Strung[] = [];
  const cast = castIn(level);
  for (const [id, kind] of graph.roomKind.entries()) {
    if (graph.kind[id] !== 'cell' || (kind !== 'wallWalk' && kind !== 'bridge')) continue;
    yield;
    const stand = { x: graph.x[id], y: graph.height[id], z: -graph.y[id] };
    if (!Number.isFinite(stand.y) || !fits(level, stand)) continue;
    for (const angle of LOOKS) {
      const way = { x: Math.cos(angle), y: 0, z: Math.sin(angle) };
      const near = edgeFrom(level, stand, way);
      const rope = near && ropeAcross(level, stand, near, way);
      if (rope && lieOf(rope) === 'level' && isSeenAlong(cast, rope)) found.push(rope);
    }
  }
  const long = ({ ends: [a, b] }: Strung) => length(sub(a.at, b.at));
  return found.sort((a, b) => long(b) - long(a));
}

/** Whether nothing stands between Fox and the picture's eye, behind and over it, all along from its higher end. */
function isSeenAlong(cast: ReturnType<typeof castIn>, { ends: [{ at: from }, { at: to }] }: Strung): boolean {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const long = Math.hypot(dx, dz);
  const [x, z] = [dx / long, dz / long];
  const back = { x: -x * CAMERA.behind - z * CAMERA.overBeam, y: CAMERA.up - metres(1), z: -z * CAMERA.behind + x * CAMERA.overBeam };
  const far = length(back);
  return [0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95].every((k) => !cast({ x: from.x + dx * k, y: from.y + (to.y - from.y) * k + metres(1), z: from.z + dz * k }, { x: back.x / far, y: back.y / far, z: back.z / far }, far + metres(0.3)));
}

/** The last thing before a drop that a rope can lie over, on a way from where one stands: the floor's edge, or a battlement on it. */
function edgeFrom(level: Level, stand: Vec, way: Vec): Vec | undefined {
  let last: Vec | undefined;
  for (let far = metres(0.3); far <= EDGE.reach; far += metres(0.2)) {
    const [x, z] = [stand.x + way.x * far, stand.z + way.z * far];
    const top = level.surfaceBelow(x, z, stand.y + EDGE.high, stand.y - EDGE.drop);
    if (top === undefined) return last;
    if (top < stand.y - metres(0.4)) return undefined;
    last = { x, y: top + metres(0.08), z };
  }
  return undefined;
}

/** One of the castle's own ledges (`src/castle/ledges.ts`), from either end. */
export function alongLedge({ foot, floor, out: [ox, oy], ends }: CastleLedge, isBackwards: boolean, level: Pick<Level, 'cast'>): Stretch {
  const [one, other] = isBackwards ? [ends[1], ends[0]] : ends;
  const out = { x: ox, z: -oy };
  const at = ({ at: [x, y] }: LedgeEnd, off: number, up: number): Vec => ({ x: x + ox * off, y: up, z: -(y + oy * off) });
  const [from, to] = [one, other].map((end) => at(end, HALF_WALL + LEDGE.off, foot));
  const half = { x: (from.x + to.x) / 2 + out.x * 0.4, y: foot + metres(0.5), z: (from.z + to.z) / 2 + out.z * 0.4 };
  return { kind: 'ledge', room: one.room, from, to, out, drop: level.cast?.(half.x, half.y, half.z, 0, -1, 0, 60)?.distance ?? 60, isBuilt: true, lands: at(other, -metres(1.2), (floor - 1) * FLOOR) };
}

/** Every banner in the castle and outside it, as the drop has those of one room. */
export const hungCloths = ({ hung }: DressedCastle['cloths']): Hung[] => [...new Set(hung.map(({ room }) => room))].flatMap((room) => hungIn({ cloths: { hung } } as Pick<DressedCastle, 'cloths'>, room));

/** A ledge and then a beam, as near to each other as may be; or whichever of the two there is. */
export function* findCourse({ storeys, windows, lamps, cloths }: Pick<DressedCastle, 'storeys' | 'windows' | 'lamps' | 'cloths'>, level: Level, round: Round, seed: number, inRoom?: string): Generator<void, Course | undefined> {
  if (!level.cast) return undefined;
  const rng = createRng((seed * 5009 + round * 271) ^ 0x33e1);
  const hung = hungCloths(cloths);
  const beams = yield* beamsIn(storeys, level, lamps, hung, inRoom);
  const ledges = yield* ledgesOn(storeys, level, windows, hung, inRoom);
  const pairs = beams.flatMap((beam) => ledges.map((ledge) => ({ beam, ledge, worth: rng() * 3 - length(sub(beam.from, ledge.to)) * 0.35 + Math.min(8, ledge.drop) * 0.3 }))).sort((a, b) => b.worth - a.worth);
  const [best] = pairs;
  const only = best ? [best.ledge, best.beam] : [...beams, ...ledges].slice(0, 1);
  return only.length ? { round, seed, room: only[only.length - 1].room, stretches: only } : undefined;
}
