// Short walks between the things that happen in a heist (docs/heist/short-walks.md): how long they are in a castle, from
// its plan alone, so that the best of a few castles can be had before one is dressed.
import type { FloorPlan } from '../floorplan/floorPlan';
import { onFoot } from '../floorplan/onFoot';
import { metres } from '../scale';

/** Of the castles looked at for one heist (the recipe's `shortWalks`), one whose longest walk is no longer than this is had at once: 60 m, which has something in its middle. */
export const ENOUGH = metres(60);
/** What else is weighed, as metres of its longest walk. */
const WORTH = {
  /** A stop that the castle has no place for, or no way to. */
  missing: metres(60),
  /** No tower to climb, where one was asked for. */
  noTower: metres(200),
  /** No way out underground from the jail: whoever leaves then goes back the way they came. Of a room upstairs nobody asks that. */
  noPassage: metres(30),
  /** The last way doesn't come through the hall where a guard waits for his dinner. */
  noHall: metres(15),
} as const;
/** The share that ground walked again counts for, on top of being walked. */
const AGAIN = 0.5;

export interface Walks {
  /** Each walk from what happens to what happens next, in grid units, in the order that they are walked, and how much of it has been walked before. */
  readonly legs: readonly { readonly to: string; readonly long: number; readonly again: number }[];
  readonly longest: number;
  /** All of it in one number, the less the better. */
  readonly cost: number;
}

/** The walks of the heist that a castle was built round. */
export function walksIn(plan: FloorPlan): Walks {
  const foot = onFoot(plan);
  const crown = new Set(plan.rooms.flatMap(({ id, kind }) => (kind === 'topRoom' ? foot.cellsOf(id) : [])));
  const given = plan.critical?.stops ?? [];
  // In the order that they are played: where somebody is freed first, their jail is before all else.
  const isJail = ({ asked }: (typeof given)[number]) => plan.recipe.frees !== null && plan.recipe.freesFirst > 0 && asked.purpose === 'dungeon';
  const stops = [...given.filter(isJail), ...given.filter((stop) => !isJail(stop))];
  const known = new Set<string>();
  const legs: { to: string; long: number; again: number }[] = [];
  const entry = plan.climbingTower?.window ?? stops.flatMap((stop) => (stop.given && stop.asked.wayIn ? [stop.room] : []))[0];
  let from = entry === undefined ? [] : foot.cellsOf(entry);
  let passesHall = false;
  const hall = stops.flatMap((stop) => (stop.given && stop.asked.purpose === 'great hall' ? [stop.room] : []))[0];
  for (const stop of stops) {
    if (!stop.given || stop.asked.wayIn || !from.length) continue;
    // Up to the very door of one who is shut in their own room: the nursery before it may be a long one.
    const to = new Set(stop.asked.purpose === 'dungeon' && plan.dungeon?.isOwnRoom ? plan.dungeon.cells.map(({ from }) => `${plan.dungeon!.floor} ${from}`) : foot.cellsOf(stop.room));
    const isCrown = stop.asked.purpose === 'crown room' || stop.asked.purpose === 'strongroom';
    const way = foot.way(from, to, isCrown ? undefined : crown);
    if (!way) continue;
    let again = 0;
    for (let i = 1; i < way.cells.length; i++) {
      const step = [way.cells[i - 1], way.cells[i]].sort().join();
      if (known.has(step)) again++;
      known.add(step);
    }
    if (isCrown && hall !== undefined) { const own = new Set(foot.cellsOf(hall)); passesHall = way.cells.some((cell) => own.has(cell)); }
    legs.push({ to: stop.asked.purpose, long: way.long, again: way.cells.length > 1 ? (way.long * again) / (way.cells.length - 1) : 0 });
    from = [way.cells[way.cells.length - 1]];
  }
  const longest = Math.max(0, ...legs.map(({ long }) => long));
  const missing = stops.filter(({ asked }) => !asked.wayIn).length - legs.length;
  const cost = longest + AGAIN * legs.reduce((sum, { again }) => sum + again, 0) + missing * WORTH.missing + (plan.recipe.climbingTower !== 'none' && !plan.climbingTower ? WORTH.noTower : 0)
    + (plan.recipe.frees !== null && !plan.dungeon?.isOwnRoom && !plan.critical?.waysOut.some(({ by }) => by === 'underneath') ? WORTH.noPassage : 0) + (plan.recipe.grandFeature === 'great kitchen' && !passesHall ? WORTH.noHall : 0);
  return { legs, longest, cost };
}
