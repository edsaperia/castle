// The passages that Dog breaks open (docs/WAYS.md, `forced`): a weak wall between two rooms side by side that have no door
// from one to the other, where going round is long. Found on the finished plan, from its cells alone.
import { cellAt, planCellsOf, type PlanCell, type Side } from '../architecture/planCells';
import { distance } from '../architecture/plan';
import type { FloorPlan, Passage, Room } from './floorPlan';
import type { PassageMaker } from './passages';

/** Rooms that nobody is to break in or out of: stairs, what is out of doors, and the crown's own. */
const NOT_INTO: ReadonlySet<Room['kind']> = new Set(['stairTower', 'straightStair', 'stairwell', 'bridge', 'wallWalk', 'courtyard', 'cloister', 'topRoom']);
/** Nor a cell of the dungeon: whoever is locked up there is got out by its door. Nor the strongroom, whose one way in is its door. */
const isShut = ({ kind, openToSky, purpose }: Room) => openToSky || NOT_INTO.has(kind) || purpose === 'dungeon cell' || purpose === 'strongroom';
/** A wall as wide as a doorway's at least: 2 m. */
const LEAST_SIDE = 1;
/** Room to run up to it, and to come through to: 2.5 m straight before it on either side, looked at so often. */
const RUN = { long: 1.25, step: 0.25 } as const;
/** By doors and stairs it is this far at least from the one side to the other: 30 m. Anything less and she would walk. */
const ROUND = 15;
/** Two units to a storey. */
const FLOOR = 2;

interface Weak { readonly a: Room; readonly b: Room; readonly cells: readonly [string, string]; readonly side: Side; readonly at: readonly [number, number]; readonly out: readonly [number, number] }

export function weakWalls(plan: FloorPlan): Passage[] {
  const { cuts } = plan.floors[0];
  const cells = planCellsOf(cuts);
  const at = new Map(plan.rooms.flatMap((room) => room.cells.map((cell) => [`${room.floor} ${cell}`, room] as const)));
  const near = waysOnFoot(plan, cells);
  const joined = new Set(plan.openings.flatMap(({ floor, between }) => { const [a, b] = between.map((cell) => at.get(`${floor} ${cell}`)?.id); return [`${a} ${b}`, `${b} ${a}`]; }));
  /** Of each two rooms the walls that would do, the widest first. */
  const between = new Map<string, Weak[]>();
  for (const a of plan.rooms) {
    if (isShut(a)) continue;
    for (const cell of a.cells) for (const side of cells.get(cell)!.sides) {
      const b = side.beyond === undefined ? undefined : at.get(`${a.floor} ${side.beyond}`);
      // Each is seen from both its rooms, and kept from one.
      if (!b || b.id <= a.id || isShut(b) || joined.has(`${a.id} ${b.id}`) || side.length < LEAST_SIDE) continue;
      const middle = [(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2] as const;
      const size = distance(side.from, side.to);
      const normal = [(side.to[1] - side.from[1]) / size, -(side.to[0] - side.from[0]) / size] as const;
      const { centre } = cells.get(cell)!;
      const out = normal[0] * (middle[0] - centre[0]) + normal[1] * (middle[1] - centre[1]) < 0 ? [-normal[0], -normal[1]] as const : normal;
      const isClear = (room: Room, way: 1 | -1) => {
        for (let by = RUN.step; by <= RUN.long; by += RUN.step) {
          const there = cellAt(cuts, cells, middle[0] + out[0] * by * way, middle[1] + out[1] * by * way);
          if (there === undefined || !room.cells.includes(there)) return false;
        }
        return true;
      };
      if (!isClear(a, -1) || !isClear(b, 1)) continue;
      const key = `${a.id} ${b.id}`;
      between.set(key, [...(between.get(key) ?? []), { a, b, cells: [cell, side.beyond!], side, at: middle, out }]);
    }
  }
  const found: Passage[] = [];
  for (const [key, walls] of between) {
    const [{ a, b, cells: [from, to], at: [x, y], out }] = walls.sort((one, other) => other.side.length - one.side.length || (one.cells.join() < other.cells.join() ? -1 : 1));
    const { floor } = a;
    if (near(`${floor} ${from}`, ROUND).has(`${floor} ${to}`)) continue;
    const up = (floor - 1) * FLOOR;
    const line = [-RUN.long, RUN.long].map((by) => [x + out[0] * by, y + out[1] * by, up] as const);
    found.push({ id: `weak wall ${key}`, kind: 'forced', called: 'the cracked wall', from: { room: a.id, floor, cell: from }, to: { room: b.id, floor, cell: to }, line });
  }
  return found;
}

/** Everywhere that is no further than so far on foot from a cell (`floor cell`): through rooms, doors and stairs, and along galleries. */
function waysOnFoot(plan: FloorPlan, cells: ReadonlyMap<string, PlanCell>): (from: string, most: number) => ReadonlySet<string> {
  const joins = new Map<string, { to: string; long: number }[]>();
  const join = (a: string, b: string, long: number) => { for (const [from, to] of [[a, b], [b, a]]) joins.set(from, [...(joins.get(from) ?? []), { to, long }]); };
  const apart = (a: string, b: string) => distance(cells.get(a)!.centre, cells.get(b)!.centre);
  for (const { floor, between: [a, b] } of plan.openings) join(`${floor} ${a}`, `${floor} ${b}`, apart(a, b));
  for (const { bottom, top } of plan.stairs) join(`${bottom.floor} ${bottom.cell}`, `${top.floor} ${top.cell}`, FLOOR + apart(bottom.cell, top.cell));
  // From door to door along a gallery.
  for (const { doors } of plan.walkways) doors.forEach(({ floor, between: [a] }, i) => { for (const { floor: on, between: [b] } of doors.slice(i + 1)) join(`${floor} ${a}`, `${on} ${b}`, (on === floor ? 0 : FLOOR) + apart(a, b)); });
  return (from, most) => {
    const known = new Map([[from, 0]]);
    const done = new Set<string>();
    for (;;) {
      let next: string | undefined;
      for (const [one, long] of known) if (!done.has(one) && long <= most && (next === undefined || long < known.get(next)!)) next = one;
      if (next === undefined) return done;
      done.add(next);
      for (const { to, long } of joins.get(next) ?? []) if (known.get(next)! + long < (known.get(to) ?? Infinity)) known.set(to, known.get(next)! + long);
    }
  };
}

export const forced: PassageMaker = { kind: 'forced', find: weakWalls };
