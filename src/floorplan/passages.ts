// The passages of a castle: ways that are not simply walked, one kind for each way of going (docs/WAYS.md; #273). Each maker
// looks at a finished plan and says where one of its kind can be. They are only made where a heist's way asks for the kind,
// so any other castle is as it was. A new kind of passage is a maker of its own and one line here.
import type { PassageKind } from '../recipe/criticalRoute';
import { crawled } from '../castle/crawled';
import { balanced } from './balanced';
import { forced } from './forced';
import type { FloorPlan, Passage } from './floorPlan';

export interface PassageMaker {
  kind: PassageKind;
  /** Every passage of its kind that the plan has a place for. It may look at the ask (`plan.recipe.criticalRoute`), and changes nothing. */
  find(plan: FloorPlan): Passage[];
}

export const PASSAGE_MAKERS: readonly PassageMaker[] = [
  balanced,
  crawled,
  forced,
];

/** The plan with the passages of the kinds that its heist's ways ask for. */
export function withPassages(plan: FloorPlan, makers: readonly PassageMaker[] = PASSAGE_MAKERS): FloorPlan {
  const asked = new Set(plan.recipe.criticalRoute?.ways.flatMap(({ kinds = [] }) => kinds) ?? []);
  if (asked.size === 0) return plan;
  return { ...plan, passages: makers.filter(({ kind }) => asked.has(kind)).flatMap((maker) => maker.find(plan)) };
}
