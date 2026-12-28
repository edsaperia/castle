// The walkways at height, the balustrades of bridges and stairwells, and the columns of cloisters (docs/WALKWAYS.md).
import { stairDeck } from '../../floorplan/walkways';
import { buildArchColumns } from '../cloisters';
import { feature } from '../feature';
import type { Furnishings } from '../furnish';
import { frameOf } from '../halfWall';
import { FLOOR } from '../measures';
import { OUTDOORS } from '../doors';
import { balustersOf, bridgeRails, buildBalustrades, buildWalkway, type Rails } from '../walkways';

declare module '../feature' {
  interface Made {
    /** The balusters of every balustrade. */
    walkways: Furnishings;
  }
}

export const walkways = feature({
  name: 'walkways',

  make(castle) {
    const { plan, storeys, chance, inRoom, outsideAt, drawnBridges, made: { stairs } } = castle;
    const rails: Rails = { bays: [...stairs.bays, ...bridgeRails(storeys, chance, drawnBridges)], posts: [...stairs.posts] };
    for (const walkway of plan.walkways) {
      const { kind, over, floor, sides } = walkway;
      const isGallery = kind === 'gallery';
      buildWalkway(isGallery ? inRoom(over!) : outsideAt(storeys.cells.get(sides[0].cell)!.centre), rails, isGallery ? over! : OUTDOORS, storeys, walkway);
      if (isGallery) continue;
      // No banner hangs behind it, nor right over the heads of those on it.
      const deck = (floor - 1) * FLOOR;
      for (const { edge: [from, to] } of sides) castle.takeWall({ from, to, low: kind === 'balcony' ? deck - 0.55 : 0, high: deck + 1.2 });
      if (kind !== 'outsideStair') continue;
      // No grass grows through it.
      for (const { side, from, to } of stairDeck(walkway).pieces) {
        const { at } = frameOf(...sides[side].edge, 0);
        for (let along = from; along < to + 0.3; along += 0.35) for (const out of [0.25, 0.6]) castle.standOnGround([at(along, out, 0)[0], at(along, out, 0)[1]]);
      }
    }
    buildArchColumns(castle);
    buildBalustrades(rails, (room, at) => (room === OUTDOORS ? outsideAt(at) : inRoom(room)));
    return balustersOf(rails);
  },
  props: (own) => own,
});
