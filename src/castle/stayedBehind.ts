// The goose who didn't go out with the rest (docs/HEIST.md, *Who is at home*): by the fire of the hall where breakfast is laid,
// on a cushion, facing the hearth, where nobody has to walk and nothing else stands. She sleeps as anybody asleep here does
// (docs/ASLEEP.md). Plain data; features/sleepers.ts draws her.
import type { Point } from '../grid/grid';
import { metres } from '../scale';
import { keptClear } from './askedRooms';
import { overlaps, type Footprint } from './footprint';
import type { Block, Furnishings, RoomFurnishings } from './furnish';
import { HALF_WALL } from './measures';
import type { Lamp } from './lamps';
import { lanesOf } from './lanes';
import { farFrom, type Sleeper } from './sleepers';
import type { Storeys } from './storeys';

/** How large her cushion is, how high, and how large she is on it, from its top to the top of her head when it is up. */
export const CUSHION = { wide: metres(0.8), high: metres(0.16) } as const;
export const HER = metres(1.15);
/** How far out from the hearth she may be, and to each side of it: warm, but not in the way of its light. */
const OUT = [0.75, 0.6, 0.9, 1.05, 1.2];
const ASIDE = [0.45, -0.45, 0.65, -0.65, 0.3, -0.3, 0.85, -0.85, 0];
/** Clear of the wall by this much. */
const FROM_WALL = 0.12;

interface Within {
  readonly storeys: Storeys;
  readonly furnishings: Pick<RoomFurnishings, 'models' | 'pieces'>;
  readonly lamps: readonly Pick<Lamp, 'kind' | 'room' | 'at' | 'facing'>[];
  leavesIn(room: string): readonly Footprint[];
}

const turnedBlock = ([x, y]: Point, facing: number, { width, from, to, aside = 0 }: Pick<Block, 'width' | 'from' | 'to' | 'aside'>): Footprint => {
  const [fx, fy] = [Math.cos(facing), Math.sin(facing)];
  return { at: [x + (fx * (from + to)) / 2 - fy * aside, y + (fy * (from + to)) / 2 + fx * aside], run: [-fy, fx], long: width / 2, wide: (to - from) / 2 };
};

/** Where she is, and her cushion; nothing where no fire has room by it. */
export function stayedBehind({ storeys, furnishings: { models, pieces }, lamps, leavesIn }: Within): Furnishings & { readonly asleep: readonly Sleeper[] } {
  const none = { models: [], pieces: [], asleep: [] };
  const table = pieces.find(({ model }) => models[model].breakfasts);
  const room = storeys.plan.rooms.find(({ id }) => id === table?.room);
  if (!room) return none;
  const clear = keptClear(storeys.plan);
  const { doorways, necks } = lanesOf(storeys, room);
  const inTheWay = [...doorways, ...necks, ...leavesIn(room.id), ...pieces.filter((piece) => piece.room === room.id).flatMap(({ at, facing, block, more = [] }) => [...(block ? [block] : []), ...more].map((one) => turnedBlock([at[0], at[1]], facing, one)))];
  const cells = new Set(storeys.levelCells(room));
  const half = CUSHION.wide / 2;
  for (const isStrict of [true, false]) for (const fire of lamps.filter((lamp) => lamp.kind === 'Fireplace' && lamp.room === room.id)) for (const out of OUT) for (const aside of ASIDE) {
    const [fx, fy] = [Math.cos(fire.facing), Math.sin(fire.facing)];
    const [x, y] = [fire.at[0] + fx * out - fy * aside, fire.at[1] + fy * out + fx * aside];
    const cell = storeys.cellAt(x, y);
    // Off everybody's way if there is such a place, and if not, only out of the doorways.
    if (!cell || !cells.has(cell) || (isStrict && clear.has(`${room.floor} ${cell}`))) continue;
    const facing = Math.atan2(fire.at[1] - y, fire.at[0] - x);
    const block: Block = { width: CUSHION.wide, from: -half, to: half, height: HER * 0.6 };
    const own = turnedBlock([x, y], facing, block);
    const isByWall = storeys.cells.get(cell)!.sides.some((side) => storeys.standing(room.floor, cell, side).kind !== 'clear' && farFrom([x, y], side.from, side.to) < HALF_WALL + half + FROM_WALL);
    if (isByWall || inTheWay.some((one) => overlaps(one, own))) continue;
    const z = table!.at[2];
    return {
      models: [{ kind: 'Cushion', width: CUSHION.wide, length: CUSHION.high, version: 0 }], pieces: [{ model: 0, room: room.id, at: [x, y, z], facing, block }],
      asleep: [{ room: room.id, at: [x, y, z + CUSHION.high * 0.8], facing, how: 'curled' }],
    };
  }
  return none;
}
