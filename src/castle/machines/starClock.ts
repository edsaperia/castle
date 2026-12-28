// The star clock at the head of a stairwell (docs/MACHINES.md, *The star clock*): the tower clock's own parts, small enough
// to hang on a wall. Its works are in the open under a dial whose stars go round with the hours, and its three bells strike
// as the tower's do (`src/machines/clock.ts`), but are small ones, which hide only a noise made near them. Beside a lift it
// drives that: under it is a shelf with Mouse's train (`clockTrain.ts`), and from there a shaft goes up and over to the lift's wheel.
import { direction, leftOf } from '../../architecture/plan';
import type { Point } from '../../grid/grid';
import { CLOCK_BELLS, HOUR, strikes } from '../../machines/clock';
import { letSwing } from '../../machines/hungBells';
import type { Machine, Part } from '../../machines/machine';
import { meshedTurn, teethOf } from '../../props/machineParts';
import { metres } from '../../scale';
import { MIDDLE, UNIT } from '../../minigames/cogs/measures';
import { layWorks, type Peg } from '../../minigames/cogs/works';
import { FRAME } from '../../props/clockFrame';
import type { Building } from '../feature';
import type { Storeys } from '../storeys';
import { FLOOR, HALF_WALL } from '../measures';
import { STAR_TRAIN, TRAIN, tendTrain } from './clockTrain';
import { LIFT_DRIVE, shaftOf, UNDER } from './lift';
import { liftPlaceOf } from './liftPlace';
import type { MachineMaker } from './makers';

/** Seconds from one part to the next as it starts, and seconds the weight takes from top to bottom. */
const NEXT = 0.45;
const FALLS = 40 * 60;
const TURNS = 0.12;
/** In grid units, on the wall: the dial, and how high its middle and the works under it are over the topmost floor. */
export const STAR_CLOCK = { radius: 0.36, dial: 1.36, works: 0.8, wide: 1.1, clear: 0.62 } as const;
/** Its bells, from the largest, and how far to the right each hangs. */
const BELLS = [[CLOCK_BELLS.hour, metres(0.13), 0.16], [CLOCK_BELLS.quarters[1], metres(0.1), 0.29], [CLOCK_BELLS.quarters[0], metres(0.08), 0.385]] as const;

/** The shelf with Mouse's train: how far out from the wall it is, from and to; and the shafts from it: how high under it, how far right the one goes up, how high it goes across to the lift, and how far beside the lift's rope that ends. In grid units. */
export const STAR_SHELF = { from: metres(0.05), to: metres(0.45), wide: metres(1.1), under: metres(0.59) } as const;
const DRIVES = { out: metres(0.03), right: 0.48, across: 1.4, beside: 0.17 } as const;

/** Where it hangs: by a lift, the wall of the deck at its head, where there is floor before it; else the wall that is best seen from the open middle. Of those on the topmost floor that have nothing on them. */
export function starWallOf({ storeys, hasWindow, made: { lamps, furnishings, doors } }: Building): { room: string; middle: Point; inwards: Point; foot: number; isByLift: boolean } | undefined {
  const own = starWallsOf(storeys, hasWindow);
  if (!own) return undefined;
  const { room, foot } = own;
  const isHere = ({ room: one, at: [, , z] }: { room: string | null; at: readonly [number, number, number] }) => one === room && z > foot - 0.2 && z < foot + FLOOR;
  const taken = [...lamps, ...furnishings.pieces, ...doors.pieces].filter(isHere).map(({ at }) => at);
  return own.walls.filter(({ middle }) => !taken.some(([x, y]) => Math.hypot(x - middle[0], y - middle[1]) < STAR_CLOCK.clear))[0];
}

/** The walls it could hang on, best first, before anything is put on them; nothing where the castle has no open stairwell. */
function starWallsOf(storeys: Storeys, hasWindow: Building['hasWindow']) {
  const well = storeys.plan.stairwells.find(({ isMagic }) => !isMagic);
  const room = well && storeys.at(well.from, well.cells[4]);
  if (!well || typeof room !== 'object') return undefined;
  const foot = (well.to - 1) * FLOOR;
  const [cx, cy] = storeys.cells.get(well.cells[4])!.centre;
  const deck = liftPlaceOf(storeys.plan)?.deck;
  const walls = well.cells.flatMap((cell) => storeys.cells.get(cell)!.sides.flatMap((side, i) => {
    const stand = storeys.standing(well.to, cell, side);
    if (stand.kind !== 'wall' || stand.opening || side.length < STAR_CLOCK.wide || hasWindow(well.to, cell, i)) return [];
    const inwards = leftOf(direction(side.from, side.to));
    const middle: Point = [(side.from[0] + side.to[0]) / 2 + inwards[0] * HALF_WALL, (side.from[1] + side.to[1]) / 2 + inwards[1] * HALF_WALL];
    const away = Math.hypot(cx - middle[0], cy - middle[1]);
    return [{ room: room.id, middle, inwards, foot, isByLift: cell === deck, seen: ((cx - middle[0]) * inwards[0] + (cy - middle[1]) * inwards[1]) / away }];
  }));
  return { room: room.id, foot, walls: walls.sort((a, b) => Number(b.isByLift) - Number(a.isByLift) || b.seen - a.seen) };
}

export const starClock: MachineMaker = {
  name: 'star clock',
  goesWith: 'lift',
  // Before the castle has its windows, any wall of the right length may be one.
  canBe: (storeys) => (starWallsOf(storeys, () => false)?.walls.length ?? 0) > 0,
  tends(run) {
    const [strike, tend] = [strikes(run), tendTrain(run)];
    return (seconds) => { tend(); strike(seconds); for (const [id] of BELLS) letSwing(run, id); };
  },

  make(castle): Machine | undefined {
    const wall = starWallOf(castle);
    if (!wall) return undefined;
    const { storeys: storeysOf } = castle;
    const { room, middle: [mx, my], inwards: [ix, iy], foot, isByLift } = wall;
    const own = { room, yaw: Math.atan2(ix, -iy) };
    /** So far to the right, up from the floor and out from the wall, as one sees it from the room. */
    const place = (right: number, up: number, out: number) => ({ x: mx - iy * right + ix * out, y: foot + up, z: -(my + ix * right + iy * out) });
    const { works, dial, radius } = STAR_CLOCK;
    const driven = (by: string) => ({ needs: ['turning'], by: [by], after: NEXT }) as const;
    const [great, second, crown] = [0.15, 0.075, 0.1];
    const [drumAt, thick, wheels] = [{ right: -0.434, size: 0.05 }, metres(0.06), metres(0.16)];
    const at = { great: drumAt.right, second: drumAt.right + great + second, crown: drumAt.right + great + second * 2 + crown };
    // Each stands to the right of the last.
    const turnOf = (size: number, turn: number, next: number) => meshedTurn(size, turn, next, 0);
    const [secondTurn, secondRate] = [turnOf(great, 0, second), (TURNS * teethOf(great)) / teethOf(second)];
    const parts: Part[] = [
      { id: 'weight', kind: 'weight', ...own, at: place(drumAt.right - drumAt.size, works, thick), size: metres(0.07), rate: 1 / FALLS, ends: true, starts: 0.12, reach: 0.4 },
      { id: 'drum', kind: 'drum', what: 'rope', gives: 'turning', ...own, at: place(drumAt.right, works, thick), size: drumAt.size, rate: -TURNS, needs: ['pulling'], by: ['weight'], after: NEXT },
      { id: 'great wheel', kind: 'cog', ...own, at: place(at.great, works, wheels), size: great, reach: metres(0.2), rate: -TURNS, ...driven('drum') },
      { id: 'second wheel', kind: 'cog', ...own, at: place(at.second, works, wheels), size: second, reach: metres(0.2), rate: secondRate, starts: secondTurn, ...driven('great wheel') },
      { id: 'crown wheel', kind: 'cog', ...own, at: place(at.crown, works, wheels), size: crown, reach: metres(0.2), rate: (-secondRate * teethOf(second)) / teethOf(crown), starts: turnOf(second, secondTurn, crown), ...driven('second wheel') },
      { id: 'pendulum', kind: 'pendulum', ...own, at: place(at.crown, works, metres(0.1)), size: metres(0.55), rate: Math.sqrt(9.81 / 0.55), ...driven('crown wheel') },
      { id: 'hands', kind: 'hands', what: 'stars', ...own, at: place(0, dial, 0), size: radius, rate: 1 / HOUR, ...driven(isByLift ? TRAIN.id : 'second wheel') },
      ...BELLS.map(([id, size, right]): Part => ({ id, kind: 'bell', what: 'hung', ...own, at: place(right, works + 0.17, metres(0.2)), size, reach: metres(0.2), rate: 0, needs: ['turning'], by: ['hands'] })),
    ];
    if (isByLift) parts.push(...trainFrom(at.second));
    return { name: 'star clock', parts };

    /** The shaft down from a wheel so far to the right, Mouse's train, and the shafts from that to the lift. */
    function trainFrom(right: number): Part[] {
      const own = layWorks(STAR_TRAIN, storeysOf.plan.seed);
      const middle = (STAR_SHELF.from + STAR_SHELF.to) / 2;
      const onShelf = ({ x, y }: Peg) => ({ right: (x - MIDDLE.x) * UNIT, out: middle - (y - MIDDLE.y) * UNIT });
      const wall = { room, yaw: Math.atan2(ix, -iy) };
      const turns = (by: string) => ({ rate: TURNS * 2, needs: ['turning'], by: [by], after: 0.15 }) as const;
      const upright = (id: string, x: number, z: number, from: number, to: number, by: string): Part => ({ id, kind: 'shaft', what: 'upright', ...wall, at: place(x, (from + to) / 2, z), size: Math.abs(to - from), ...turns(by) });
      const across = (id: string, p: Part['at'], q: Part['at'], by: string): Part => ({ id, kind: 'shaft', room, at: { x: (p.x + q.x) / 2, y: p.y, z: (p.z + q.z) / 2 }, yaw: Math.atan2(q.x - p.x, q.z - p.z), size: Math.hypot(q.x - p.x, q.z - p.z), ...turns(by) });
      const { under } = STAR_SHELF;
      const [drives, goal] = [onShelf(own.drive), onShelf(own.goals[0])];
      // To beside the lift's rope, on the side that it is come to from, and up to its wheel.
      const lift = shaftOf(storeysOf)!;
      const top = place(DRIVES.right, DRIVES.across, DRIVES.out);
      const [dx, dz] = [lift.at.x - top.x, lift.at.z - top.z];
      const far = Math.hypot(dx, dz);
      const end = { x: lift.at.x - (dx / far) * DRIVES.beside, y: top.y, z: lift.at.z - (dz / far) * DRIVES.beside };
      const over = lift.ceiling - UNDER;
      return [
        { id: 'shelf', kind: 'works', what: 'shelf', ...wall, at: place(0, metres(FRAME.plate), middle), size: STAR_SHELF.wide, reach: STAR_SHELF.to - STAR_SHELF.from, rate: 0 },
        upright('down shaft', right, DRIVES.out, under, works, 'second wheel'),
        across('driving shaft', place(right, under, DRIVES.out), place(drives.right, under, drives.out), 'down shaft'),
        { id: 'first wheel', kind: 'cog', what: TRAIN.drive, ...wall, at: place(drives.right, metres(FRAME.plate), drives.out), size: own.drive.size * UNIT, ...turns('driving shaft') },
        { id: TRAIN.id, kind: 'cog', what: TRAIN.what, ...wall, at: place(0, metres(FRAME.plate), middle), size: MIDDLE.x * UNIT, ...turns('first wheel'), after: NEXT, works: { round: own.round, seed: own.seed } },
        across('driven shaft', place(goal.right, under, goal.out), place(DRIVES.right, under, DRIVES.out), TRAIN.id),
        upright('rising shaft', DRIVES.right, DRIVES.out, under, DRIVES.across, 'driven shaft'),
        across('leading shaft', top, end, 'rising shaft'),
        { id: LIFT_DRIVE, kind: 'shaft', what: 'upright', room, yaw: 0, at: { ...end, y: (top.y + over) / 2 }, size: over - top.y, ...turns('leading shaft') },
      ];
    }
  },
};
