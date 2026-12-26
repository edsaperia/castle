// The wide vaults of high halls, from pier to pier with no columns between.
import { feature, type Vault } from '../feature';
import { HALF_BAND, vaultFacets } from '../greatVaults';
import { pier, shaft } from '../halfWall';
import { FLOOR } from '../measures';
import { isWideHall, shapeOfHall } from '../vaultBays';

export const wideHalls = feature({
  name: 'wide halls',

  vaults({ storeys }) {
    const { plan } = storeys;
    const found: Vault[] = [];
    for (const room of plan.rooms) {
      if (!isWideHall(plan, room)) continue;
      const { rows, bays, springing, top, widest } = shapeOfHall(plan, storeys, room);
      const facets = bays.flatMap(({ a, b, isEnd }) => vaultFacets(rows, a, b, isEnd, springing, top, widest));
      found.push({ floor: room.floor + room.floorsHigh - 1, cells: room.cells, facets });
    }
    return found;
  },

  make(castle) {
    const { storeys } = castle;
    for (const room of storeys.plan.rooms) {
      if (!isWideHall(storeys.plan, room)) continue;
      const { piers, springing } = shapeOfHall(storeys.plan, storeys, room);
      const [foot, top] = [(room.floor - 1) * FLOOR, springing + 0.02];
      for (const at of piers) pier(castle.inRoom(room.id), 'Carved stone', { at, from: 0, to: 2 * Math.PI }, foot, shaft(HALF_BAND - 0.02, 0, top - foot));
    }
  },
});
