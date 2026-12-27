// Where Dog's work in a heist needs them, the doorways become arches, on the finished plan of the castle, as the climbing
// towers are put on last (#94, #212): crates and sacks are 2.3 m wide, and go through an arcade between tilted squares
// (2.6 m), not through a doorway (1.7 m). Plain data.
import type { FloorPlan, Opening } from './floorPlan';

/** The plan with arcades in place of the doorways named, each by its floor and its two cells. */
export function withArches(plan: FloorPlan, doorways: readonly { readonly floor: number; readonly between: readonly [string, string] }[]): FloorPlan {
  if (!doorways.length) return plan;
  const named = new Set(doorways.flatMap(({ floor, between: [a, b] }) => [`${floor} ${a} ${b}`, `${floor} ${b} ${a}`]));
  const openings = plan.openings.map((opening): Opening => (opening.kind === 'doorway' && named.has(`${opening.floor} ${opening.between[0]} ${opening.between[1]}`) ? { ...opening, kind: 'arcade' } : opening));
  return { ...plan, openings };
}
