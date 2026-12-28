// The one wall that Dog breaks in a heist (docs/WAYS.md, *The weak wall*): of the weak walls that her ways would go by, the
// first is made a doorway on the finished plan, walled up until she comes. So the castle is dressed for it like for any other
// doorway, and once it is broken it is a way for everybody. Plain data.
import type { CriticalAnswer, FloorPlan, Opening, Passage } from './floorPlan';
import { planCellsOf } from '../architecture/planCells';
import { wallKey } from '../castle/insideWalls';

type Ways = CriticalAnswer['ways'];
/** Whether somebody walks a way as it was answered: not to the first scene of a later round, which goes on from where the last round ended. */
const isWalkedSo = ({ stops }: CriticalAnswer) => {
  const played = stops.flatMap(({ given, asked }) => (given && !asked.wayIn && asked.round !== undefined ? [asked] : []));
  const first = Math.min(...played.map(({ round }) => round!));
  const gathered = new Set(played.filter(({ round }, i) => round !== first && played.findIndex((one) => one.round === round) === i).map(({ id }) => id));
  return ({ asked: { to } }: Ways[number]) => !gathered.has(to);
};
const takenIn = (ways: Ways) => ways.flatMap((way) => (way.given ? way.stretches ?? [] : [])).map(({ passage }) => passage);

/** The wall between the two cells of a weak wall, as the doorway in it. */
function openingIn(plan: FloorPlan, { from, to }: Passage): Opening {
  const side = planCellsOf(plan.floors[0].cuts).get(from.cell)!.sides.find(({ beyond }) => beyond === to.cell)!;
  return { floor: from.floor, kind: 'doorway', between: [from.cell, to.cell], edge: [side.from, side.to] };
}

/**
 * The plan with the first weak wall that its answer goes by broken into a doorway, and with no other. `answer` answers the
 * heist's ways again, for some passages: those that would have gone by another weak wall go round by this one, or walk.
 */
export function withWalledUp(plan: FloorPlan, answer: (passages: Passage[]) => CriticalAnswer): FloorPlan {
  const passages = plan.passages ?? [];
  const isWeak = ({ kind }: Passage) => kind === 'forced';
  if (!passages.some(isWeak) || !plan.critical) return plan;
  const others = passages.filter((one) => !isWeak(one));
  const taken = new Set(takenIn(plan.critical.ways));
  // Not one that Mouse is to crawl inside.
  const crawled = new Set(others.flatMap(({ id, from: { floor }, walls = [] }) => (taken.has(id) ? walls.map((wall) => `${floor} ${wall}`) : [])));
  const weak = takenIn(plan.critical.ways.filter(isWalkedSo(plan.critical))).flatMap((id) => passages.filter((one) => one.id === id && isWeak(one))).map((passage) => ({ passage, opening: openingIn(plan, passage) }))
    .find(({ opening: { floor, edge } }) => !crawled.has(`${floor} ${wallKey(...edge)}`));
  if (!weak) return { ...plan, passages: others, critical: answer(others) };
  const { id } = weak.passage;
  const critical = answer([...others, weak.passage]);
  return {
    ...plan, passages: others, openings: [...plan.openings, weak.opening], walledUp: weak.opening,
    // It is walked by, once it is broken.
    critical: { ...critical, ways: critical.ways.map((way) => { if (!way.given || !way.stretches) return way; const { stretches, ...rest } = way; const left = stretches.filter(({ passage }) => passage !== id); return left.length ? { ...rest, stretches: left } : rest; }) },
  };
}

/** Whether an opening of a plan is the one that is walled up. */
export const isWalledUp = ({ walledUp }: Pick<FloorPlan, 'walledUp'>, { floor, between }: Pick<Opening, 'floor' | 'between'>): boolean => walledUp !== undefined && walledUp.floor === floor && walledUp.between.every((cell) => between.includes(cell));
