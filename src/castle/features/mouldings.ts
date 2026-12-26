// The carved lines on the castle's grander walls: string courses between storeys, and mouldings over windows and doorways
// (docs/DENTILS.md). They come after the banners and the plants, and stop at them.
import { feature } from '../feature';
import { carveMouldings, type Mouldings } from '../mouldings';

declare module '../feature' {
  interface Made { mouldings: Mouldings }
}

export const mouldings = feature({ name: 'mouldings', make: carveMouldings });
