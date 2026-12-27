// The crypts under the castle: tombs against their walls, and one out on the floor of a large one (docs/UNDERGROUND.md).
import { RoomFloor, type OpenWall } from '../chambers';
import { PIECES } from '../chapel';
import { clearOfDoors, leavesOf } from '../doors';
import { feature } from '../feature';
import type { Furnishing, Furnishings } from '../furnish';
import { FLOOR } from '../measures';

declare module '../feature' {
  interface Made { crypts: Furnishings }
}

const TOMB = { ...PIECES.Tomb, front: 0.24, sides: 0 };
/** One for so many of a crypt's cells, and no more than so many. */
const CELLS_EACH = 2;
const MOST = 4;
/** A crypt with so many cells has one that is walked round. */
const LARGE = 6;

export const crypts = feature({
  name: 'crypts',

  make({ storeys, chance, hasWindow, made: { doors, lamps } }): Furnishings {
    const pieces: Furnishing[] = [];
    const { width, depth, height } = TOMB;
    for (const room of storeys.plan.rooms) {
      if (room.kind !== 'crypt') continue;
      const floor = new RoomFloor({ storeys, room, hasWindow, lamps, leaves: leavesOf(doors)(room.id), isWhole: true });
      const walls = room.cells.flatMap((id) => storeys.cells.get(id)!.sides.flatMap((side, i): OpenWall[] => {
        const stand = storeys.standing(room.floor, id, side);
        return stand.kind === 'wall' && !stand.opening && side.length > 1.5 ? [{ name: `${id} ${i}`, side }] : [];
      })).sort((a, b) => chance(`tomb ${room.id} ${a.name}`) - chance(`tomb ${room.id} ${b.name}`));
      const most = Math.min(MOST, Math.floor(room.cells.length / CELLS_EACH));
      const placed = [
        ...(room.cells.length >= LARGE ? [floor.amid(TOMB, [Math.PI / 4, -Math.PI / 4])] : []),
        ...walls.map((wall) => () => floor.against(wall, TOMB, true)),
      ].reduce<{ at: readonly [number, number]; facing: number }[]>((all, next) => {
        const found = typeof next === 'function' ? all.length < most && next() : next;
        return found ? [...all, found] : all;
      }, []);
      for (const { at, facing } of placed) pieces.push({ model: 0, room: room.id, at: [...at, (room.floor - 1) * FLOOR], facing, block: { width, from: 0, to: depth, height } });
    }
    return pieces.length === 0 ? { models: [], pieces } : clearOfDoors({ models: [{ kind: 'Tomb', width, length: height, version: 0 }], pieces }, doors);
  },
  props: (own) => own,
});
