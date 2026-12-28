// A place for the shot, found in any castle: somewhere to stand at one end of a great room or a court, and things hung on
// the walls across it, each in plain sight. The stone is asked for all of it, so nothing here knows how a room was built.
import { isRoom, type Storeys } from '../../castle/storeys';
import type { Room } from '../../floorplan/floorPlan';
import { fits } from '../../play/body';
import { castIn } from '../../play/bolts';
import { length, lookWay, scale, sub, type Vec } from '../../play/vec';
import type { Level } from '../../player/level';
import { createRng, type Rng } from '../../rng';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { CAMERA, ROPE, SHOT, SHOULDER, SIZES, SWINGS_IN, type TargetKind } from './measures';
import { turnTo } from '../../sums';
import { factOf } from '../roomFacts';

export interface Mark {
  readonly kind: TargetKind;
  /** Where it hangs from, on a bracket out from the wall, and how long its chain or rope is. */
  readonly hook: Vec;
  readonly chain: number;
  /** The way out of the wall it is on, level and of length 1. */
  readonly out: Vec;
  /** How far it swings to each side along the wall, and when in its swing it begins, from 0 to 1. */
  readonly swing: number;
  readonly phase: number;
}

export interface Range {
  readonly round: Round;
  readonly seed: number;
  /** Where the shooter stands, and the way they face at first. */
  readonly feet: Vec;
  readonly yaw: number;
  readonly pitch: number;
  readonly marks: readonly Mark[];
  readonly room: string;
}

/** The rooms it suits, the best first. */
const KINDS: readonly Room['kind'][] = ['greatHall', 'courtyard', 'gateHall', 'topRoom', 'destinationRoom', 'chamber'];
const CHAIN = { lantern: metres(0.4), bell: metres(0.18), rope: ROPE } as const;
/** How far out from its wall a thing hangs. */
export const BRACKET = metres(0.45);
/** Marks are at least so far apart as the shooter sees them, and all within so much of each other: in radians. */
const APART = 0.16;
const TOGETHER = 1.5;
const TRIES = 40;
/** Nothing stands nearer to the camera than this, wherever it is pointed at a mark. */
const OPEN = metres(3);

/** Where the camera is for a bow held at `eye` that points some way. */
export function cameraAt(eye: Vec, yaw: number, pitch: number): Vec {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const ahead = lookWay(yaw, pitch);
  return { x: eye.x - ahead.x * CAMERA.behind + cos * CAMERA.right, y: eye.y - ahead.y * CAMERA.behind + CAMERA.above, z: eye.z - ahead.z * CAMERA.behind - sin * CAMERA.right };
}

/** Where the middle of a mark is, `time` seconds in: for a rope, the middle of the part to hit. */
export function middleOf(mark: Mark, time: number, swingsIn: number): Vec {
  const { hook, chain, out, swing, phase, kind } = mark;
  const aside = swing * Math.sin((time / swingsIn + phase) * 2 * Math.PI);
  // Along the wall, on the arc its chain allows.
  const hang = kind === 'rope' ? chain / 2 : chain + SIZES[kind];
  const share = kind === 'rope' ? aside / 2 : aside;
  return { x: hook.x - out.z * share, y: hook.y - Math.sqrt(Math.max(0, hang * hang - share * share)), z: hook.z + out.x * share };
}

/** Where something can hang on a wall, as seen from where the shooter stands: how far off that is, and how far off the middle of the cell it was found from. */
interface Wall { readonly hook: Vec; readonly out: Vec; readonly side: number; readonly far: number; readonly away: number }
/** Standing on the middle of one of a room's cells: the feet, the eye, and the walls round about where things can hang, the same in every round. */
interface Standing { readonly feet: Vec; readonly eye: Vec; readonly walls: readonly Wall[] }

function standingIn(storeys: Storeys, level: Level, room: Room, at: number): Standing | undefined {
  const cast = castIn(level);
  const floor = (room.floor - 1) * 2;
  const cells = room.cells.map((id) => storeys.cells.get(id)!.centre);
  const [sx, sy] = cells[at];
  const y = level.surfaceBelow(sx, -sy, floor + metres(0.6), floor - metres(1.2));
  if (y === undefined) return undefined;
  const feet: Vec = { x: sx, y, z: -sy };
  if (!fits(level, feet)) return undefined;
  const eye: Vec = { x: feet.x, y: feet.y + SHOULDER, z: feet.z };

  // Where things can hang: from the middle of each cell, on to the wall behind it.
  const walls: Wall[] = [];
  for (const [cx, cy] of cells) {
    const away = Math.hypot(cx - sx, cy - sy);
    const way = Math.atan2(cy - sy, cx - sx);
    for (const turn of [-0.7, 0, 0.7]) {
      for (const high of [2.5, 3.1]) {
        const from: Vec = { x: cx, y: y + metres(high), z: -cy };
        const dir: Vec = { x: Math.cos(way + turn), y: 0, z: -Math.sin(way + turn) };
        const hit = cast(from, dir, metres(4));
        if (!hit || Math.abs(hit.ny) > 0.2) continue;
        const size = Math.hypot(hit.nx, hit.nz);
        const out: Vec = { x: hit.nx / size, y: 0, z: hit.nz / size };
        const hook: Vec = { x: from.x + dir.x * hit.distance + out.x * BRACKET, y: from.y + metres(0.35), z: from.z + dir.z * hit.distance + out.z * BRACKET };
        const to = sub(hook, eye);
        const far = Math.hypot(to.x, to.z);
        // It faces the shooter, more or less, or it would be hidden by its own wall.
        if (-(to.x * out.x + to.z * out.z) / far < 0.45) continue;
        walls.push({ hook, out, side: Math.atan2(-to.x, -to.z), far, away });
      }
    }
  }
  return { feet, eye, walls };
}

function tryRoom(storeys: Storeys, level: Level, room: Room, round: Round, seed: number, rng: Rng): Range | undefined {
  const own = SHOT[round];
  const cast = castIn(level);
  const at = Math.floor(rng() * room.cells.length);
  const standing = factOf(storeys, level, room.id, `shot from cell ${at}`, () => standingIn(storeys, level, room, at));
  if (!standing) return undefined;
  const { feet, eye } = standing;
  // Of those, the ones from cells far enough off, at the round's own distances.
  const found = standing.walls.filter(({ away, far }) => away >= own.far[0] - metres(2.5) && far >= own.far[0] && far <= own.far[1]);
  const marks: (Mark & { side: number })[] = [];
  for (const kind of own.targets) {
    // The bell is the furthest off that will do; the rest are where they come.
    const order = found.map((one) => ({ one, worth: kind === 'bell' ? one.far : rng() })).sort((a, b) => b.worth - a.worth);
    const best = order.find(({ one: { hook, out, side } }) => {
      if (marks.some((other) => Math.abs(turnTo(other.side, side)) < APART || Math.abs(turnTo(other.side, side)) > TOGETHER)) return false;
      const mark: Mark = { kind, hook, out, chain: CHAIN[kind], swing: 0, phase: 0 };
      // In plain sight all along its swing, with a hand's breadth to spare, and clear of the wall and whatever is on it.
      const reach = (kind === 'bell' ? 0 : own.swing) + SIZES[kind] + metres(0.08);
      return [-1, 0, 1].every((end) => {
        const middle = middleOf({ ...mark, swing: reach * end, phase: 0.25 }, 0, 1);
        if (level.nearest(middle.x, middle.z, middle.y - SIZES[kind] - (kind === 'rope' ? ROPE / 2 : 0), middle.y + SIZES[kind], SIZES[kind] + metres(0.05))) return false;
        const to = sub(middle, eye);
        const far = length(to);
        return !cast(eye, scale(to, 1 / far), far);
      });
    });
    if (!best) return undefined;
    const { hook, out, side } = best.one;
    marks.push({ kind, hook, out, side, chain: CHAIN[kind], swing: kind === 'bell' ? 0 : own.swing * (0.75 + rng() * 0.25), phase: rng() });
  }
  // Facing the middle of them, with room for the camera behind the shoulder.
  const sides = marks.map(({ side }) => side);
  const first = sides[0];
  const turns = sides.map((side) => turnTo(first, side));
  const yaw = first + (Math.min(...turns) + Math.max(...turns)) / 2;
  const back: Vec = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
  if (cast(eye, back, CAMERA.behind + metres(0.4))) return undefined;
  if (cast(eye, { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) }, CAMERA.right + metres(0.3))) return undefined;
  // And in plain sight of the camera, which is beside the bow, with nothing near filling the picture.
  const seenFrom = (toward: number) => cameraAt(eye, toward, 0.06);
  const isSeen = marks.every((mark) => {
    const camera = seenFrom(mark.side);
    const to = sub(middleOf(mark, -mark.phase * SWINGS_IN, SWINGS_IN), camera);
    const far = length(to);
    return !cast(camera, scale(to, 1 / far), far) && [-0.55, -0.35, -0.15, 0.15, 0.35, 0.55].every((aside) => !cast(camera, lookWay(mark.side + aside, 0), OPEN));
  });
  if (!isSeen) return undefined;
  return { round, seed, feet, yaw, pitch: 0.06, marks: marks.map(({ side: _, ...mark }) => mark), room: room.id };
}


/** The shot that a castle has for a round and a seed, if it has a room for one: in that room, if one is named. The same castle, round and seed always give the same. */
export function rangeIn(...asked: Parameters<typeof findRange>): Range | undefined {
  const search = findRange(...asked);
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
}

/** The same, stopping every few milliseconds, for a page that has pictures to draw meanwhile. */
export function* findRange(storeys: Storeys, level: Level, round: Round, seed: number, inRoom?: string): Generator<void, Range | undefined> {
  if (!level.cast) return undefined;
  const rng = createRng((seed * 5227 + round * 7919) ^ 0x3b07);
  const span = (room: Room) => {
    const at = room.cells.map((id) => storeys.cells.get(id)!.centre);
    return Math.max(...at.map(([x, y]) => Math.hypot(x - at[0][0], y - at[0][1])));
  };
  const rooms = storeys.plan.rooms.filter((room) => KINDS.includes(room.kind) && (inRoom === undefined || room.id === inRoom) && isRoom(room) && span(room) >= SHOT[round].far[0] - metres(2))
    .map((room) => ({ room, worth: KINDS.indexOf(room.kind) + rng() * 2.4 })).sort((a, b) => a.worth - b.worth);
  for (const { room } of rooms.slice(0, 24)) {
    for (let i = 0; i < TRIES; i++) {
      yield;
      const range = tryRoom(storeys, level, room, round, seed, rng);
      if (range) return range;
    }
  }
  return undefined;
}
