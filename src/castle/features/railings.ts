// Iron railings outside, their posts and their gates, round forecourts and courts (docs/RAILINGS.md).
import { feature } from '../feature';
import { forecourtCells, forecourtsOf, standRailings, type Railings } from '../railings';

declare module '../feature' {
  interface Made { railings: Railings }
}

export const railings = feature({
  name: 'railings',

  make: ({ storeys, chance, made: { doors } }) => standRailings(storeys, forecourtsOf(storeys, chance), doors.crossed),
  props: (own) => own,

  land: { level: ({ storeys, chance }) => forecourtCells(storeys, chance) },
});
