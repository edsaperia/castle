// The castle's doors, gates and portcullises, open and closed, and the arches that lead nowhere (docs/DOORS.md).
import { hangDoors, type Doors } from '../doors';
import { feature } from '../feature';
import { narrowsOf } from '../railings';
import { alongWalkways } from '../walkways';

declare module '../feature' {
  interface Made { doors: Doors }
}

export const doors = feature({
  name: 'doors',

  make({ plan, storeys, chance, hasVault, hasWindow: hasHole, peeps, blind, workRooms, ledges, ropeway, drawnBridges, made: { lamps }, takeWall }) {
    // Gates that swing need all the space there is.
    const { isByStair } = alongWalkways(plan);
    // A leaf may stand open before a spiral stair's opening, a slit too narrow to keep clear (#213): not before a window.
    const isPeep = (floor: number, cell: string, side: number) => peeps.some((one) => one.floor === floor && ((one.cell === cell && one.side === side) || (one.beyond.cell === cell && one.beyond.side === side)));
    const hasWindow = (floor: number, cell: string, side: number) => hasHole(floor, cell, side) && !isPeep(floor, cell, side);
    const narrows = narrowsOf(storeys, chance).filter(({ cell, side }) => !isByStair(storeys, cell) && !isByStair(storeys, side.beyond!));
    const hung = hangDoors({ storeys, chance, hasVault, hasWindow, lamps, blind, narrows, workRooms, ledges: [...ledges, ...(ropeway ? [ropeway] : [])], drawnBridges });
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
