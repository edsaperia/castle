// Foxhall's vault (#407): where one of the family sleeps at a table against its wall, with the crown on a crooked hook behind
// him. It is chosen from the plan alone, before the room is furnished, so that the floor there is kept clear for him, and for
// a fox behind him. Plain data, and whether the steady paw (`src/minigames/paw/`) is just then played there, which draws the
// hook and the crown itself meanwhile.
import { direction, distance, leftOf } from '../architecture/plan';
import type { Point } from '../grid/grid';
import { CROWN_HUNG, OUT, TABLE } from '../minigames/paw/measures';
import { bentWire, onWire } from '../minigames/paw/wire';
import { metres } from '../scale';
import { away, type Footprint } from './footprint';
import { FLOOR, HALF_WALL } from './measures';
import type { Storeys } from './storeys';

/** The middle of the wall's face behind his table, the level way out from it, both in plan, and the floor's height. */
export interface CrownHook { readonly room: string; readonly at: Point; readonly out: Point; readonly base: number }

/** So much of the wall, to each side of the table's middle, and so much of the floor out from it: what the steady paw asks of any room. */
const CLEAR = { side: metres(0.8), out: metres(2.75), body: metres(0.32), door: metres(0.7) } as const;
const known = new WeakMap<Storeys['plan'], CrownHook | undefined>();

/** The one in a castle whose strongroom is the family's; nothing in any other, or where no wall of it has the space. */
export function crownHookIn(storeys: Storeys): CrownHook | undefined {
  const { plan } = storeys;
  if (!known.has(plan)) known.set(plan, plan.recipe.strongroom === 'family' ? find(storeys) : undefined);
  return known.get(plan);
}

function find(storeys: Storeys): CrownHook | undefined {
  const own = storeys.plan.strongroom;
  const room = own && storeys.plan.rooms.find(({ id }) => id === own.room);
  if (!own || !room) return undefined;
  const within = new Set(room.cells);
  const walls = room.cells.flatMap((cell) => storeys.cells.get(cell)!.sides.map((side) => ({ side, stand: storeys.standing(room.floor, cell, side) })))
    .filter(({ side, stand }) => stand.kind !== 'clear' || (side.beyond !== undefined && !within.has(side.beyond)));
  const [[ax, ay], [bx, by]] = own.edge;
  const door: Point = [(ax + bx) / 2, (ay + by) / 2];
  return walls.flatMap(({ side: { from, to }, stand }) => {
    if (stand.kind !== 'wall' || stand.opening || distance(from, to) < CLEAR.side * 2) return [];
    const along = direction(from, to);
    const out = leftOf(along);
    const at: Point = [(from[0] + to[0]) / 2 + out[0] * HALF_WALL, (from[1] + to[1]) / 2 + out[1] * HALF_WALL];
    const hook: CrownHook = { room: room.id, at, out, base: (room.floor - 1) * FLOOR };
    // Somebody can stand anywhere on it, but close to the wall itself.
    const isClear = [0.35, 0.6, 0.85, 1].every((far) => [-1, 0, 1].every((aside) => {
      const [f, s] = [CLEAR.out * far - (far === 1 ? CLEAR.body / 2 : 0), aside * (CLEAR.side - CLEAR.body / 2)];
      const [x, y] = [at[0] + out[0] * f + along[0] * s, at[1] + out[1] * f + along[1] * s];
      return within.has(storeys.cellAt(x, y) ?? '') && walls.every((wall) => farFrom([x, y], wall.side.from, wall.side.to) > HALF_WALL + CLEAR.body / 2);
    }));
    const byDoor = away(keptFor(hook), door);
    return isClear && byDoor > CLEAR.door ? [{ hook, byDoor }] : [];
  }).sort((a, b) => b.byDoor - a.byDoor)[0]?.hook;
}

function farFrom([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(ax + dx * t - x, ay + dy * t - y);
}

/** A place by it: so far out from the wall, and so far to the right of whoever stands behind him. */
export const byHook = ({ at: [x, y], out: [ox, oy] }: Pick<CrownHook, 'at' | 'out'>, far: number, right = 0): Point => [x + ox * far - oy * right, y + oy * far + ox * right];
/** How a great prize hangs from a crooked hook, if it does: Foxhall's crown, from the chair of whoever sleeps there; or Belfry Crag's bell, from the bar that he sleeps on. */
export type Hangs = 'hung' | 'from a bar';
/** The hook is crooked for this castle by the round that its heist plays there: Foxhall's is the hardest. */
export const HOOK_ROUNDS = { hung: 3, 'from a bar': 2 } as const satisfies Record<Hangs, number>;
/** The bell as it hangs there, by the stone on top of its frame: its middle is so far behind the wire. */
export const BELL_HUNG = { height: metres(0.415), link: metres(0.012), behind: metres(0.17) } as const;
/** Under the crown, or the bell, on the floor, as it hangs in the hook's first dip, which each castle's has elsewhere; and how high its foot is. */
export function crownPlace(own: CrownHook, seed: number, how: Hangs = 'hung'): Point {
  const wire = bentWire(HOOK_ROUNDS[how], seed);
  return byHook(own, OUT.hook - (how === 'hung' ? CROWN_HUNG : BELL_HUNG).behind, onWire(wire, wire.dips[0]).x);
}
export const CROWN_UP = metres(0.54);
/** What he sits at, with its stool, as the furniture has it: so wide, deep and high. */
export const COUSINS_TABLE = { wide: TABLE, deep: metres(1), high: metres(0.96) } as const;

let played: object | undefined;
/** The crown is being played for in this castle: until it is not, its own hook and crown are not to be seen. */
export const setCrownPlayed = (dressed: object, isPlayed: boolean): void => { if (isPlayed) played = dressed; else if (played === dressed) played = undefined; };
export const isCrownPlayed = (dressed: object): boolean => played === dressed;

/** Half as wide as the way from the door to there that is kept clear. */
const LANE = metres(0.36);
/** The way in from the door, by the middle of the cell within it, to where Fox stands behind him. */
export function wayToHook({ plan, cells }: Pick<Storeys, 'plan' | 'cells'>, hook: CrownHook): Footprint[] {
  const { edge: [[ax, ay], [bx, by]], between: [inside] } = plan.strongroom!;
  const through: Point[] = [[(ax + bx) / 2, (ay + by) / 2], cells.get(inside)!.centre, byHook(hook, CLEAR.out - CLEAR.body)];
  return through.slice(1).flatMap((to, i) => {
    const from = through[i];
    const long = distance(from, to);
    return long < 0.01 ? [] : [{ at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], run: direction(from, to), long: long / 2, wide: LANE }];
  });
}
/** The floor that is his and Fox's. */
export const keptFor = ({ at: [x, y], out }: CrownHook): Footprint => ({ at: [x + (out[0] * CLEAR.out) / 2, y + (out[1] * CLEAR.out) / 2], run: out, long: CLEAR.out / 2, wide: CLEAR.side });
