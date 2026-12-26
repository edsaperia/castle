// The castle's doors, gates and portcullises, open and closed, and the arches that lead nowhere (docs/DOORS.md).
import { hangDoors, type Doors } from '../doors';
import { feature } from '../feature';
import { narrowsOf } from '../railings';

declare module '../feature' {
  interface Made { doors: Doors }
}

export const doors = feature({
  name: 'doors',

  make({ storeys, chance, hasVault, hasWindow, blind, made: { lamps, workRooms }, takeWall }) {
    const hung = hangDoors({ storeys, chance, hasVault, hasWindow, lamps, blind, narrows: narrowsOf(storeys, chance), workRooms });
    // Nothing is to hang where the tall gates across a court stand open, against its walls to either side.
    for (const { cell, side } of hung.crossed) {
      for (const id of [cell, side.beyond!]) {
        const { sides } = storeys.cells.get(id)!;
        const i = sides.findIndex(({ beyond }) => beyond === (id === cell ? side.beyond : cell));
        for (const { from, to } of [sides[(i + 1) % sides.length], sides[(i + sides.length - 1) % sides.length]]) takeWall({ from, to, low: 0, high: 1.9 });
      }
    }
    return hung;
  },
  props: (own) => own,
});
