// Where in a castle the bat can fly round and round: an oval of free air in a tall room or a court, high over its floor.
// Places are the drawing's: x and z level, y up.
import type { DressedCastle } from '../../castle/dressCastle';
import { isRoom, type Storeys } from '../../castle/storeys';
import type { Room } from '../../floorplan/floorPlan';
import type { Level } from '../../player/level';
import { FALLING, FLYING, ROUNDS_OF_AIR } from './measures';

/** An oval way round, `along` its long side from +x towards +z, at one height. */
export interface Oval { readonly room: string; readonly x: number; readonly z: number; readonly y: number; readonly floor: number; readonly half: readonly [long: number, wide: number]; readonly along: number; readonly length: number }

/** A place on it by how far along it is, and the way it goes there: its yaw as the player's. */
export interface OnOval { readonly x: number; readonly z: number; readonly yaw: number }

/** The map of a room's air is drawn so finely. */
const GRID = 0.4;
const ANGLES = 8;
const SAMPLES = 48;
/** So many ovals are tried between two stops. */
const TRIES = 4000;
/** An oval's edge, near enough (Ramanujan's). */
const edgeOf = (a: number, b: number) => Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));

/** By its angle from the middle, which goes round it nearly evenly. */
function atAngle({ x, z, half: [a, b], along }: Pick<Oval, 'x' | 'z' | 'half' | 'along'>, angle: number): { x: number; z: number; dx: number; dz: number } {
  const [u, v] = [a * Math.cos(angle), b * Math.sin(angle)];
  const [du, dv] = [-a * Math.sin(angle), b * Math.cos(angle)];
  const [c, s] = [Math.cos(along), Math.sin(along)];
  return { x: x + u * c - v * s, z: z + u * s + v * c, dx: du * c - dv * s, dz: du * s + dv * c };
}

/** Every sort of oval to be tried, the longest first, but none much longer than wide enough to turn in. */
const SHAPES = ROUNDS_OF_AIR.rooms.map(({ turns, shortest }) => {
  const { longest } = ROUNDS_OF_AIR;
  const shapes: { half: [number, number]; length: number }[] = [];
  for (let a = longest; a >= shortest; a -= 0.5) for (let b = a; b >= 1; b -= 0.4) if ((b * b) / a >= turns) shapes.push({ half: [a, b], length: edgeOf(a, b) });
  return shapes.sort((one, other) => other.length - one.length);
});

const isTall = ({ kind, floorsHigh, openToSky }: Room) => (openToSky || floorsHigh >= 2) && !/stair/i.test(kind);

/** The largest oval of free air in a room, or none. It stops every few milliseconds, for a page that has pictures to draw. */
export function* ovalIn(storeys: Storeys, lamps: DressedCastle['lamps'], level: Level, room: Room): Generator<void, Oval | undefined> {
  const floor = (room.floor - 1) * 2 - storeys.dropOf(room);
  const cells = new Set(room.cells);
  const corners = room.cells.map((id) => storeys.cells.get(id)!.centre);
  const [x0, x1] = [Math.min(...corners.map(([x]) => x)) - 1.3, Math.max(...corners.map(([x]) => x)) + 1.3];
  const [z0, z1] = [Math.min(...corners.map(([, y]) => -y)) - 1.3, Math.max(...corners.map(([, y]) => -y)) + 1.3];
  const [wide, deep] = [Math.ceil((x1 - x0) / GRID) + 1, Math.ceil((z1 - z0) / GRID) + 1];
  const hung = lamps.filter(({ kind, room: own }) => kind === 'Chandelier' && own === room.id).map(({ at: [x, y] }) => ({ x, z: -y }));
  for (const [tier, { air: free, chandelier }] of ROUNDS_OF_AIR.rooms.entries()) for (const height of ROUNDS_OF_AIR.heights) {
    const y = floor + height;
    const isClear = (x: number, z: number) => {
      const cell = storeys.cellAt(x, -z);
      return cell !== undefined && cells.has(cell) && !level.nearest(x, z, y - 0.35, y + 0.45, free) && hung.every((one) => Math.hypot(one.x - x, one.z - z) > chandelier);
    };
    const air = new Uint8Array(wide * deep);
    for (let j = 0; j < deep; j++) {
      yield;
      for (let i = 0; i < wide; i++) air[j * wide + i] = isClear(x0 + i * GRID, z0 + j * GRID) ? 1 : 0;
    }
    const has = (x: number, z: number) => {
      const [i, j] = [Math.round((x - x0) / GRID), Math.round((z - z0) / GRID)];
      return i >= 0 && j >= 0 && i < wide && j < deep && air[j * wide + i] === 1;
    };
    for (const { half, length } of SHAPES[tier]) {
      if (Math.min(x1 - x0, z1 - z0) < half[1] * 2 || Math.hypot(x1 - x0, z1 - z0) < half[0] * 2) continue;
      yield;
      for (let n = 0; n < deep * wide * ANGLES; n++) {
        if (n % TRIES === TRIES - 1) yield;
        const [k, i, j] = [n % ANGLES, Math.floor(n / ANGLES) % wide, Math.floor(n / ANGLES / wide)];
        const oval = { x: x0 + i * GRID, z: z0 + j * GRID, half, along: (k * Math.PI) / ANGLES };
        let isFree = true;
        // Far apart first, so that most are soon given up.
        for (let n = 0; n < SAMPLES && isFree; n++) {
          const at = atAngle(oval, ((n * 17) % SAMPLES) * ((2 * Math.PI) / SAMPLES));
          isFree = has(at.x, at.z);
        }
        if (!isFree) continue;
        for (let n = 0; n < SAMPLES && isFree; n++) {
          const at = atAngle(oval, (n + 0.5) * ((2 * Math.PI) / SAMPLES));
          isFree = isClear(at.x, at.z);
        }
        if (isFree) return { ...oval, room: room.id, y, floor, length };
      }
    }
  }
  return undefined;
}

/** The rooms that it might be flown in, the most of them first. */
export const tallRooms = ({ storeys }: Pick<DressedCastle, 'storeys'>): Room[] => storeys.plan.rooms.filter((room) => isRoom(room) && isTall(room)).sort((a, b) => b.cells.length - a.cells.length || (a.id < b.id ? -1 : 1));

/** What falls keeps so far from a wall. */
const OFF_WALLS = 0.12;
/** So many places along an oval are kept, to go along it at an even pace. */
const TABLE = 128;
const tables = new WeakMap<Oval, Float64Array>();
/** How far along the oval each of its angles is. */
function tableOf(oval: Oval): Float64Array {
  let table = tables.get(oval);
  if (!table) {
    table = new Float64Array(TABLE + 1);
    let last = atAngle(oval, 0);
    for (let i = 1; i <= TABLE; i++) {
      const next = atAngle(oval, (i / TABLE) * 2 * Math.PI);
      table[i] = table[i - 1] + Math.hypot(next.x - last.x, next.z - last.z);
      last = next;
    }
    tables.set(oval, table);
  }
  return table;
}

/** The place so far along it, round and round. */
export function onOval(oval: Oval, s: number): OnOval {
  const table = tableOf(oval);
  const all = table[TABLE];
  const want = ((((s / oval.length) % 1) + 1) % 1) * all;
  let [low, high] = [0, TABLE];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (table[middle] <= want) low = middle;
    else high = middle;
  }
  const share = (want - table[low]) / Math.max(1e-9, table[high] - table[low]);
  const { x, z, dx, dz } = atAngle(oval, ((low + share) / TABLE) * 2 * Math.PI);
  return { x, z, yaw: Math.atan2(-dx, -dz) };
}

/** Where something let go there comes down on a floor, how long it takes, and its way there. `across` is how fast it was going to the right. */
export function landingOf(oval: Oval, s: number, right: number, across: number, speed: number, drag: number, floor: number, level?: Pick<Level, 'cast'>): { x: number; z: number; seconds: number; path: { x: number; y: number; z: number }[] } {
  const { x, z, yaw } = onOval(oval, s);
  const [fx, fz, rx, rz] = [-Math.sin(yaw), -Math.cos(yaw), Math.cos(yaw), -Math.sin(yaw)];
  const from = { x: x + rx * right, y: oval.y - FLYING.hangs, z: z + rz * right };
  const seconds = Math.sqrt((2 * (from.y - floor)) / FALLING.gravity);
  /** How far it has gone on for each unit a second it had, with the air taking its share. */
  const goneOn = (t: number) => (drag > 0 ? (1 - Math.exp(-drag * t)) / drag : t);
  const at = (t: number) => ({ x: from.x + (fx * speed + rx * across) * goneOn(t), y: from.y - (FALLING.gravity * t * t) / 2, z: from.z + (fz * speed + rz * across) * goneOn(t) });
  const path = Array.from({ length: 9 }, (_, i) => at((i / 8) * seconds));
  // Against a wall it goes no further, and slides down it.
  for (let i = 1; level?.cast && i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    const far = Math.hypot(b.x - a.x, b.z - a.z);
    if (far < 1e-6) continue;
    const hit = level.cast(a.x, a.y, a.z, (b.x - a.x) / far, 0, (b.z - a.z) / far, far + OFF_WALLS);
    if (!hit) continue;
    const share = Math.max(0, hit.distance - OFF_WALLS) / far;
    const [x, z] = [a.x + (b.x - a.x) * share, a.z + (b.z - a.z) * share];
    for (let k = i; k < path.length; k++) path[k] = { x, y: path[k].y, z };
    break;
  }
  const end = path.at(-1)!;
  return { x: end.x, z: end.z, seconds, path };
}
