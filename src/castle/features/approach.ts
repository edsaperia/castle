// The road up to the front gate, where there is one (docs/ENTRANCES.md). It is laid with the land (`ground.ts`).
import type { Approach } from '../approach';
import { buildApproach } from '../entranceStone';
import { feature } from '../feature';

declare module '../feature' {
  interface MadeOnLand { approach: Approach | null }
}

export const approach = feature({
  name: 'approach',

  land: {
    make: ({ ground }) => ground.approach,
    stone(maker, road) { if (road) buildApproach(maker, road); },
  },
});
