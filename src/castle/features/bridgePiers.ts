// Piers from under each bridge down to the first thing that can carry them, at the corners of its cells.
import { feature } from '../feature';
import { pier, plainPier } from '../halfWall';
import { FLOOR, PIER } from '../measures';
import { footAt } from '../overChannel';
import { piersUnder } from '../piersUnder';

export const bridgePiers = feature({
  name: 'bridge piers',

  make(castle) {
    const { storeys } = castle;
    for (const { at, floor } of piersUnder(storeys, storeys.plan.rooms, (below, cell) => castle.undersideAt(below, cell) !== undefined)) {
      if (floor === 1) castle.standOnGround(at);
      pier(castle.outsideAt(at), 'Carved stone', { at, from: 0, to: 2 * Math.PI }, (floor - 1) * FLOOR, plainPier(PIER, floor === 1 ? -footAt(storeys, at) : 0, FLOOR, true));
    }
  },
});
