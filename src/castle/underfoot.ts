// What is under the player's feet, and whether they are indoors, for the sounds of the world (src/sounds/).
import type { Surface } from '../sounds/effects';
import { chanceOf } from './chance';
import type { OpenCastle } from './createCastle';
import { entrancesOf, inFrame } from './entrances';
import { floorOf } from './floorOf';
import { inside, type Grounds } from './grounds';
import { isPaved } from './paving';
import { isIndoors, isRoom } from './storeys';

export interface Underfoot {
  readonly surface: Surface;
  /** The room they are in, indoors, and how large it is: its cells times its floors. */
  readonly room?: string;
  readonly size?: number;
}

const FLOORS = { 'Flagstone floor': 'stone', 'Chequered tile floor': 'tile', 'Plank floor': 'wood', 'Slab floor': 'stone' } as const;

/** `x`, `y` and `z` are the drawing's coordinates, where y is up. */
export function underfootIn({ plan, dressed, onLand, grounds }: Pick<OpenCastle, 'plan' | 'dressed' | 'onLand'> & { readonly grounds: Grounds | null }): (x: number, y: number, z: number) => Underfoot {
  const { storeys, workRooms, furnishings } = dressed;
  const chance = chanceOf(plan.seed);
  /** The carpets of each room, as places in plan with half their sizes. */
  const rugs = new Map<string, { at: readonly number[]; cos: number; sin: number; along: number; across: number }[]>();
  for (const { model, room, at, facing } of furnishings.pieces) {
    const { kind, width, length } = furnishings.models[model];
    if (kind !== 'Large rug' && kind !== 'Runner') continue;
    rugs.set(room, [...(rugs.get(room) ?? []), { at, cos: Math.cos(facing), sin: Math.sin(facing), along: length / 2, across: width / 2 }]);
  }
  const front = entrancesOf(plan)[0];
  const road = onLand.approach;

  return (x, y, z) => {
    const [u, v] = [x, -z];
    const cell = storeys.cellAt(u, v);
    const floor = Math.floor(y / 2 + 0.2) + 1;
    const here = storeys.at(floor, cell);
    if (isIndoors(here)) {
      // Between floors it is a stair, which is stone.
      const isOnFloor = Math.abs(y - (here.floor - 1) * 2) < 0.08;
      const isOnRug = isOnFloor && (rugs.get(here.id) ?? []).some(({ at, cos, sin, along, across }) => {
        const [dx, dy] = [u - at[0], v - at[1]];
        return Math.abs(dx * cos + dy * sin) < along && Math.abs(dy * cos - dx * sin) < across;
      });
      const surface = isOnRug ? 'rug' : isOnFloor ? FLOORS[floorOf(here, workRooms, chance, plan)] : 'stone';
      return { surface, room: here.id, size: here.cells.length * here.floorsHigh };
    }
    // Up on the walls and the roofs it is stone. So is whatever stands over the ground outside.
    if (y > 0.3 && storeys.isInside(cell)) return { surface: 'stone' };
    if (cell !== undefined && (isRoom(here) || storeys.isInside(cell))) return { surface: isPaved(storeys, cell) ? 'stone' : 'grass' };
    if (cell !== undefined && isPaved(storeys, cell)) return { surface: 'stone' };
    if (road?.path.some(({ at }) => Math.hypot(at[0] - u, at[1] - v) < road.halfWidth)) return { surface: 'stone' };
    if (grounds && front) {
      const [along, out] = inFrame(front, u, v);
      if (grounds.plots.some(({ paths }) => paths.some((path) => inside(path, along, out) > 0))) return { surface: 'gravel' };
    }
    return { surface: 'grass' };
  };
}
