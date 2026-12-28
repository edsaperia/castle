// The mouseholes at the foot of most rooms' walls (docs/WALLS.md). They come after the furniture and the doors, and keep clear of both.
import { feature } from '../feature';
import { makeMouseholes, type Mouseholes } from '../mouseholes';

declare module '../feature' {
  interface Made { mouseholes: Mouseholes }
}

export const mouseholes = feature({ name: 'mouseholes', make: makeMouseholes });
