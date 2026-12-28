// Where Mouse's lock is: on a real door of the castle, one that stands open in a way between two rooms. While the lock is
// picked it is shut, and it swings to just where the castle has it, so what is opened stays open. Plain data: places in
// plan, as the castle has them, and heights over them.
import { direction } from '../../architecture/plan';
import type { ShutWay } from '../../castle/shutWays';
import type { DoorPart } from '../../castle/doors';
import type { Dungeon, OpenWay } from '../../castle/dungeon';
import type { DressedCastle } from '../../castle/dressCastle';
import { frameOf } from '../../castle/halfWall';
import { FLOOR } from '../../castle/measures';
import { isIndoors, isRoom } from '../../castle/storeys';
import { DOOR, fitLeaves } from '../../doorFitting';
import type { Point } from '../../grid/grid';
import { fits } from '../../play/body';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { CELL_DOOR } from '../../props/dungeon';
import { LOCK_HEIGHT, OFF_LOCK_BOX, OFF_STRAPS } from './measures';

export interface LockedDoor {
  /** The leaf, as `src/props/doors.ts` makes it, and which of the doors' pieces it is; or the door in the bars of a dungeon's cell, which draws itself, is solid until it is wide open, and swings by its `open`. */
  readonly door?: DoorPart;
  readonly piece?: number;
  readonly cell?: Pick<OpenWay, 'open'>;
  /** What is said as it gives, where that is not of a door that swings open. */
  readonly opens?: string;
  /** Said as Mouse comes to it, in place of what is said at any lock. */
  readonly intro?: string;
  /** A light on Mouse, so strong, from the side that the eye is on. */
  readonly isLit?: number;
  /** Whether its hinges are on the left, as it is seen from its front. */
  readonly isLeft: boolean;
  /** How far the lock is off the middle of the leaf's back. */
  readonly off: number;
  /** The width of the leaf. */
  readonly width: number;
  /** The floor's height, in grid units. */
  readonly base: number;
  /** The room that it opens into, and the one that it is locked against, where Mouse is. */
  readonly into: string;
  readonly before: string;
  /** Its hinges and the way its front faces, shut and as it stands open. Between the two it turns by `swing`, in radians. */
  readonly shut: { readonly hinge: Point; readonly facing: number };
  readonly open: { readonly hinge: Point; readonly facing: number };
  readonly swing: number;
  /** Where the lock is on the leaf, from its hinges, and which way its bolt goes: 1 to the right as it is seen. */
  readonly lockAt: number;
  readonly bolt: 1 | -1;
  /** The way as nobody goes through it while it is shut. */
  readonly way?: ShutWay;
  /** Where Mouse stands, and the way it looks: yaw, as the player has it. */
  readonly stand: { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number };
}

/** Mouse stands so far out from the middle of the wall, clear of what looks at the lock. */
export const STANDS = metres(0.95);
/** The floor there is no higher or lower than this from the storey's own. */
const LEVEL = metres(0.05);
/** An open leaf's hinges are no further than this from the way it belongs to. */
const BY_THE_WAY = 0.3;

/** Every door that can be locked, each with the room it is locked against. */
export function lockedDoors({ storeys, doors }: Pick<DressedCastle, 'storeys' | 'doors'>, level: Level): LockedDoor[] {
  const { plan } = storeys;
  const found: LockedDoor[] = [];
  doors.pieces.forEach(({ model, room, at: [mx, my, base], facing }, piece) => {
    const { door } = doors.models[model];
    if (!door || door.kind !== 'door' || door.leaves !== 1 || door.hasWicket) return;
    const { way, hand } = door;
    const width = fitLeaves(way, 1)!.width;
    const front: Point = [Math.cos(facing), Math.sin(facing)];
    // From its hinges a left leaf runs to the right of whoever sees its front.
    const run: Point = hand === 'left' ? [-front[1], front[0]] : [front[1], -front[0]];
    const hinge: Point = [mx - (run[0] * width) / 2, my - (run[1] * width) / 2];
    const floor = Math.round(base / FLOOR) + 1;
    for (const { floor: own, kind, between } of plan.openings) {
      if (own !== floor || kind === 'open') continue;
      for (const [cell, beyond] of [between, [between[1], between[0]]]) {
        const [inside, outside] = [storeys.at(floor, cell), storeys.at(floor, beyond)];
        if (!isRoom(inside) || inside.id !== room || !isRoom(outside) || outside === inside || !isIndoors(outside) || outside.kind === 'stairTower' || outside.kind === 'straightStair' || outside.kind === 'stairwell') continue;
        const side = storeys.cells.get(cell)!.sides.find((one) => one.beyond === beyond);
        if (!side) continue;
        const { at, length } = frameOf(side.from, side.to, 0);
        const spot = (along: number, into: number): Point => [at(along, into, 0)[0], at(along, into, 0)[1]];
        const from = hand === 'left' ? -1 : 1;
        const shut = spot(length / 2 + from * (way.width / 2 - DOOR.gap), 0);
        if (way.width > length || Math.hypot(shut[0] - hinge[0], shut[1] - hinge[1]) > BY_THE_WAY) continue;
        const [d, middle, stand] = [direction(side.from, side.to), spot(length / 2, 0), spot(length / 2, -STANDS)];
        // Shut, its front is to the room outside.
        const shutFacing = Math.atan2(-d[0], d[1]);
        const [x, z] = [stand[0], -stand[1]];
        const ground = level.surfaceBelow(x, z, base + 0.2, base - 0.2);
        if (ground === undefined || Math.abs(ground - base) > LEVEL || storeys.at(floor, storeys.cellAt(...stand)) !== outside || !fits(level, { x, y: ground, z })) continue;
        const turn = Math.atan2(Math.sin(facing - shutFacing), Math.cos(facing - shutFacing));
        // The way it swings is in, whatever the shorter way round is.
        const swing = hand === 'left' ? (turn < 0 ? turn + 2 * Math.PI : turn) : turn > 0 ? turn - 2 * Math.PI : turn;
        const [dx, dz] = [middle[0] - x, -middle[1] - z];
        found.push({
          door, piece, isLeft: hand === 'left', off: DOOR.thick + (door.isGrand ? OFF_STRAPS : 0), width, base, into: room, before: outside.id,
          shut: { hinge: shut, facing: shutFacing }, open: { hinge, facing }, swing,
          lockAt: width / 2, bolt: hand === 'left' ? 1 : -1,
          way: { at: [...middle, base], out: [d[1], -d[0]], half: way.width / 2, high: way.top, thick: DOOR.thick, wants: 'mouse', stuff: 'wood' },
          stand: { x, y: ground, z, yaw: Math.atan2(-dx, -dz) },
        });
        return;
      }
    }
  });
  return found;
}

/** In front of a cell's bars Mouse stands clear of the door, which swings out. */
const STANDS_CLEAR = metres(1.3);

/** The doors in the bars of a dungeon's cells, with whoever is locked up behind them, seen from the gaoler's room. */
export function lockedCells({ room, cells }: Pick<Dungeon, 'room' | 'cells'>, level: Level): LockedDoor[] {
  return cells.flatMap(({ room: into, door: { x, y, z, yaw, open } }) => {
    // Out of the cell, in plan: the way that the door's front faces.
    const out: Point = [-Math.sin(yaw), Math.cos(yaw)];
    const facing = Math.atan2(out[1], out[0]);
    const half = CELL_DOOR.width / 2;
    const hinge: Point = [x + out[1] * half, -z - out[0] * half];
    const stand = { x: x + out[0] * STANDS_CLEAR, y, z: z - out[1] * STANDS_CLEAR };
    if (!fits(level, stand)) return [];
    const [shut, turned] = [{ hinge, facing }, { hinge, facing: facing - CELL_DOOR.swing }];
    return [{ cell: { open }, isLeft: true, off: OFF_LOCK_BOX, width: CELL_DOOR.width, base: y, into, before: room, shut, open: turned, swing: -CELL_DOOR.swing, lockAt: half, bolt: 1 as const, stand: { ...stand, yaw: yaw + Math.PI } }];
  });
}

/** The door for a seed: one of `room`'s, if a room is named; without one, one of a dungeon's cells if it has any that can be stood before. */
export function doorFor({ dressed, dungeon, level }: { dressed: Pick<DressedCastle, 'storeys' | 'doors'>; dungeon?: Pick<Dungeon, 'room' | 'cells'>; level: Level }, seed: number, room?: string): LockedDoor | undefined {
  const cells = dungeon ? lockedCells(dungeon, level) : [];
  const all = (room === undefined && cells.length ? cells : [...cells, ...lockedDoors(dressed, level)]).filter(({ into, before }) => room === undefined || into === room || before === room);
  return all[Math.floor(createRng(seed * 31 + 7)() * all.length)];
}

/** Where the leaf is, `k` of the way from shut to open: its hinges and the way its front faces. */
export function leafAt({ shut, open, swing }: LockedDoor, k: number): { hinge: Point; facing: number } {
  // The hinges move out of the way's side to where they stand early on, while the leaf hides them.
  const early = Math.min(1, k * 3);
  return { hinge: [shut.hinge[0] + (open.hinge[0] - shut.hinge[0]) * early, shut.hinge[1] + (open.hinge[1] - shut.hinge[1]) * early], facing: shut.facing + swing * k };
}

/** The middle of the lock, on the front of the shut leaf, in the drawing's coordinates, and the level way out of it. */
export function lockPlace(locked: LockedDoor): { x: number; y: number; z: number; out: readonly [x: number, z: number] } {
  const { shut: { hinge, facing }, lockAt, base, isLeft, off } = locked;
  const front: Point = [Math.cos(facing), Math.sin(facing)];
  const run: Point = isLeft ? [-front[1], front[0]] : [front[1], -front[0]];
  return { x: hinge[0] + run[0] * lockAt + front[0] * off, y: base + LOCK_HEIGHT, z: -(hinge[1] + run[1] * lockAt + front[1] * off), out: [front[0], -front[1]] };
}
