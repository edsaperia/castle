// Which rooms a heist's plan has asked for, and what for (docs/CRITICAL_ROUTE.md): the dressing furnishes those so, and
// keeps the rest from being taken for one that is to be the castle's only one.
import type { FloorPlan } from '../floorplan/floorPlan';
import type { StopPurpose } from '../recipe/criticalRoute';

/** What the rooms that were asked for as the castle's only ones are for: no other room is to be the same. */
export const onlyPurposes = ({ critical }: FloorPlan): ReadonlySet<StopPurpose> =>
  new Set((critical?.stops ?? []).flatMap(({ asked, given }) => (given && asked.isOnly && !asked.wayIn ? [asked.purpose] : [])));
