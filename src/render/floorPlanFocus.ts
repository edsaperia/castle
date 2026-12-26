import type { FloorPlan } from '../floorplan/floorPlan';
import { H, type Point } from '../grid/grid';

/** One grand thing of a castle to look at by itself. */
export interface Focus {
  name: string;
  /** What is drawn: these cells, and the courts near them. */
  cells: ReadonlySet<string>;
  courts: ReadonlySet<string>;
  /** Where the camera looks, how much it takes in, and the way it stands off, in plan. */
  middle: Point;
  height: number;
  radius: number;
  from: Point;
}

/** A cell's place on the lattice of cells: along the way in through the gate, and across it. */
const placeOf = (cell: string): [number, number] => {
  const [u, v] = cell.split(':')[1].split(',').map(Number);
  return [(u + v) / 2, (v - u) / 2];
};
const planOf = ([a, b]: readonly [number, number]): Point => [(a - b) * H, (a + b) * H];

/** Every bridge, great arch, tower and stairwell of a castle, each with a name and what to show of it. */
export function focusesOf(plan: FloorPlan): Focus[] {
  const places = new Map([...new Set([...plan.rooms.flatMap(({ cells }) => cells), ...plan.floors.flatMap(({ solid }) => solid)])].map((cell) => [cell, placeOf(cell)] as const));
  const make = (name: string, own: readonly string[], height: number, reach: readonly [number, number], alongA: boolean, extra = 0): Focus => {
    const at = own.map(placeOf);
    const [as, bs] = [at.map(([a]) => a), at.map(([, b]) => b)];
    const [a0, a1, b0, b1] = [Math.min(...as), Math.max(...as), Math.min(...bs), Math.max(...bs)];
    const within = (margin: readonly [number, number]) => new Set([...places].flatMap(([cell, [a, b]]) =>
      (a >= a0 - margin[0] && a <= a1 + margin[0] && b >= b0 - margin[1] && b <= b1 + margin[1] ? [cell] : [])));
    // From the side with more open ground before it, a little askew.
    const [dx, dy] = planOf(alongA ? [-0.45, 1] : [-1, 0.45]);
    const size = Math.hypot(dx, dy);
    return {
      name, cells: within(reach), courts: within([4, 4]), middle: planOf([(a0 + a1) / 2, (b0 + b1) / 2]), height,
      radius: Math.max(a1 - a0, b1 - b0, 3) * 1.1 + 3 + extra, from: [dx / size, dy / size],
    };
  };
  return [
    ...(plan.channel?.bridges ?? []).filter(({ isAcross }) => isAcross).map(({ cells }, i) => make(`Bridge ${i + 1}`, cells, 2, [2, 0], true, 3)),
    ...plan.arches.map(({ cells, floor, over, length }, i) => {
      const bs = cells.map((cell) => placeOf(cell)[1]);
      const alongA = Math.max(...bs) - Math.min(...bs) + 1 !== length;
      return make(`Great arch ${i + 1}${over === 'hall' ? ', over a hall' : ''}`, cells, floor - 1, over === 'hall' ? [0, 0] : alongA ? [2, 0] : [0, 2], alongA);
    }),
    ...plan.towers.filter(({ standsOn }) => standsOn === null).map(({ cells, to }, i) => make(`Great tower ${i + 1}`, cells, to, [0, 0], true, to * 0.9)),
    ...plan.stairwells.map(({ cells, to }, i) => make(`Open stairwell ${i + 1}`, cells, to, [0, 0], false, to * 0.6)),
  ];
}
