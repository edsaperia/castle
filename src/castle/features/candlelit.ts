// The candlelit halls: candles on stands about the floor of a hall or two (src/castle/candlelit.ts). They are candelabra like
// the castle's others, so the lamps' own view draws them.
import { leavesOf } from '../doors';
import { feature } from '../feature';
import { layCandlelit } from '../candlelit';
import type { Lamp } from '../lamps';
import { lampSolid } from './lamps';

declare module '../feature' {
  interface Made { candlelit: readonly Lamp[] }
}

export const candlelit = feature({
  name: 'candlelit',

  make({ storeys, chance, workRooms, made: { lamps, doors, chapel, furnishings: { pieces, fires } } }) {
    const apart = new Set([...chapel.chapels.map(({ room }) => room), ...workRooms.keys(), ...fires.flatMap(({ room }) => (room ? [room] : []))]);
    // Nobody leaves candles burning about the floor to sleep till spring.
    if (storeys.plan.recipe.household === 'asleep until spring') return [];
    return layCandlelit({ storeys, chance, lamps, pieces, leavesIn: leavesOf(doors), apart });
  },
  lights: (own) => own,
  solids: (own) => own.flatMap(lampSolid),
});
