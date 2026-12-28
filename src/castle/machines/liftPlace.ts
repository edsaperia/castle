// Where a castle's lift goes: up the open middle of its stairwell (docs/MACHINES.md, *The lift*). One gets in from the
// floor at its foot, on the side away from the first steps, and out at its head on to a deck beside the topmost landing,
// where no flight goes on. Read from the plan alone, for the stairs, the lamps and the machine to agree on it.
import type { FloorPlan, Stairwell } from '../../floorplan/floorPlan';

export interface LiftPlace {
  readonly well: Stairwell;
  /** The cell it goes up in, the one at its foot that one gets in from, and the one at its head that has the deck. */
  readonly shaft: string;
  readonly foot: string;
  readonly deck: string;
}

/** How many quarter turns round from the way out at its head the way in at its foot is, as `src/castle/carriers.ts` counts them. */
export function entersAt({ shaft, foot, deck }: LiftPlace): 0 | 1 | 2 | 3 {
  // Cells are named by where they are in plan; in the drawing, plan's y is -z.
  const at = (cell: string) => cell.split(':')[1].split(',').map(Number);
  const [[a, b], [c, d], [e, f]] = [shaft, deck, foot].map(at);
  const [ox, oz, ex, ez] = [c - a, b - d, e - a, b - f];
  return ox * ex + oz * ez > 1 ? 0 : ox * ex + oz * ez < -1 ? 2 : -oz * ex + ox * ez > 0 ? 1 : 3;
}

/** Whether two cells have a side in common, by their names. */
function areBeside(one: string, other: string): boolean {
  const [[a, b], [c, d]] = [one, other].map((cell) => cell.split(':')[1].split(',').map(Number));
  return Math.abs(a - c) === 1 && Math.abs(b - d) === 1;
}

const known = new WeakMap<object, LiftPlace | null>();

/** In the first stairwell that has walls to hold its wheel, of a castle whose recipe asks for it. */
export function liftPlaceOf(plan: Pick<FloorPlan, 'recipe' | 'stairwells' | 'stairs'>): LiftPlace | undefined {
  if (plan.recipe.machine !== 'lift' && plan.recipe.machine !== 'all') return undefined;
  // The plan as it is dressed has the same stairwells in the same list.
  const before = known.get(plan.stairwells);
  if (before !== undefined) return before ?? undefined;
  const well = plan.stairwells.find(({ isMagic }) => !isMagic);
  const flights = plan.stairs.filter(({ kind, over }) => kind === 'flight' && over?.every((cell) => well?.cells.includes(cell)));
  const besideLanding = (floor: number, taken: (flight: (typeof flights)[number]) => string | undefined) => {
    const landing = well!.landings[floor - well!.from];
    const steps = new Set(flights.map(taken));
    return well!.cells.find((cell) => areBeside(cell, landing) && !steps.has(cell));
  };
  const foot = well && besideLanding(well.from, ({ bottom, over }) => (bottom.floor === well.from ? over![0] : undefined));
  const deck = well && besideLanding(well.to, ({ top, over }) => (top.floor === well.to ? over!.at(-1) : undefined));
  const place = foot && deck ? { well, shaft: well.cells[4], foot, deck } : null;
  known.set(plan.stairwells, place);
  return place ?? undefined;
}

/** Whether a cell is the deck at a lift's head, whose wall is kept for the star clock that drives it: no window, torch or painting is there. */
export function isAtLiftHead(plan: Parameters<typeof liftPlaceOf>[0], floor: number, cell: string): boolean {
  const place = liftPlaceOf(plan);
  return place !== undefined && place.deck === cell && place.well.to === floor;
}
