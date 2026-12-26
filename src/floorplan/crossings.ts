import type { FloorPlan } from './floorPlan';

/** A place where one route passes straight above another: route `over` on `floor`, route `under` one floor down. */
export interface Crossing {
  cell: string;
  floor: number;
  over: number;
  under: number;
}

/** Every such place. Stairs do not count: a route has to be walking along on both floors. */
export function findCrossings(plan: Pick<FloorPlan, 'rooms' | 'routes'>): Crossing[] {
  const stairs = new Set(plan.rooms.flatMap(({ kind, cells, floor }) =>
    (kind === 'stairTower' || kind === 'straightStair' ? cells.flatMap((cell) => [`${floor}/${cell}`, `${floor + 1}/${cell}`]) : [])));
  const walked = new Map<string, number[]>();
  plan.routes.forEach((route, i) => {
    for (const { floor, cell } of route) {
      const key = `${floor}/${cell}`;
      if (!stairs.has(key)) walked.set(key, [...(walked.get(key) ?? []), i]);
    }
  });
  return plan.routes.flatMap((route, over) => route.flatMap(({ floor, cell }) =>
    (stairs.has(`${floor}/${cell}`) ? [] : (walked.get(`${floor - 1}/${cell}`) ?? [])
      .filter((under) => under !== over)
      .map((under) => ({ cell, floor, over, under })))));
}
