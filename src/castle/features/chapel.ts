// The castle's chapel: its furniture, and the candles on its altar (src/castle/chapel.ts). The furnishings that come
// after leave its room alone.
import { layOutChapels, type Chapels } from '../chapel';
import { clearOfDoors, leavesOf } from '../doors';
import { feature } from '../feature';

declare module '../feature' {
  interface Made { chapel: Chapels }
}

export const chapel = feature({
  name: 'chapel',

  make({ storeys, chance, hasWindow, workRooms, made: { doors, lamps } }) {
    const { candles, chapels, ...own } = layOutChapels({ plan: storeys.plan, storeys, chance, hasWindow, leavesIn: leavesOf(doors), lamps, taken: new Set(workRooms.keys()) });
    return { ...clearOfDoors(own, doors), candles, chapels };
  },
  props: (own) => own,
  lights: ({ candles }) => candles,
});
