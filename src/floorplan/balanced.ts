// The passages that Fox balances along (docs/WAYS.md, `balanced`): beams over tall halls, from a room on one side of a hall
// to a room on the other, a storey over its floor, with a doorway in the hall's wall at either end, which leads nowhere
// else; and ledges outside, high up along a straight wall, from a window of one room to a window of another. Found on the
// finished plan, from its cells alone.
import { cellAt, planCellsOf, type PlanCell, type Side } from '../architecture/planCells';
import { distance } from '../architecture/plan';
import type { FloorPlan, Opening, Passage, Room } from './floorPlan';
import type { PassageMaker } from './passages';

/** Rooms that no beam goes over, and those that none leads to. */
const NOT_OVER: ReadonlySet<Room['kind']> = new Set(['stairTower', 'straightStair', 'stairwell', 'towerRoom', 'bridge', 'wallWalk', 'courtyard', 'cloister']);
const NOT_TO: ReadonlySet<Room['kind']> = new Set(['stairTower', 'straightStair', 'stairwell', 'bridge', 'wallWalk', 'courtyard', 'cloister', 'topRoom']);
/** A beam is this long, in grid units: 5 to 18 m. Its doorways need a side as wide as any doorway's. */
const LONG = { least: 2.5, most: 9 } as const;
const LEAST_SIDE = 0.95;
/** Two units to a storey. */
const FLOOR = 2;

const middleOf = ({ from, to }: Pick<Side, 'from' | 'to'>) => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] as const;
/** The way out through a side, of length 1. */
function outOf({ centre }: PlanCell, side: Side): readonly [number, number] {
  const [x, y] = middleOf(side);
  const size = distance(side.from, side.to);
  const out = [(side.to[1] - side.from[1]) / size, -(side.to[0] - side.from[0]) / size] as const;
  return out[0] * (x - centre[0]) + out[1] * (y - centre[1]) < 0 ? [-out[0], -out[1]] : out;
}

export function beamsOver(plan: FloorPlan): Passage[] {
  const cells = planCellsOf(plan.floors[0].cuts);
  const at = new Map(plan.rooms.flatMap((room) => Array.from({ length: room.floorsHigh }, (_, i) => room.cells.map((cell) => [`${room.floor + i} ${cell}`, room] as const)).flat()));
  const beams: Passage[] = [];
  for (const hall of plan.rooms) {
    if (hall.floorsHigh < 2 || hall.openToSky || NOT_OVER.has(hall.kind)) continue;
    const floor = hall.floor + 1;
    const own = new Set(hall.cells);
    const galleries = new Set(plan.walkways.filter(({ over }) => over === hall.id).flatMap(({ sides }) => sides.map(({ cell }) => cell)));
    /** The room behind a side of the hall, if a beam can lead to it: its floor is the beam's. */
    const behind = (side: Side) => {
      const room = side.beyond === undefined || own.has(side.beyond) ? undefined : at.get(`${floor} ${side.beyond}`);
      return room && room.floor === floor && !room.openToSky && !NOT_TO.has(room.kind) && side.length >= LEAST_SIDE ? room : undefined;
    };
    for (const id of hall.cells) {
      if (galleries.has(id)) continue;
      const cell = cells.get(id)!;
      for (const side of cell.sides) {
        const room = behind(side);
        if (!room) continue;
        const [x, y] = middleOf(side);
        const out = outOf(cell, side);
        const way = [-out[0], -out[1]] as const;
        // Straight on over the hall, cell by cell, each time through the middle of a side that faces the way.
        let here = cell;
        for (let steps = 0; steps < 12; steps++) {
          const next = here.sides.find((one) => {
            const [mx, my] = middleOf(one);
            const o = outOf(here, one);
            return o[0] * way[0] + o[1] * way[1] > 0.999 && Math.abs((mx - x) * way[1] - (my - y) * way[0]) < 0.02;
          });
          if (!next || galleries.has(here.id)) break;
          if (next.beyond !== undefined && own.has(next.beyond)) {
            here = cells.get(next.beyond)!;
            continue;
          }
          const far = behind(next);
          const [mx, my] = middleOf(next);
          const long = Math.hypot(mx - x, my - y);
          // Each is found from both its ends, and kept from one.
          if (far && far !== room && long >= LONG.least && long <= LONG.most && `${id}` < here.id) {
            const up = (floor - 1) * FLOOR;
            beams.push({ id: `beam ${hall.id} ${id} ${here.id}`, kind: 'balanced', called: 'the beam', from: { room: room.id, floor, cell: side.beyond! }, to: { room: far.id, floor, cell: next.beyond! }, line: [[x, y, up], [mx, my, up]] });
          }
          break;
        }
      }
    }
  }
  return beams;
}

/** A ledge is this long: 4.5 to 14 m; its wall is looked at so often; and it is no lower than this floor. */
const ALONG = { least: 2.25, most: 7, step: 0.2, best: 4 } as const;
const LOWEST = 2;

export function ledgesAlong(plan: FloorPlan): Passage[] {
  const { cuts } = plan.floors[0];
  const cells = planCellsOf(cuts);
  const at = new Map(plan.rooms.flatMap((room) => Array.from({ length: room.floorsHigh }, (_, i) => room.cells.map((cell) => [`${room.floor + i} ${cell}`, room] as const)).flat()));
  const solid = new Set(plan.floors.flatMap(({ floor, solid: own }) => own.map((cell) => `${floor} ${cell}`)));
  const isAir = (floor: number, cell: string | undefined) => {
    if (cell === undefined) return true;
    const room = at.get(`${floor} ${cell}`);
    return !solid.has(`${floor} ${cell}`) && (!room || (room.openToSky && room.kind !== 'wallWalk' && room.kind !== 'bridge'));
  };
  const walls: { room: Room; cell: string; middle: readonly [number, number]; out: readonly [number, number] }[] = [];
  for (const room of plan.rooms) {
    if (room.floor < LOWEST || room.openToSky || NOT_TO.has(room.kind)) continue;
    for (const id of room.cells) for (const side of cells.get(id)!.sides) {
      // Air there, and under it as well, or it would be a step on to a roof.
      if (side.length >= LEAST_SIDE && isAir(room.floor, side.beyond) && isAir(room.floor - 1, side.beyond)) walls.push({ room, cell: id, middle: middleOf(side), out: outOf(cells.get(id)!, side) });
    }
  }
  const ledges: Passage[] = [];
  for (const [i, one] of walls.entries()) for (const other of walls.slice(i + 1)) {
    if (other.room === one.room || other.room.floor !== one.room.floor || one.out[0] * other.out[0] + one.out[1] * other.out[1] < 0.999) continue;
    const [dx, dy] = [other.middle[0] - one.middle[0], other.middle[1] - one.middle[1]];
    const long = Math.hypot(dx, dy);
    if (long < ALONG.least || long > ALONG.most || Math.abs(dx * one.out[0] + dy * one.out[1]) > 0.02) continue;
    const { floor } = one.room;
    // One straight wall between them, with air before it all the way.
    const isStraight = Array.from({ length: Math.ceil(long / ALONG.step) + 1 }, (_, k) => Math.min(1, (k * ALONG.step) / long)).every((k) => {
      const [x, y] = [one.middle[0] + dx * k, one.middle[1] + dy * k];
      const [within, without] = [-0.12, 0.3].map((by) => cellAt(cuts, cells, x + one.out[0] * by, y + one.out[1] * by));
      return within !== undefined && !isAir(floor, within) && isAir(floor, without) && isAir(floor - 1, without);
    });
    if (!isStraight) continue;
    const up = (floor - 1) * FLOOR;
    const line = [one, other].map(({ middle, out }) => [middle[0] + out[0] * 0.3, middle[1] + out[1] * 0.3, up] as const);
    ledges.push({ id: `ledge ${floor} ${one.cell} ${other.cell}`, kind: 'balanced', called: 'the ledge outside', from: { room: one.room.id, floor, cell: one.cell }, to: { room: other.room.id, floor, cell: other.cell }, line });
  }
  return ledges;
}

/**
 * The ledges that go round a door: from one room to the next, which a doorway joins. The best length first, for whoever
 * takes one of several. Ledges that only lead elsewhere made Fox's way a shorter one in 4 castles of 20, and there is a door to go
 * round on it in nearly every one (docs/WAYS.md).
 */
export function ledgesRoundDoors(plan: FloorPlan): Passage[] {
  const roomAt = new Map(plan.rooms.flatMap(({ id, floor, cells }) => cells.map((cell) => [`${floor} ${cell}`, id] as const)));
  const doors = new Map<string, Opening[]>();
  for (const opening of plan.openings) {
    const [one, other] = opening.between.map((cell) => roomAt.get(`${opening.floor} ${cell}`));
    if (one === undefined || other === undefined || one === other) continue;
    for (const key of [`${one} ${other}`, `${other} ${one}`]) doors.set(key, [...(doors.get(key) ?? []), opening]);
  }
  const long = ({ line: [a, b] }: Passage) => Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1]) - ALONG.best);
  return ledgesAlong(plan).flatMap((ledge) => {
    // With two ways between them, barring one would keep nobody out.
    const between = doors.get(`${ledge.from.room} ${ledge.to.room}`) ?? [];
    return between.length === 1 && between[0].kind === 'doorway' ? [{ ...ledge, past: between[0].edge }] : [];
  }).sort((a, b) => long(a) - long(b) || (a.id < b.id ? -1 : 1));
}

/** Only the ledges: no beam is built yet, and of the first castles that a heist has none stands where Fox is going (docs/WAYS.md). */
export const balanced: PassageMaker = { kind: 'balanced', find: ledgesRoundDoors };
