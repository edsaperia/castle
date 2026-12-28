// The star clock at the head of a stairwell (docs/MACHINES.md, *The star clock*): the tower clock's own parts, small enough
// to hang on a wall. Its works are in the open under a dial whose stars go round with the hours, and its three bells strike
// as the tower's do (`src/machines/clock.ts`), but are small ones, which hide only a noise made near them.
import { direction, leftOf } from '../../architecture/plan';
import type { Point } from '../../grid/grid';
import { CLOCK_BELLS, HOUR, strikes } from '../../machines/clock';
import { letSwing } from '../../machines/hungBells';
import type { Machine, Part } from '../../machines/machine';
import { meshedTurn, teethOf } from '../../props/machineParts';
import { metres } from '../../scale';
import type { Building } from '../feature';
import { FLOOR, HALF_WALL } from '../measures';
import type { MachineMaker } from './makers';

/** Seconds from one part to the next as it starts, and seconds the weight takes from top to bottom. */
const NEXT = 0.45;
const FALLS = 40 * 60;
const TURNS = 0.12;
/** In grid units, on the wall: the dial, and how high its middle and the works under it are over the topmost floor. */
export const STAR_CLOCK = { radius: 0.36, dial: 1.36, works: 0.8, wide: 1.1, clear: 0.62 } as const;
/** Its bells, from the largest, and how far to the right each hangs. */
const BELLS = [[CLOCK_BELLS.hour, metres(0.13), 0.27], [CLOCK_BELLS.quarters[1], metres(0.1), 0.41], [CLOCK_BELLS.quarters[0], metres(0.08), 0.52]] as const;

/** Where it hangs: the wall that is best seen from the open middle, of those on the topmost floor that have nothing on them. */
export function starWallOf({ storeys, hasWindow, made: { lamps, furnishings, doors } }: Building): { room: string; middle: Point; inwards: Point; foot: number } | undefined {
  const well = storeys.plan.stairwells.find(({ isMagic }) => !isMagic);
  const room = well && storeys.at(well.from, well.cells[4]);
  if (!well || typeof room !== 'object') return undefined;
  const foot = (well.to - 1) * FLOOR;
  const [cx, cy] = storeys.cells.get(well.cells[4])!.centre;
  const isHere = ({ at: [, , z] }: { at: readonly [number, number, number] }) => z > foot - 0.2 && z < foot + FLOOR;
  const taken = [...lamps, ...furnishings.pieces, ...doors.pieces].filter(isHere).map(({ at }) => at);
  const walls = well.cells.flatMap((cell) => storeys.cells.get(cell)!.sides.flatMap((side, i) => {
    const stand = storeys.standing(well.to, cell, side);
    if (stand.kind !== 'wall' || stand.opening || side.length < STAR_CLOCK.wide || hasWindow(well.to, cell, i)) return [];
    const inwards = leftOf(direction(side.from, side.to));
    const middle: Point = [(side.from[0] + side.to[0]) / 2 + inwards[0] * HALF_WALL, (side.from[1] + side.to[1]) / 2 + inwards[1] * HALF_WALL];
    if (taken.some(([x, y]) => Math.hypot(x - middle[0], y - middle[1]) < STAR_CLOCK.clear)) return [];
    const away = Math.hypot(cx - middle[0], cy - middle[1]);
    return [{ room: room.id, middle, inwards, foot, seen: ((cx - middle[0]) * inwards[0] + (cy - middle[1]) * inwards[1]) / away }];
  }));
  return walls.sort((a, b) => b.seen - a.seen)[0];
}

export const starClock: MachineMaker = {
  name: 'star clock',
  goesWith: 'lift',
  tends(run) {
    const strike = strikes(run);
    return (seconds) => { strike(seconds); for (const [id] of BELLS) letSwing(run, id); };
  },

  make(castle): Machine | undefined {
    const wall = starWallOf(castle);
    if (!wall) return undefined;
    const { room, middle: [mx, my], inwards: [ix, iy], foot } = wall;
    const own = { room, yaw: Math.atan2(ix, -iy) };
    /** So far to the right, up from the floor and out from the wall, as one sees it from the room. */
    const place = (right: number, up: number, out: number) => ({ x: mx - iy * right + ix * out, y: foot + up, z: -(my + ix * right + iy * out) });
    const { works, dial, radius } = STAR_CLOCK;
    const driven = (by: string) => ({ needs: ['turning'], by: [by], after: NEXT }) as const;
    const [great, second, crown] = [0.15, 0.075, 0.1];
    const [drumAt, thick, wheels] = [{ right: -0.34, size: 0.05 }, metres(0.06), metres(0.16)];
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
      { id: 'pendulum', kind: 'pendulum', ...own, at: place(at.crown, works, metres(0.24)), size: metres(1), rate: Math.sqrt(9.81), ...driven('crown wheel') },
      { id: 'hands', kind: 'hands', what: 'stars', ...own, at: place(0, dial, 0), size: radius, rate: 1 / HOUR, ...driven('second wheel') },
      ...BELLS.map(([id, size, right]): Part => ({ id, kind: 'bell', what: 'hung', ...own, at: place(right, works + 0.17, metres(0.2)), size, reach: metres(0.2), rate: 0, needs: ['turning'], by: ['hands'] })),
    ];
    return { name: 'star clock', parts };
  },
};
