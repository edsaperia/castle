// Piers from under each bridge down to the first thing that can carry them, at the corners of its cells.
import { feature } from '../feature';
import { pier, plainPier } from '../halfWall';
import { FLOOR, PIER } from '../measures';
import { footAt } from '../overChannel';
import { isBuilt, pointKey } from '../storeys';
import { isLanding } from '../wells';

export const bridgePiers = feature({
  name: 'bridge piers',

  make(castle) {
    const { storeys } = castle;
    const { plan } = storeys;
    const cellsAt = new Map<string, string[]>();
    for (const { id, sides } of storeys.cells.values()) {
      // Its sides are divided at its neighbours' corners, which can be on the middle of its own.
      for (const { from: p } of sides) cellsAt.set(pointKey(p), [...(cellsAt.get(pointKey(p)) ?? []), id]);
    }
    const done = new Set<string>();
    for (const room of plan.rooms.filter(({ floor }) => floor > 1)) {
      for (const id of room.cells) {
        if (isBuilt(storeys.at(room.floor - 1, id)) || castle.undersideAt(room.floor - 1, id) || isLanding(plan, room.floor, id)) continue;
        for (const at of storeys.cells.get(id)!.cell.outline) {
          for (let floor = room.floor - 1; floor >= 1; floor--) {
            const key = `${floor} ${pointKey(at)}`;
            if (done.has(key) || cellsAt.get(pointKey(at))!.some((beside) => isBuilt(storeys.at(floor, beside)))) break;
            done.add(key);
            if (floor === 1) castle.standOnGround(at);
            pier(castle.outsideAt(at), 'Carved stone', { at, from: 0, to: 2 * Math.PI }, (floor - 1) * FLOOR, plainPier(PIER, floor === 1 ? -footAt(storeys, at) : 0, FLOOR, true));
          }
        }
      }
    }
  },
});
